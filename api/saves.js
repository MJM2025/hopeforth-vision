import { ensureSessionSecret, listSaves, writeSave } from "./_lib/accounts.js";
import { crossSiteWrite, methodNotAllowed, readBody, send } from "./_lib/http.js";

export default async function handler(req, res) {
  if (crossSiteWrite(req)) return send(res, 403, { ok: false, error: "That request did not come from this site." });
  try {
    await ensureSessionSecret();
    if (req.method === "GET") {
      const result = await listSaves(req);
      return send(res, result.ok ? 200 : result.status || 400, result);
    }
    if (req.method === "PUT") {
      const body = await readBody(req);
      const result = await writeSave(req, body.name, body.payload);
      return send(res, result.ok ? 200 : result.status || 400, result);
    }
    return methodNotAllowed(res);
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "Online accounts are unavailable right now." });
  }
}
