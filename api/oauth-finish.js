import { finishPlayerName } from "./_lib/accounts.js";
import { methodNotAllowed, readBody, send } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res);
  try {
    const body = await readBody(req);
    const result = await finishPlayerName(req, body.playerName);
    if (!result.ok) return send(res, result.status || 400, { ok: false, error: result.error });
    send(res, 200, { ok: true, user: result.user, daily: result.daily });
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "Online accounts are unavailable right now." });
  }
}
