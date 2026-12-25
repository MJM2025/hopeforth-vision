import { providerList } from "./_lib/oauth.js";
import { methodNotAllowed, send } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res);
  send(res, 200, { ok: true, providers: providerList() });
}
