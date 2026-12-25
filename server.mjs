import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import register from "./api/register.js";
import login from "./api/login.js";
import logout from "./api/logout.js";
import me from "./api/me.js";
import daily from "./api/daily.js";
import saves from "./api/saves.js";
import oauth from "./api/oauth.js";
import { ensureSessionSecret } from "./api/_lib/accounts.js";
import { crossSiteWrite, send } from "./api/_lib/http.js";

const port = Number(process.env.PORT || 4174);
const root = process.cwd();
const routes = {
  "/api/register": register,
  "/api/login": login,
  "/api/logout": logout,
  "/api/me": me,
  "/api/daily": daily,
  "/api/saves": saves,
  "/api/providers": oauth,
  "/api/oauth-start": oauth,
  "/api/oauth-callback": oauth,
  "/api/oauth-mock": oauth,
  "/api/oauth-finish": oauth,
  "/api/links": oauth,
};

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

function safeFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  const relative = clean === "/" ? "index.html" : clean.replace(/^[/\\]/, "");
  return join(root, relative);
}

createServer(async (req, res) => {
  const path = (req.url || "/").split("?")[0];
  if (routes[path]) {
    if (crossSiteWrite(req)) {
      send(res, 403, { ok: false, error: "That request did not come from this site." });
      return;
    }
    await ensureSessionSecret();
    await routes[path](req, res);
    return;
  }
  try {
    const file = safeFile(path === "/" ? "/index.html" : path);
    if (!file.startsWith(root)) {
      res.statusCode = 403;
      res.end("Forbidden");
      return;
    }
    const data = await readFile(file);
    res.statusCode = 200;
    res.setHeader("Content-Type", types[extname(file)] || "application/octet-stream");
    res.end(data);
  } catch {
    res.statusCode = 404;
    res.end("Not found");
  }
}).listen(port, "0.0.0.0", () => {
  console.log(`Hopeforth Vision is running at http://127.0.0.1:${port}`);
});
