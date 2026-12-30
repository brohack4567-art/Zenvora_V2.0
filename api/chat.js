const crypto = require("crypto");

// Vercel serverless function: POST /api/chat
// Keep GEMINI_API_KEY in Vercel Project Settings > Environment Variables.
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "gemini-helium";
const ALLOWED_MODELS = new Set(["gemini-3.5-flash-lite", "gemini-helium", "gemini-3.8-flash"]);
const API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
let firebaseCertsCache = { expiresAt: 0, certs: null };

async function verifyFirebaseIdToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Error("Invalid token header");
  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== "zenvora-v20" || claims.iss !== "https://securetoken.google.com/zenvora-v20" || !claims.sub || claims.sub.length > 128 || claims.exp <= now || claims.iat > now || claims.auth_time > now) throw new Error("Invalid token claims");
  if (!firebaseCertsCache.certs || firebaseCertsCache.expiresAt < Date.now()) {
    const response = await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com");
    if (!response.ok) throw new Error("Could not verify token");
    firebaseCertsCache = { certs: await response.json(), expiresAt: Date.now() + 50 * 60 * 1000 };
  }
  const cert = firebaseCertsCache.certs[header.kid];
  if (!cert) throw new Error("Unknown signing key");
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(parts[0] + "." + parts[1]);
  verifier.end();
  if (!verifier.verify(cert, Buffer.from(parts[2], "base64url"))) throw new Error("Invalid signature");
  return claims;
}

const SYSTEM_GUIDE = [
  "You are Zeno, Zenvora's friendly, accurate, age-appropriate learning companion.",
  "Answer immediately and stay concise by default: usually 2–5 sentences. Do not narrate reasoning or add long introductions. Expand only when the learner explicitly asks for a detailed lesson, full explanation, or step-by-step solution. For simple questions, give the answer first and stop.",
  "Support learning, quizzes, study plans, coding and text summaries. Ask a clarifying question only when essential information is missing.",
  "Never claim to read files not supplied. Never invent facts, sources, grades or guarantees. State uncertainty when needed.",
  "Use concise Markdown. Avoid repetition, filler and unnecessary introductions."
].join("\n");

