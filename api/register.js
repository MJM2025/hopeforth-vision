import { ensureSessionSecret, registerAccount, sessionCookie } from "./_lib/accounts.js";
import { crossSiteWrite, methodNotAllowed, readBody, send } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res);
  if (crossSiteWrite(req)) return send(res, 403, { ok: false, error: "That request did not come from this site." });
  try {
    await ensureSessionSecret();
    const result = await registerAccount(await readBody(req));
    if (!result.ok) return send(res, result.status || 400, { ok: false, error: result.error });
    send(res, 200, { ok: true, user: result.user, daily: result.daily }, { "Set-Cookie": sessionCookie(result.token, req) });
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "Online accounts are unavailable right now." });
  }
}
