import { mockOAuthPage } from "./_lib/oauth.js";
import { methodNotAllowed } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res);
  await mockOAuthPage(req, res);
}
