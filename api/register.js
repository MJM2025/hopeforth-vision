import { registerAccount, sessionCookie } from "./_lib/accounts.js";
import { methodNotAllowed, readBody, send } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res);
  try {
    const result = await registerAccount(await readBody(req));
    if (!result.ok) return send(res, result.status || 400, { ok: false, error: result.error });
    send(res, 200, { ok: true, user: result.user, daily: result.daily }, { "Set-Cookie": sessionCookie(result.token, req) });
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "Online accounts are unavailable right now." });
  }
}
