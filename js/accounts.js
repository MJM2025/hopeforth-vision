export const GUEST_SAVE_KEY = "hopeforth-vision-saves";

let session = null;
let daily = null;
let remoteSaves = {};

async function api(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  let body = {};
  try { body = await response.json(); } catch { body = {}; }
  if (!response.ok || body.ok === false) {
    return { ok: false, error: body.error || "Online accounts are unavailable right now.", status: response.status, ...body };
  }
  return { ok: true, ...body };
}

function remember(body) {
  session = body.user
    ? {
        email: body.user.email,
        playerName: body.user.playerName,
        displayName: body.user.displayName || body.user.playerName || "Traveler",
        needsPlayerName: Boolean(body.user.needsPlayerName),
        hasPassword: body.user.hasPassword !== false,
        links: body.user.links || [],
      }
    : null;
  daily = body.daily || null;
}

export function currentSession() {
  return session;
}

export function dailyStatus() {
  if (!session || !daily) return null;
  return { ...daily, email: session.email, displayName: session.displayName };
}

export function readRemoteSaves() {
  return remoteSaves;
}

export async function refreshRemoteSaves() {
  if (!session) {
    remoteSaves = {};
    return remoteSaves;
  }
  const result = await api("/api/saves");
  remoteSaves = result.ok ? result.saves || {} : {};
  return remoteSaves;
}

export async function writeRemoteSave(name, payload) {
  const result = await api("/api/saves", {
    method: "PUT",
    body: JSON.stringify({ name, payload }),
  });
  if (result.ok) remoteSaves[name] = payload;
  return result;
}

export async function restoreSession() {
  const result = await api("/api/me");
  if (!result.ok) {
    session = null;
    daily = null;
    remoteSaves = {};
    return result;
  }
  remember(result);
  if (session) await refreshRemoteSaves();
  return { ok: true, session, daily };
}

export async function createAccount(email, password, playerName) {
  const result = await api("/api/register", {
    method: "POST",
    body: JSON.stringify({ email, password, playerName }),
  });
  if (!result.ok) return result;
  remember(result);
  await refreshRemoteSaves();
  return { ok: true, session, daily };
}

export async function loginAccount(email, password) {
  const result = await api("/api/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!result.ok) return result;
  remember(result);
  await refreshRemoteSaves();
  return { ok: true, session, daily };
}

export async function loadProviders() {
  const result = await api("/api/providers");
  return result.ok ? result.providers || [] : [];
}

export async function finishAccountName(playerName) {
  const result = await api("/api/oauth-finish", {
    method: "POST",
    body: JSON.stringify({ playerName }),
  });
  if (!result.ok) return result;
  remember(result);
  await refreshRemoteSaves();
  return { ok: true, session, daily };
}

export async function unlinkProvider(provider) {
  const result = await api("/api/links", {
    method: "POST",
    body: JSON.stringify({ action: "unlink", provider }),
  });
  if (!result.ok) return result;
  remember(result);
  return { ok: true, session, daily };
}

export async function logoutAccount() {
  await api("/api/logout", { method: "POST", body: "{}" });
  session = null;
  daily = null;
  remoteSaves = {};
}

export async function claimDailyReward() {
  const result = await api("/api/daily", {
    method: "POST",
    body: JSON.stringify({ action: "claim" }),
  });
  if (result.daily) daily = result.daily;
  return result;
}

export async function takePendingReward() {
  if (!session) return null;
  const result = await api("/api/daily", {
    method: "POST",
    body: JSON.stringify({ action: "take" }),
  });
  if (result.ok && daily) daily = { ...daily, pending: null };
  return result.ok ? result.reward : null;
}
