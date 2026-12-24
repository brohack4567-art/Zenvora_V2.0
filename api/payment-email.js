const crypto = require("crypto");

const ADMIN_UID = "w5RwzvSXF1VQseWRScPwnwlPRCF3";
let firebaseCertsCache = { expiresAt: 0, certs: null };

async function verifyFirebaseIdToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== "RS256" || !header.kid || claims.aud !== "zenvora-v20" ||
      claims.iss !== "https://securetoken.google.com/zenvora-v20" ||
      claims.sub !== ADMIN_UID || claims.exp <= now || claims.iat > now || claims.auth_time > now) {
    throw new Error("Admin authorization required");
  }
  if (!firebaseCertsCache.certs || firebaseCertsCache.expiresAt < Date.now()) {
    const response = await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com");
    if (!response.ok) throw new Error("Could not verify admin session");
    firebaseCertsCache = { certs: await response.json(), expiresAt: Date.now() + 50 * 60 * 1000 };
  }
  const cert = firebaseCertsCache.certs[header.kid];
  if (!cert) throw new Error("Unknown signing key");
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(parts[0] + "." + parts[1]);
  verifier.end();
  if (!verifier.verify(cert, Buffer.from(parts[2], "base64url"))) throw new Error("Invalid admin signature");
  return claims;
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch]));
}
function send(res, status, payload) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(status).json(payload);
}
module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  const allowed = new Set(["https://zenvora-v20.web.app", "https://zenvora-v20.firebaseapp.com", "https://zenvorav20.vercel.app"]);
  if (allowed.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });

  const match = String(req.headers.authorization || "").match(/^Bearer (.+)$/);
  if (!match) return send(res, 401, { error: "Admin sign-in required." });
  try { await verifyFirebaseIdToken(match[1]); }
  catch { return send(res, 403, { error: "Only the Zenvora admin can send payment approval emails." }); }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) return send(res, 503, { error: "Email is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL in Vercel, then redeploy." });

  const body = req.body && typeof req.body === "object" ? req.body : {};
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const plan = String(body.plan || "");
  const amount = Number(body.amount);
  const days = Number(body.days);
  const expiresAt = new Date(body.expiresAt);
  const allowedPlans = { Basic: { amount: 50, days: 30 }, Pro: { amount: 149, days: 90 }, Premium: { amount: 299, days: 180 } };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !allowedPlans[plan] ||
      amount !== allowedPlans[plan].amount || days !== allowedPlans[plan].days || !Number.isFinite(expiresAt.getTime())) {
    return send(res, 400, { error: "Invalid payment confirmation details." });
  }

  const expiryText = expiresAt.toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  const subject = "Your Zenvora " + plan + " membership is now active!";
  const html = `<!doctype html><html><body style="margin:0;background:#f5f3f8;font-family:Arial,sans-serif;color:#211b2b"><div style="max-width:620px;margin:32px auto;background:#fff;border-radius:18px;overflow:hidden"><div style="padding:30px;background:#211b2b;color:#fff"><div style="letter-spacing:3px;color:#f2b35b;font-size:13px">ZENVORA V 2.0</div><h1 style="margin:12px 0 0;font-size:28px">Payment approved. Welcome aboard!</h1></div><div style="padding:30px"><p>Hi there,</p><p>Your payment has been successfully verified by the Zenvora team. Your membership is now active.</p><div style="padding:18px;background:#f8f5fb;border-radius:12px"><p><b>Membership:</b> ${safe(plan)}</p><p><b>Amount received:</b> ₹${amount}</p><p><b>Access duration:</b> ${days} days</p><p><b>Access valid until:</b> ${safe(expiryText)}</p></div><h2 style="font-size:19px">What you can access</h2><ul><li>All currently published Academy learning tracks</li><li>Guided lessons and curated video resources</li><li>Practical assignments and project guidance</li><li>Zeno AI study guidance and study-plan support</li><li>Your learning progress and saved learning workspace</li></ul><p>Your access is available while this membership remains active. Sign in to Zenvora and continue learning.</p><p style="margin:28px 0"><a href="https://zenvorav20.vercel.app" style="display:inline-block;padding:13px 22px;background:#d98c3a;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold">Open Zenvora</a></p><p>Need help? Call or WhatsApp <b>+91 82090 84365</b>.</p><p>Keep learning. Keep creating.<br><b>Team Zenvora</b></p></div></div></body></html>`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [email], subject, html })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("Resend email error:", response.status, result);
      return send(res, 502, { error: "Email provider rejected the message. Check the verified sender address and Resend API key." });
    }
    return send(res, 200, { sent: true, id: result.id || null });
  } catch (error) {
    console.error("Payment email error:", error);
    return send(res, 502, { error: "Could not connect to the email provider." });
  }
};
