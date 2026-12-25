import { providerList, startOAuth, finishOAuthCallback, mockOAuthPage } from "./_lib/oauth.js";
import { ensureSessionSecret, finishPlayerName, unlinkProvider, userFromRequest, listLinks } from "./_lib/accounts.js";
import { crossSiteWrite, methodNotAllowed, readBody, send } from "./_lib/http.js";

const ACTIONS = {
  "/api/providers": "providers",
  "/api/oauth-start": "start",
  "/api/oauth-callback": "callback",
  "/api/oauth-mock": "mock",
  "/api/oauth-finish": "finish",
  "/api/links": "links",
};

function actionOf(req) {
  if (req.query && req.query.action) return String(req.query.action);
  const url = new URL(req.url || "/", "http://hopeforth.local");
  const fromQuery = url.searchParams.get("action");
  if (fromQuery) return fromQuery;
  return ACTIONS[url.pathname.replace(/\/$/, "")] || "";
}

export default async function handler(req, res) {
  const action = actionOf(req);
  if (crossSiteWrite(req)) return send(res, 403, { ok: false, error: "That request did not come from this site." });
  try {
    await ensureSessionSecret();
    if (action === "providers") {
      if (req.method !== "GET") return methodNotAllowed(res);
      return send(res, 200, { ok: true, providers: providerList() });
    }
    if (action === "start") {
      if (req.method !== "GET") return methodNotAllowed(res);
      await startOAuth(req, res);
      return;
    }
    if (action === "callback") {
      if (req.method !== "GET") return methodNotAllowed(res);
      await finishOAuthCallback(req, res);
      return;
    }
    if (action === "mock") {
      if (req.method !== "GET") return methodNotAllowed(res);
      await mockOAuthPage(req, res);
      return;
    }
    if (action === "finish") {
      if (req.method !== "POST") return methodNotAllowed(res);
      const body = await readBody(req);
      const result = await finishPlayerName(req, body.playerName);
      if (!result.ok) return send(res, result.status || 400, { ok: false, error: result.error });
      return send(res, 200, { ok: true, user: result.user, daily: result.daily });
    }
    if (action === "links") {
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
      return send(res, 200, { ok: true, user: result.user, daily: result.daily });
    }
    send(res, 404, { ok: false, error: "That sign-in action is not available." });
  } catch (error) {
    send(res, 503, { ok: false, error: error.message || "Online accounts are unavailable right now." });
  }
}
