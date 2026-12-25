import { claimDaily, ensureSessionSecret, takePending } from "./_lib/accounts.js";
import { crossSiteWrite, methodNotAllowed, readBody, send } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res);
  if (crossSiteWrite(req)) return send(res, 403, { ok: false, error: "That request did not come from this site." });
  try {
    await ensureSessionSecret();
    const body = await readBody(req);
    const result = body.action === "take" ? await takePending(req) : await claimDaily(req);
    if (!result.ok) return send(res, result.status || 400, result);
    send(res, 200, result);
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "Online accounts are unavailable right now." });
  }
}
