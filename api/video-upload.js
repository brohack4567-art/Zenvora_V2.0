const crypto = require("crypto");
let firebaseCertsCache = { expiresAt: 0, certs: null };

async function verifyFirebaseIdToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("Invalid token");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  const now = Math.floor(Date.now() / 1000);
  if (header.alg !== "RS256" || typeof header.kid !== "string" ||
      claims.aud !== "zenvora-v20" ||
      claims.iss !== "https://securetoken.google.com/zenvora-v20" ||
      !claims.sub || claims.sub.length > 128 || claims.exp <= now ||
      claims.iat > now || claims.auth_time > now) throw new Error("Invalid token");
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

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  const allowed = new Set(["https://zenvora-v20.web.app","https://zenvora-v20.firebaseapp.com","https://zenvorav20.vercel.app","http://localhost:5000","http://127.0.0.1:5000"]);
  if (allowed.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  if (req.method === "OPTIONS") return res.status(204).end();
  if (!["GET","POST"].includes(req.method)) return res.status(405).json({error:"Method not allowed."});
  try {
    const { uploadHandler } = await import("@upstash/blob");
    const uploads = uploadHandler({
      context: async request => {
        const match = String(request.headers.get("authorization") || "").match(/^Bearer (.+)$/);
        if (!match) throw new Error("unauthorized");
        return verifyFirebaseIdToken(match[1]);
      },
      routes: {
        video: {
          constraints: {
            maxSize: "1GB",
            contentTypes: ["video/mp4","video/quicktime","video/webm"]
          },
          multipart: true,
          onBeforeUpload: ({ ctx, file }) => {
            const safeName = String(file.name || "video").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
            return {
              path: "video-analysis/" + ctx.sub + "/" + crypto.randomUUID() + "-" + safeName,
              metadata: { owner: ctx.sub, purpose: "zenvora-video-analysis" },
              cache: "no-store"
            };
          },
          onUploadComplete: ({ ctx, path, size, contentType }) => ({
            path, size, contentType, owner: ctx.sub
          })
        }
      }
    });
    const url = new URL(req.url, "https://" + (req.headers.host || "zenvorav20.vercel.app"));
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) headers.set(key, value.join(", "));
      else if (value !== undefined) headers.set(key, String(value));
    }
    const body = req.method === "POST" ? await readBody(req) : undefined;
    const request = new Request(url, {
      method: req.method,
      headers,
      body,
      ...(body ? { duplex: "half" } : {})
    });
    const response = await uploads[req.method](request);
    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (!["transfer-encoding","content-length"].includes(key.toLowerCase())) res.setHeader(key, value);
    });
    const output = Buffer.from(await response.arrayBuffer());
    return res.end(output);
  } catch (error) {
    const message = error && error.message === "unauthorized" ? "Please sign in to upload a video." : "Upstash upload service is not configured or is temporarily unavailable.";
    return res.status(error && error.message === "unauthorized" ? 401 : 503).json({error:message});
  }
};

module.exports.config = { api: { bodyParser: false } };
