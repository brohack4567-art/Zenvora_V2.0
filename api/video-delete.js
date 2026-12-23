const crypto = require("crypto");
let firebaseCertsCache = { expiresAt: 0, certs: null };
async function verifyFirebaseIdToken(token) {
  const parts=String(token||"").split(".");
  if(parts.length!==3) throw new Error("Invalid token");
  const header=JSON.parse(Buffer.from(parts[0],"base64url").toString("utf8"));
  const claims=JSON.parse(Buffer.from(parts[1],"base64url").toString("utf8"));
  const now=Math.floor(Date.now()/1000);
  if(header.alg!=="RS256"||typeof header.kid!=="string"||claims.aud!=="zenvora-v20"||
    claims.iss!=="https://securetoken.google.com/zenvora-v20"||!claims.sub||
    claims.exp<=now||claims.iat>now||claims.auth_time>now) throw new Error("Invalid token");
  if(!firebaseCertsCache.certs||firebaseCertsCache.expiresAt<Date.now()){
    const r=await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com");
    if(!r.ok) throw new Error("Could not verify token");
    firebaseCertsCache={certs:await r.json(),expiresAt:Date.now()+50*60*1000};
  }
  const cert=firebaseCertsCache.certs[header.kid]; if(!cert) throw new Error("Unknown signing key");
  const v=crypto.createVerify("RSA-SHA256");v.update(parts[0]+"."+parts[1]);v.end();
  if(!v.verify(cert,Buffer.from(parts[2],"base64url"))) throw new Error("Invalid signature");
  return claims;
}
module.exports=async function(req,res){
  const origin=req.headers.origin||"";
  const allowed=new Set(["https://zenvora-v20.web.app","https://zenvora-v20.firebaseapp.com","https://zenvorav20.vercel.app","http://localhost:5000","http://127.0.0.1:5000"]);
  if(allowed.has(origin)){res.setHeader("Access-Control-Allow-Origin",origin);res.setHeader("Vary","Origin");res.setHeader("Access-Control-Allow-Methods","POST, OPTIONS");res.setHeader("Access-Control-Allow-Headers","Content-Type, Authorization");}
  if(req.method==="OPTIONS") return res.status(204).end();
  if(req.method!=="POST") return res.status(405).json({error:"Method not allowed."});
  try{
    const match=String(req.headers.authorization||"").match(/^Bearer (.+)$/);
    if(!match) return res.status(401).json({error:"Please sign in again."});
    const user=await verifyFirebaseIdToken(match[1]);
    const path=String(req.body?.path||"");
    if(!path.startsWith("video-analysis/"+user.sub+"/")||path.includes("..")) return res.status(403).json({error:"You can only delete your own uploaded video."});
    const {Bucket}=await import("@upstash/blob");
    const bucket=Bucket.fromEnv();
    await bucket.del(path);
    res.setHeader("Cache-Control","no-store");
    return res.status(200).json({deleted:true});
  }catch(error){
    return res.status(500).json({error:"Could not delete the video. Check the Upstash configuration and try again."});
  }
};
