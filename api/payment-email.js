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
  let adminClaims;
  try { adminClaims = await verifyFirebaseIdToken(match[1]); }
  catch { return send(res, 403, { error: "Only the Zenvora admin can send payment emails." }); }

  const gmailUser = process.env.GMAIL_USER;
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD;
  if (!gmailUser || !gmailAppPassword) return send(res, 503, { error: "Gmail sending is not configured. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel, then redeploy." });
  const body = req.body && typeof req.body === "object" ? req.body : {};
  if (body.testMode === true) {
    const testRecipient = typeof adminClaims.email === "string" ? adminClaims.email.trim() : "";
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(testRecipient)) return send(res, 400, { error: "Admin account email is unavailable in the sign-in token." });
    try {
      const nodemailer = require("nodemailer");
      const transporter = nodemailer.createTransport({ service: "gmail", auth: { user: gmailUser, pass: gmailAppPassword } });
      const result = await transporter.sendMail({
        from: { name: "Zenvora", address: gmailUser }, to: testRecipient,
        subject: "Zenvora email delivery test",
        html: "<div style='font-family:Arial,sans-serif;max-width:560px;margin:24px auto;padding:24px;border:1px solid #eee;border-radius:14px'><h2>Zenvora V 2.0 — Email Test</h2><p>This is a test email sent from the Zenvora admin panel.</p><p><b>Status:</b> Gmail SMTP connection and delivery request accepted.</p><p>No payment was made and no subscription was changed.</p><p>— Team Zenvora</p></div>"
      });
      return send(res, 200, { sent: true, testMode: true, recipient: testRecipient, id: result.messageId || null });
    } catch (error) {
      console.error("Zenvora test email error:", error);
      return send(res, 502, { error: "Gmail could not send the test email. Check the Gmail app password and Vercel logs." });
    }
  }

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
    const nodemailer = require("nodemailer");
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: gmailUser, pass: gmailAppPassword }
    });
    const result = await transporter.sendMail({
      from: { name: "Zenvora", address: gmailUser },
      to: email,
      subject,
      html
    });
    return send(res, 200, { sent: true, id: result.messageId || null });
  } catch (error) {
    console.error("Payment email error:", error);
    return send(res, 502, { error: "Could not connect to the email provider." });
  }
};
