const crypto = require("crypto");
const MODEL = process.env.GEMINI_VIDEO_MODEL || "gemini-2.5-flash";
const MAX_BYTES = 3 * 1024 * 1024;
let firebaseCertsCache = { expiresAt: 0, certs: null };

async function verifyFirebaseIdToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== "RS256" || typeof header.kid !== "string" ||
      claims.aud !== "zenvora-v20" || claims.iss !== "https://securetoken.google.com/zenvora-v20" ||
      !claims.sub || claims.sub.length > 128 || claims.exp <= now || claims.iat > now || claims.auth_time > now) throw new Error("Invalid token");
  if (!firebaseCertsCache.certs || firebaseCertsCache.expiresAt < Date.now()) {
    const response = await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com");
    if (!response.ok) throw new Error("Could not verify token");
    firebaseCertsCache = { certs: await response.json(), expiresAt: Date.now() + 50 * 60 * 1000 };
  }
  const cert = firebaseCertsCache.certs[header.kid];
  if (!cert) throw new Error("Unknown signing key");
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(parts[0] + "." + parts[1]); verifier.end();
  if (!verifier.verify(cert, Buffer.from(parts[2], "base64url"))) throw new Error("Invalid signature");
  return claims;
}
function send(res, status, payload) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.json(payload);
}
function extractText(data) {
  return (data.candidates?.[0]?.content?.parts || []).filter(p => typeof p.text === "string").map(p => p.text).join("\n").trim();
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
  const allowed = new Set(["https://zenvora-v20.web.app","https://zenvora-v20.firebaseapp.com","https://zenvorav20.vercel.app","http://localhost:5000","http://127.0.0.1:5000"]);
  if (allowed.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS"); res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  if (req.method === "OPTIONS") { res.setHeader("Allow","POST, OPTIONS"); return res.status(204).end(); }
  if (req.method !== "POST") { res.setHeader("Allow","POST"); return send(res,405,{error:"Method not allowed."}); }
  const match = String(req.headers.authorization || "").match(/^Bearer (.+)$/);
  if (!match) return send(res,401,{error:"Please sign in to analyze a video."});
  let user;
  try { user = await verifyFirebaseIdToken(match[1]); }
  catch { return send(res,401,{error:"Your sign-in session is invalid or expired."}); }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return send(res,503,{error:"Gemini is not configured. Add GEMINI_API_KEY to Vercel and redeploy."});
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const base64 = typeof body.videoBase64 === "string" ? body.videoBase64 : "";
  const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
  const category = typeof body.category === "string" ? body.category : "general";
  const brief = typeof body.brief === "string" ? body.brief.trim().slice(0,1200) : "";
  if (!["video/mp4","video/quicktime","video/webm"].includes(mimeType)) return send(res,400,{error:"Use MP4, MOV or WebM."});
  if (!base64 || base64.length > Math.ceil(MAX_BYTES * 4 / 3) + 16 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return send(res,413,{error:"Choose a video sample up to 3 MB. Compress or trim larger clips."});
  const video = Buffer.from(base64,"base64");
  if (!video.length || video.length > MAX_BYTES) return send(res,413,{error:"Video must be 3 MB or smaller."});
  const rubrics = {
    "video-editing":"Editing quality, pacing and transitions (20); storytelling and structure (20); creativity and visual choices (20); audio quality and sync (20); polish/export/presentation (20).",
    "music-production":"Composition and arrangement (20); rhythm and timing (20); sound selection and balance (20); mixing and clarity (20); originality/presentation (20).",
    "ai-project":"Problem definition and usefulness (20); AI behavior/output visible in the demo (20); implementation/reliability evidence (20); originality (20); explanation/presentation (20).",
    "web-development":"Functionality shown (20); UI/UX and responsive evidence (20); technical quality visible (20); originality (20); completeness/presentation (20).",
    "graphic-design":"Visual hierarchy (20); composition/alignment (20); typography/color (20); originality (20); finish/presentation (20).",
    "general":"Clarity of goal (20); execution quality (20); creativity (20); technical craft (20); final presentation (20)."
  };
  const prompt = [
    "You are Zeno, a fair and constructive creative-work reviewer for Zenvora learners.",
    "Analyze the supplied video itself, including its visual frames and audio where supported. Do not invent details, events, dialogue, or timestamps.",
    "Give an estimated score out of 100 using this rubric: "+(rubrics[category] || rubrics.general),
    "Return only valid JSON with exactly two keys: score (integer 0-100) and report (Markdown string).",
    "The report must include category-wise marks with subtotals adding to the total, strengths, specific issues with timestamps only when observable, 3-5 actionable improvements, and an encouraging final note.",
    "Mention uncertainty and anything that cannot fairly be judged from this clip. This is formative AI feedback, not an official grade or certification."
  ].join("\n");
  try {
    const upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(MODEL)+":generateContent?key="+encodeURIComponent(apiKey), {
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({contents:[{role:"user",parts:[
        {inlineData:{mimeType,data:video.toString("base64")}},
        {text:prompt+"\nLearner category: "+category+"\nLearner context: "+(brief || "No extra context provided.")}
      ]}],generationConfig:{temperature:0.2,responseMimeType:"application/json"}}),
      signal:AbortSignal.timeout(55000)
    });
    const data=await upstream.json().catch(()=>({}));
    if(!upstream.ok) {
      if(upstream.status===429) return send(res,429,{error:"Gemini free-tier quota is currently exhausted or busy. Please try later."});
      if(upstream.status===400) return send(res,400,{error:data?.error?.message || "Gemini could not process this video. Try a shorter MP4 or WebM clip."});
      return send(res,502,{error:"Gemini video analysis is temporarily unavailable. Check the model and API quota."});
    }
    const raw=extractText(data);
    if(!raw) return send(res,502,{error:"Gemini returned an empty review. Try again."});
    return send(res,200,parseReport(raw));
  } catch(error) {
    const timeout=error && (error.name==="TimeoutError" || error.name==="AbortError");
    return send(res,timeout?504:502,{error:timeout?"Video analysis took too long. Try a shorter clip.":"Could not reach Gemini. Please try again."});
  }
};
