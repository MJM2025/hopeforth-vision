export function send(res, status, body, headers = {}) {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  res.end(payload);
}

export async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body) return JSON.parse(req.body);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function methodNotAllowed(res) {
  send(res, 405, { ok: false, error: "That account action is not available." });
}

export function crossSiteWrite(req) {
  if (req.method === "GET" || req.method === "HEAD") return false;
  const site = String(req.headers?.["sec-fetch-site"] || "");
  if (!site) return false;
  return site !== "same-origin" && site !== "none";
}
