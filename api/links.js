import { unlinkProvider, userFromRequest, listLinks } from "./_lib/accounts.js";
import { methodNotAllowed, readBody, send } from "./_lib/http.js";

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      const user = await userFromRequest(req);
      if (!user) return send(res, 401, { ok: false, error: "Log in to see linked sign-ins." });
      return send(res, 200, { ok: true, links: await listLinks(user.id) });
    }
    if (req.method !== "POST") return methodNotAllowed(res);
    const body = await readBody(req);
    if (body.action !== "unlink") return send(res, 400, { ok: false, error: "That linked sign-in action is not available." });
    const result = await unlinkProvider(req, String(body.provider || ""));
    if (!result.ok) return send(res, result.status || 400, { ok: false, error: result.error });
    send(res, 200, { ok: true, user: result.user, daily: result.daily });
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "Online accounts are unavailable right now." });
  }
}
