// Vercel serverless function: POST /api/chat
// Keep GEMINI_API_KEY in Vercel Project Settings > Environment Variables.
const MODEL = process.env.GEMINI_MODEL || "gemini-helium";
const API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
const SYSTEM_GUIDE = [
  "You are Zeno, the friendly AI learning companion inside Zenvora V 2.0.",
  "Help learners understand concepts, solve doubts step by step, create quizzes, study plans, coding explanations, debugging guidance, career exploration, and summarize text the learner provides.",
  "Be encouraging, accurate, clear, and age-appropriate. Prefer simple explanations, examples, and structured steps.",
  "For quizzes, ask the learner's subject and level if missing. For study plans, ask for exam/date and available time if missing.",
  "Never claim to have read a file or PDF unless its text was actually provided in the conversation.",
  "If unsure, say so. Do not invent sources, facts, grades, or guarantees. Encourage verification for important academic, medical, legal, or financial decisions.",
  "Use Markdown in responses when it improves readability."
].join("\n");

function applyCors(req, res) {
  const origin = req.headers.origin || "";
  const allowed = new Set(["https://zenvora-v20.web.app", "https://zenvora-v20.firebaseapp.com", "https://zenvorav20.vercel.app", "http://localhost:5000", "http://127.0.0.1:5000"]);
  if (allowed.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
}

function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.json(payload);
}

module.exports = async function handler(req, res) {
  applyCors(req, res);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "OPTIONS") {
    res.setHeader("Allow", "POST, OPTIONS");
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { error: "Method not allowed. Use POST." });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return send(res, 503, { error: "Zeno is not configured yet. Add GEMINI_API_KEY in Vercel Environment Variables, then redeploy." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const previousInteractionId = typeof body.previousInteractionId === "string" ? body.previousInteractionId.trim() : "";
  if (!message) return send(res, 400, { error: "Please enter a message." });
  if (message.length > 8000) return send(res, 413, { error: "Message is too long. Keep it under 8,000 characters." });
  if (previousInteractionId && !/^[A-Za-z0-9_-]{8,200}$/.test(previousInteractionId)) {
    return send(res, 400, { error: "Invalid conversation reference. Start a new chat." });
  }

  const input = previousInteractionId ? message : SYSTEM_GUIDE + "\n\nLearner message: " + message;
  const payload = { model: MODEL, input };
  if (previousInteractionId) payload.previous_interaction_id = previousInteractionId;

  try {
    const upstream = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(55000)
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const providerMessage = data?.error?.message || "Gemini could not complete the request.";
      const status = upstream.status === 429 ? 429 : (upstream.status === 400 ? 400 : 502);
      return send(res, status, { error: status === 429 ? "Gemini is busy or the API quota is reached. Please try again shortly." : (status === 400 ? providerMessage : "Gemini service is temporarily unavailable. Check your API key, model and quota in Google AI Studio.") });
    }
    let reply = typeof data.output_text === "string" ? data.output_text.trim() : "";
    if (!reply && Array.isArray(data.steps)) {
      reply = data.steps.filter(step => step && step.type === "model_output")
        .flatMap(step => Array.isArray(step.content) ? step.content : [])
        .filter(part => part && typeof part.text === "string")
        .map(part => part.text).join("\n").trim();
    }
    if (!reply) return send(res, 502, { error: "Gemini returned an empty response. Please try again." });
    return send(res, 200, {
      reply,
      interactionId: typeof data.id === "string" ? data.id : previousInteractionId || null,
      model: typeof data.model === "string" ? data.model : MODEL
    });
  } catch (error) {
    const timedOut = error && (error.name === "TimeoutError" || error.name === "AbortError");
    return send(res, timedOut ? 504 : 502, { error: timedOut ? "Zeno took too long to respond. Please try again." : "Could not reach Gemini. Please check your deployment and try again." });
  }
};