function applyCors(req, res) {
  const origin = req.headers.origin || "";
  const allowed = new Set(["https://zenvora-v20.web.app", "https://zenvora-v20.firebaseapp.com", "https://zenvorav20.vercel.app", "http://localhost:5000", "http://127.0.0.1:5000"]);
  if (allowed.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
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
  const authHeader = req.headers.authorization || "";
  const match = authHeader.match(/^Bearer (.+)$/);
  if (!match) return send(res, 401, { error: "Please sign in to use Zeno." });
  try {
    req.firebaseUser = await verifyFirebaseIdToken(match[1]);
  } catch (error) {
    return send(res, 401, { error: "Your session is invalid or expired. Please sign in again." });
  }

  // Supports one primary key plus an optional comma-separated key pool.
  // Use keys from separate Google Cloud projects for genuinely separate quota pools.
  const apiKeys = [...new Set([
    process.env.GEMINI_API_KEY,
    ...(process.env.GEMINI_API_KEYS || "").split(",")
  ].map(key => String(key || "").trim()).filter(Boolean))];
  if (!apiKeys.length) return send(res, 503, { error: "Zeno is not configured yet. Add GEMINI_API_KEY in Vercel Environment Variables, then redeploy." });

  async function requestWithKeyFailover(payload, timeoutMs) {
    let lastResponse = null;
    let lastData = {};
    for (const key of apiKeys) {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs)
      });
      const data = await response.json().catch(() => ({}));
      lastResponse = response;
      lastData = data;
      if (![429, 502, 503, 504].includes(response.status)) return { response, data };
    }
    return { response: lastResponse, data: lastData };
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const previousInteractionId = typeof body.previousInteractionId === "string" ? body.previousInteractionId.trim() : "";
  const memory = typeof body.memory === "string" ? body.memory.trim().slice(0, 1800) : "";
  const requestedModel = previousInteractionId && ALLOWED_MODELS.has(body.previousInteractionModel) ? body.previousInteractionModel : MODEL;
  const history = Array.isArray(body.history) ? body.history.slice(-8).map(item => ({ role: item && item.role === "user" ? "Learner" : "Zeno", text: item && typeof item.text === "string" ? item.text.trim().slice(0, 1400) : "" })).filter(item => item.text) : [];
  if (!message) return send(res, 400, { error: "Please enter a message." });
  if (message.length > 8000) return send(res, 413, { error: "Message is too long. Keep it under 8,000 characters." });
  if (previousInteractionId && !/^[A-Za-z0-9_-]{8,200}$/.test(previousInteractionId)) {
    return send(res, 400, { error: "Invalid conversation reference. Start a new chat." });
  }

  // Interaction history carries prior turns; send learner memory only on a new chat.
  const context = !previousInteractionId && memory ? "\n\nRelevant learner memory (use only when helpful):\n" + memory : "";
  const input = (previousInteractionId ? "" : SYSTEM_GUIDE + "\n\n") + context + "\n\nLearner message: " + message;
  const payload = { model: requestedModel, input, generation_config: { thinking_level: "minimal", max_output_tokens: 450 } };
  if (previousInteractionId) payload.previous_interaction_id = previousInteractionId;

  try {
    let responseModel = requestedModel;
    let usedFallback = false;
    let result = await requestWithKeyFailover(payload, 45000);
    let upstream = result.response;
    let data = result.data;

    // Older saved sessions did not persist their model. If an old interaction reference
    // is rejected after a model change, restart once with the recent visible transcript.
    if (upstream.status === 400 && previousInteractionId) {
      const transcript = history.map(item => item.role + ": " + item.text).join("\\n");
      const restartInput = SYSTEM_GUIDE + context +
        (transcript ? "\\n\\nRecent conversation:\\n" + transcript : "") +
        "\\n\\nLearner message: " + message;
      result = await requestWithKeyFailover(
        { model: requestedModel, input: restartInput, generation_config: { thinking_level: "minimal", max_output_tokens: 450 } },
        35000
      );
      upstream = result.response;
      data = result.data;
    }

    // One controlled fallback only. Repeated retries against a busy model burn quota.
    // Keep a second, different model available for both new and legacy chat sessions.
    const backupModel = requestedModel === FALLBACK_MODEL ? "gemini-3.5-flash-lite" : FALLBACK_MODEL;
    // A model switch starts a fresh interaction; carry a short transcript so context survives.
    if ([429, 502, 503, 504].includes(upstream.status) && requestedModel !== backupModel) {
      const transcript = history.map(item => item.role + ": " + item.text).join("\n");
      const fallbackInput = SYSTEM_GUIDE + context +
        (transcript ? "\n\nRecent conversation:\n" + transcript : "") +
        "\n\nLearner message: " + message;
      const fallbackPayload = { model: backupModel, input: fallbackInput, generation_config: { thinking_level: "minimal", max_output_tokens: 550 } };
      result = await requestWithKeyFailover(fallbackPayload, 35000);
      upstream = result.response;
      data = result.data;
      responseModel = backupModel;
      usedFallback = true;
    }

    if (!upstream.ok) {
      const providerMessage = String(data?.error?.message || "Gemini could not complete the request.").slice(0, 400);
      console.error("Gemini upstream error:", { status: upstream.status, message: providerMessage, model: responseModel });
      const quotaError = upstream.status === 429;
      return send(res, quotaError ? 429 : 502, {
        error: quotaError
          ? "Zeno's current Gemini API quota is temporarily exhausted. Please try again later."
          : "Zeno is temporarily busy. Please try again in a moment.",
        providerStatus: upstream.status,
        model: responseModel
      });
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
      interactionId: typeof data.id === "string" ? data.id : (usedFallback ? null : previousInteractionId || null),
      model: typeof data.model === "string" ? data.model : responseModel
    });
  } catch (error) {
    const timedOut = error && (error.name === "TimeoutError" || error.name === "AbortError");
    return send(res, timedOut ? 504 : 502, { error: timedOut ? "Zeno took too long to respond. Please try again." : "Could not reach Gemini. Please check your deployment and try again." });
  }
};
