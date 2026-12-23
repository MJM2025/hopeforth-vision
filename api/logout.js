import { clearSessionCookie, logoutAccount } from "./_lib/accounts.js";
import { methodNotAllowed, send } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res);
  try {
    await logoutAccount(req);
    send(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookie(req) });
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "Online accounts are unavailable right now." });
  }
}
