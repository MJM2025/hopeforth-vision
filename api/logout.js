import { clearSessionCookie, ensureSessionSecret, logoutAccount } from "./_lib/accounts.js";
import { crossSiteWrite, methodNotAllowed, send } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res);
  if (crossSiteWrite(req)) return send(res, 403, { ok: false, error: "That request did not come from this site." });
  try {
    await ensureSessionSecret();
    await logoutAccount(req);
    send(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookie(req) });
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "Online accounts are unavailable right now." });
  }
}
