const MJRPRO_HOSTS = new Set(["mjrpro.com", "www.mjrpro.com", "mjrpro.vercel.app"]);
const SHOP_ORIGIN = "https://mjrpro-site.vercel.app";

export const config = {
  runtime: "nodejs",
};

function requestHost(request) {
  const forwarded = request.headers.get("x-forwarded-host");
  const hostHeader = request.headers.get("host");
  const raw = (forwarded || hostHeader || new URL(request.url).hostname || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  return raw.split(":")[0];
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const host = requestHost(request);

  if (!MJRPRO_HOSTS.has(host)) {
    return new Response(null, {
      headers: { "x-middleware-next": "1" },
    });
  }

  const destination = new URL(url.pathname + url.search, SHOP_ORIGIN);
  const upstream = await fetch(destination, {
    method: request.method === "HEAD" ? "HEAD" : "GET",
    headers: {
      accept: request.headers.get("accept") || "*/*",
    },
    redirect: "follow",
  });

  const headers = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  headers.set("cache-control", "public, max-age=0, must-revalidate");

  return new Response(request.method === "HEAD" ? null : upstream.body, {
    status: upstream.status,
    headers,
  });
}
