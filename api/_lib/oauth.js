import { createHash, randomBytes } from "node:crypto";
import { getStore } from "./store.js";
import {
  createSessionForUser,
  findUserByEmail,
  sessionCookie,
  userFromRequest,
} from "./accounts.js";

const STATE_MINUTES = 10;

const PROVIDERS = {
  google: {
    id: "google",
    label: "Google",
    button: "Continue with Google",
    clientId: () => process.env.GOOGLE_CLIENT_ID?.trim() || "",
    clientSecret: () => process.env.GOOGLE_CLIENT_SECRET?.trim() || "",
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scope: "openid email profile",
    async profile(accessToken) {
      const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const body = await response.json();
      if (!response.ok || !body.sub) throw new Error("Google did not return an account.");
      return { id: String(body.sub), email: String(body.email || ""), name: String(body.name || "") };
    },
  },
  facebook: {
    id: "facebook",
    label: "Facebook",
    button: "Continue with Facebook",
    clientId: () => process.env.FACEBOOK_APP_ID?.trim() || "",
    clientSecret: () => process.env.FACEBOOK_APP_SECRET?.trim() || "",
    authUrl: "https://www.facebook.com/v21.0/dialog/oauth",
    tokenUrl: "https://graph.facebook.com/v21.0/oauth/access_token",
    scope: "email",
    async profile(accessToken) {
      const url = new URL("https://graph.facebook.com/v21.0/me");
      url.searchParams.set("fields", "id,name,email");
      url.searchParams.set("access_token", accessToken);
      const response = await fetch(url);
      const body = await response.json();
      if (!response.ok || !body.id) throw new Error("Facebook did not return an account.");
      return { id: String(body.id), email: String(body.email || ""), name: String(body.name || "") };
    },
  },
  epic: {
    id: "epic",
    label: "Epic Games",
    button: "Continue with Epic Games",
    clientId: () => process.env.EPIC_CLIENT_ID?.trim() || "",
    clientSecret: () => process.env.EPIC_CLIENT_SECRET?.trim() || "",
    authUrl: "https://www.epicgames.com/id/authorize",
    tokenUrl: "https://api.epicgames.dev/epic/oauth/v2/token",
    scope: "basic_profile",
    tokenAuth: "basic",
    async profile(accessToken) {
      const response = await fetch("https://api.epicgames.dev/epic/oauth/v2/userInfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const body = await response.json();
      const id = body.sub || body.account_id;
      if (!response.ok || !id) throw new Error("Epic Games did not return an account.");
      return {
        id: String(id),
        email: String(body.email || ""),
        name: String(body.preferred_username || body.name || ""),
      };
    },
  },
  apple: {
    id: "apple",
    label: "Apple",
    button: "Continue with Apple",
    clientId: () => process.env.APPLE_CLIENT_ID?.trim() || "",
    clientSecret: () => process.env.APPLE_CLIENT_SECRET?.trim() || "",
    authUrl: "https://appleid.apple.com/auth/authorize",
    tokenUrl: "https://appleid.apple.com/auth/token",
    scope: "name email",
    async profile() {
      throw new Error("Apple sign-in is not connected on this site yet.");
    },
  },
  discord: {
    id: "discord",
    label: "Discord",
    button: "Continue with Discord",
    clientId: () => process.env.DISCORD_CLIENT_ID?.trim() || "",
    clientSecret: () => process.env.DISCORD_CLIENT_SECRET?.trim() || "",
    authUrl: "https://discord.com/oauth2/authorize",
    tokenUrl: "https://discord.com/api/oauth2/token",
    scope: "identify email",
    async profile(accessToken) {
      const response = await fetch("https://discord.com/api/users/@me", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const body = await response.json();
      if (!response.ok || !body.id) throw new Error("Discord did not return an account.");
      return { id: String(body.id), email: String(body.email || ""), name: String(body.global_name || body.username || "") };
    },
  },
};

function mockEnabled() {
  return process.env.HOPEFORTH_OAUTH_MOCK === "1" && !process.env.VERCEL && !process.env.CURSOR_APP_ID;
}

export function providerList() {
  const providers = Object.values(PROVIDERS).map((provider) => ({
    id: provider.id,
    label: provider.label,
    button: provider.button,
    connected: Boolean(provider.clientId() && provider.clientSecret()),
  }));
  if (mockEnabled()) {
    providers.push({
      id: "mock",
      label: "Test sign-in",
      button: "Continue with test sign-in",
      connected: true,
    });
  }
  return providers;
}

function providerById(id) {
  if (id === "mock" && mockEnabled()) {
    return { id: "mock", label: "Test sign-in", button: "Continue with test sign-in" };
  }
  return PROVIDERS[id] || null;
}

function configured(provider) {
  if (provider.id === "mock") return mockEnabled();
  return Boolean(provider.clientId() && provider.clientSecret());
}

export function requestOrigin(req) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "127.0.0.1").split(",")[0].trim();
  const proto = String(req.headers["x-forwarded-proto"] || (process.env.VERCEL ? "https" : "http")).split(",")[0].trim();
  return `${proto}://${host}`;
}

