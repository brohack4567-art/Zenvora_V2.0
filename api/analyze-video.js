const crypto = require("crypto");

const MODEL = process.env.GEMINI_VIDEO_MODEL || process.env.GEMINI_MODEL || "gemini-helium";
const API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
let firebaseCertsCache = { expiresAt: 0, certs: null };

async function verifyFirebaseIdToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== "RS256" || typeof header.kid !== "string" ||
      claims.aud !== "zenvora-v20" || claims.iss !== "https://securetoken.google.com/zenvora-v20" ||
      !claims.sub || claims.sub.length > 128 || claims.exp <= now || claims.iat > now || claims.auth_time > now) {
    throw new Error("Invalid token");
  }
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

const allowedOrigins = new Set([
  "https://zenvora-v20.web.app", "https://zenvora-v20.firebaseapp.com",
  "https://zenvorav20.vercel.app", "http://localhost:5000", "http://127.0.0.1:5000"
]);
function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.json(payload);
}
function extractText(data) {
  if (typeof data.output_text === "string") return data.output_text.trim();
  return (data.steps || []).filter(s => s && s.type === "model_output")
    .flatMap(s => Array.isArray(s.content) ? s.content : [])
    .filter(p => p && typeof p.text === "string").map(p => p.text).join("\n").trim();
}
function parseReport(raw) {
  const cleaned = raw.replace(/^\uFEFF/, "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score))));
    if (!Number.isFinite(score)) throw new Error("Invalid score");
    return { score, report: String(parsed.report || parsed.feedback || "").slice(0, 14000) };
  } catch {
    const match = raw.match(/(?:overall\s*)?score\s*[:=-]\s*(\d{1,3})\s*(?:\/\s*100)?/i);
    return { score: match ? Math.max(0, Math.min(100, Number(match[1]))) : null, report: raw.slice(0, 14000) };
  }
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "OPTIONS") { res.setHeader("Allow", "POST, OPTIONS"); return res.status(204).end(); }
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res, 405, { error: "Method not allowed. Use POST." }); }

  const match = String(req.headers.authorization || "").match(/^Bearer (.+)$/);
  if (!match) return send(res, 401, { error: "Please sign in to analyze a video." });
  let user;
  try { user = await verifyFirebaseIdToken(match[1]); }
  catch { return send(res, 401, { error: "Your session is invalid or expired. Please sign in again." }); }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return send(res, 503, { error: "Video analysis is not configured. Add GEMINI_API_KEY to Vercel and redeploy." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const videoUrl = typeof body.videoUrl === "string" ? body.videoUrl : "";
  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
  const category = typeof body.category === "string" ? body.category : "general";
  const brief = typeof body.brief === "string" ? body.brief.trim().slice(0, 1200) : "";
  const allowedTypes = new Set(["video/mp4", "video/quicktime", "video/webm"]);
  if (!allowedTypes.has(mimeType)) return send(res, 400, { error: "Unsupported video format. Use MP4, MOV or WebM." });
  try {
    const url = new URL(videoUrl);
    const decodedPath = decodeURIComponent(url.pathname);
    if (url.protocol !== "https:" || url.hostname !== "firebasestorage.googleapis.com" ||
        !decodedPath.includes("/videoSubmissions/" + user.sub + "/") ||
        !url.searchParams.has("token")) {
      return send(res, 403, { error: "This video upload does not belong to your signed-in account." });
    }
  } catch {
    return send(res, 400, { error: "The uploaded video link is invalid. Please upload it again." });
  }

  const rubrics = {
    "video-editing": "Score editing quality, pacing and transitions (20), storytelling and structure (20), creativity and visual choices (20), audio quality and sync (20), and polish/export/presentation (20).",
    "music-production": "Score composition and arrangement (20), rhythm and timing (20), sound selection and balance (20), mixing and clarity (20), and originality/presentation (20).",
    "ai-project": "Score problem definition and usefulness (20), AI behavior/output quality visible in the demo (20), implementation and reliability evidence (20), originality (20), and explanation/presentation (20).",
    "web-development": "Score functionality shown (20), UI/UX and responsiveness evidence (20), code/technical quality visible (20), originality (20), and completeness/presentation (20).",
    "graphic-design": "Score visual hierarchy (20), composition and alignment (20), typography/color (20), originality (20), and finish/presentation (20).",
    "general": "Score clarity of goal (20), execution quality (20), creativity (20), technical craft (20), and final presentation (20)."
  };
  const guide = [
    "You are Zeno, a fair and constructive creative-work reviewer for Zenvora learners.",
    "Analyze the actual supplied video, including relevant frames and audio when available. Do not claim to have seen details that are not evident.",
    "Give a balanced estimated score out of 100 using this rubric: " + (rubrics[category] || rubrics.general),
    "Return only valid JSON with exactly two keys: score (integer 0-100) and report (Markdown string).",
    "The report must include: category-wise marks with subtotals, what is working well, specific issues with timestamps when you can identify them, 3-5 actionable improvements, and a short encouraging final note.",
    "Be transparent about uncertainty, missing context, or aspects that cannot be judged from the video. Never invent timestamps or technical details.",
    "This is formative AI feedback, not an official grade, certification, or guarantee. Do not reward or penalize based on identity or personal traits."
  ].join("\n");

  try {
    const upstream = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        model: MODEL,
        input: [
          { type: "video", uri: videoUrl, mime_type: mimeType, processing: "auto" },
          { type: "text", text: guide + "\n\nLearner category: " + category + "\nLearner context: " + (brief || "No extra context provided.") }
        ]
      }),
      signal: AbortSignal.timeout(55000)
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const detail = data?.error?.message || "";
      if (upstream.status === 429) return send(res, 429, { error: "Gemini quota is busy or exhausted. Please try again later." });
      if (upstream.status === 400) return send(res, 400, { error: detail || "Gemini could not process this video. Try a shorter MP4 or WebM sample." });
      return send(res, 502, { error: "Gemini video analysis is temporarily unavailable. Check your model access and API quota." });
    }
    const raw = extractText(data);
    if (!raw) return send(res, 502, { error: "Gemini returned an empty video review. Please try again." });
    return send(res, 200, parseReport(raw));
  } catch (error) {
    const timedOut = error && (error.name === "TimeoutError" || error.name === "AbortError");
    return send(res, timedOut ? 504 : 502, { error: timedOut ? "Video analysis took too long. Try a shorter clip." : "Could not reach Gemini. Please try again." });
  }
};
