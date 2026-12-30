module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }
  return res.status(200).json({
    ok: true,
    service: "Zenvora Zeno AI",
    provider: "Google Gemini",
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    configured: Boolean(process.env.GEMINI_API_KEY)
  });
};