function callbackUrl(req) {
  return `${requestOrigin(req)}/api/oauth-callback`;
}

function queryOf(req) {
  if (req.query && typeof req.query === "object") return req.query;
  const url = new URL(req.url || "/", "http://hopeforth.local");
  return Object.fromEntries(url.searchParams.entries());
}

function redirect(res, location, cookies = []) {
  res.statusCode = 302;
  res.setHeader("Location", location);
  res.setHeader("Cache-Control", "no-store");
  if (cookies.length) res.setHeader("Set-Cookie", cookies);
  res.end();
}

function siteRedirect(req, params) {
  const url = new URL("/", requestOrigin(req));
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.pathname + url.search;
}

function hashState(state) {
  return createHash("sha256").update(state).digest("hex");
}

async function saveState(provider, mode, userId) {
  const store = await getStore();
  const state = randomBytes(24).toString("hex");
  const expires = new Date(Date.now() + STATE_MINUTES * 60 * 1000).toISOString();
  await store.query("delete from oauth_states where expires_at <= $1", [new Date().toISOString()]);
  await store.query(
    "insert into oauth_states (id, provider, mode, user_id, expires_at) values ($1, $2, $3, $4, $5)",
    [hashState(state), provider, mode, userId || "", expires]
  );
  return state;
}

async function takeState(state) {
  const store = await getStore();
  const rows = await store.query(
    "select * from oauth_states where id = $1 and expires_at > $2",
    [hashState(state), new Date().toISOString()]
  );
  await store.query("delete from oauth_states where id = $1", [hashState(state)]);
  return rows[0] || null;
}

async function exchangeCode(provider, code, req) {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: callbackUrl(req),
    client_id: provider.clientId(),
    client_secret: provider.clientSecret(),
  });
  const headers = { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" };
  if (provider.tokenAuth === "basic") {
    headers.Authorization = `Basic ${Buffer.from(`${provider.clientId()}:${provider.clientSecret()}`).toString("base64")}`;
    body.delete("client_secret");
  }
  const response = await fetch(provider.tokenUrl, { method: "POST", headers, body });
  const payload = await response.json();
  if (!response.ok || !payload.access_token) {
    throw new Error(`${provider.label} sign-in did not finish.`);
  }
  return provider.profile(payload.access_token);
}

async function mockProfile(code) {
  const [id, email, name] = String(code || "").split("|");
  if (!id) throw new Error("Test sign-in did not finish.");
  return { id, email: email || "", name: name || "Test player" };
}

function accountEmail(provider, profile) {
  const email = String(profile.email || "").trim().toLowerCase();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120) return email;
  return `${provider}-${profile.id}@users.hopeforth.invalid`.slice(0, 120);
}

async function identityUser(provider, providerUserId) {
  const store = await getStore();
  const rows = await store.query(
    `select users.* from identities
     join users on users.id = identities.user_id
     where identities.provider = $1 and identities.provider_user_id = $2`,
    [provider, providerUserId]
  );
  return rows[0] || null;
}

async function attachIdentity(userId, provider, profile) {
  const store = await getStore();
  const existing = await store.query(
    "select user_id from identities where provider = $1 and provider_user_id = $2",
    [provider, profile.id]
  );
  if (existing[0] && existing[0].user_id !== userId) {
    throw new Error("That sign-in is already linked to another Hopeforth account.");
  }
  if (!existing[0]) {
    await store.query(
      "insert into identities (provider, provider_user_id, user_id, email, created_at) values ($1, $2, $3, $4, $5)",
      [provider, profile.id, userId, profile.email || "", new Date().toISOString()]
    );
  }
}

