import { finishOAuthCallback } from "./_lib/oauth.js";
import { methodNotAllowed, send } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res);
  try {
    await finishOAuthCallback(req, res);
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "That sign-in did not finish." });
  }
}