async function createSocialUser(provider, profile) {
  const store = await getStore();
  const id = randomBytes(16).toString("hex");
  const email = accountEmail(provider, profile);
  await store.query(
    `insert into users (id, email, password_hash, player_name, created_at)
     values ($1, $2, $3, $4, $5)`,
    [id, email, `social$${randomBytes(16).toString("hex")}`, "", new Date().toISOString()]
  );
  await attachIdentity(id, provider, profile);
  return (await store.query("select * from users where id = $1", [id]))[0];
}

export async function startOAuth(req, res) {
  const query = queryOf(req);
  const provider = providerById(String(query.provider || ""));
  const mode = query.mode === "link" ? "link" : "login";
  if (!provider) {
    redirect(res, siteRedirect(req, { login: "error", message: "That sign-in option is not available." }));
    return;
  }
  if (!configured(provider)) {
    redirect(res, siteRedirect(req, {
      login: "error",
      message: `${provider.label} sign-in is not connected on this site yet.`,
    }));
    return;
  }
  const sessionUser = await userFromRequest(req);
  if (mode === "link" && !sessionUser) {
    redirect(res, siteRedirect(req, { login: "error", message: "Log in before linking another sign-in." }));
    return;
  }
  const state = await saveState(provider.id, mode, sessionUser?.id || "");
  if (provider.id === "mock") {
    const mock = new URL("/api/oauth-mock", requestOrigin(req));
    mock.searchParams.set("state", state);
    redirect(res, mock.pathname + mock.search);
    return;
  }
  const auth = new URL(provider.authUrl);
  auth.searchParams.set("client_id", provider.clientId());
  auth.searchParams.set("redirect_uri", callbackUrl(req));
  auth.searchParams.set("response_type", "code");
  auth.searchParams.set("scope", provider.scope);
  auth.searchParams.set("state", state);
  if (provider.id === "google") auth.searchParams.set("prompt", "select_account");
  redirect(res, auth.toString());
}

export async function finishOAuthCallback(req, res) {
  const query = queryOf(req);
  if (query.error) {
    redirect(res, siteRedirect(req, { login: "error", message: "That sign-in was cancelled." }));
    return;
  }
  const saved = await takeState(String(query.state || ""));
  const provider = saved ? providerById(saved.provider) : null;
  if (!saved || !provider || !query.code) {
    redirect(res, siteRedirect(req, { login: "error", message: "That sign-in expired. Try again." }));
    return;
  }
  try {
    const profile = provider.id === "mock"
      ? await mockProfile(query.code)
      : await exchangeCode(provider, String(query.code), req);
    if (saved.mode === "link") {
      const sessionUser = await userFromRequest(req);
      if (!sessionUser || sessionUser.id !== saved.user_id) {
        redirect(res, siteRedirect(req, { login: "error", message: "Log in again before linking that sign-in." }));
        return;
      }
      await attachIdentity(sessionUser.id, provider.id, profile);
      redirect(res, siteRedirect(req, { login: "linked" }));
      return;
    }
    const linked = await identityUser(provider.id, profile.id);
    if (linked) {
      const token = await createSessionForUser(linked.id);
      redirect(res, siteRedirect(req, { login: linked.player_name ? "ok" : "finish" }), [sessionCookie(token, req)]);
      return;
    }
    const email = String(profile.email || "").trim().toLowerCase();
    if (email) {
      const existing = await findUserByEmail(email);
      if (existing) {
        redirect(res, siteRedirect(req, {
          login: "conflict",
          provider: provider.label,
          email,
        }));
        return;
      }
    }
    const user = await createSocialUser(provider.id, profile);
    const token = await createSessionForUser(user.id);
    redirect(res, siteRedirect(req, { login: "finish" }), [sessionCookie(token, req)]);
  } catch (error) {
    redirect(res, siteRedirect(req, {
      login: "error",
      message: error.message || "That sign-in did not finish.",
    }));
  }
}

export async function mockOAuthPage(req, res) {
  if (!mockEnabled()) {
    res.statusCode = 404;
    res.end("Not found");
    return;
  }
  const state = String(queryOf(req).state || "");
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(`<!DOCTYPE html>
<html lang="en"><body>
  <h1>Test sign-in</h1>
  <p>This page is only for local checks.</p>
  <form method="get" action="/api/oauth-callback">
    <input type="hidden" name="state" value="${state.replace(/[^a-f0-9]/g, "")}" />
    <label>Account id <input name="code" value="mock-player|mock.player@example.com|Mock Player" /></label>
    <button type="submit">Continue</button>
  </form>
</body></html>`);
}
