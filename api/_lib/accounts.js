import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getStore } from "./store.js";

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = "hopeforth_session";
const SESSION_DAYS = 14;

const DAILY_REWARDS = [
  { mood: 3, energy: 6, awareness: 1, label: "A quiet start" },
  { mood: 3, energy: 8, awareness: 1, label: "A second morning" },
  { mood: 4, energy: 8, awareness: 2, label: "You came back" },
  { mood: 4, energy: 10, awareness: 2, label: "A steady return" },
  { mood: 5, energy: 10, awareness: 2, label: "Five days of showing up" },
  { mood: 5, energy: 12, awareness: 3, label: "A longer thread" },
  { mood: 6, energy: 12, awareness: 3, label: "A full week of returns" },
];

let cachedSessionSecret = "";

function publishedApp() {
  return Boolean(process.env.VERCEL || process.env.CURSOR_APP_ID);
}

function sessionSecret() {
  const secret = process.env.SESSION_SECRET?.trim() || cachedSessionSecret;
  if (secret) return secret;
  if (publishedApp()) throw new Error("Online accounts are not ready yet.");
  return "hopeforth-local-session";
}

export async function ensureSessionSecret() {
  if (process.env.SESSION_SECRET?.trim() || cachedSessionSecret) return;
  if (!publishedApp()) return;
  const store = await getStore();
  const rows = await store.query("select value from app_secrets where name = $1", ["session"]);
  if (rows[0]?.value) {
    cachedSessionSecret = rows[0].value;
    return;
  }
  const value = randomBytes(32).toString("hex");
  try {
    await store.query(
      "insert into app_secrets (name, value) values ($1, $2)",
      ["session", value]
    );
  } catch {
    // Another request stored the secret first.
  }
  const saved = await store.query("select value from app_secrets where name = $1", ["session"]);
  cachedSessionSecret = saved[0]?.value || value;
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function validateRegistration({ email, password, playerName }) {
  const cleanEmail = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 120) {
    return "Enter a valid email address.";
  }
  if (String(password || "").length < 8 || String(password || "").length > 72) {
    return "Use a password with 8 to 72 characters.";
  }
  const name = String(playerName || "").trim();
  if (name.length < 1 || name.length > 40) {
    return "Enter the player name for this account.";
  }
  return "";
}

async function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const derived = await scrypt(String(password), `${sessionSecret()}:${salt}`, 64);
  return `scrypt$${salt}$${Buffer.from(derived).toString("hex")}`;
}

async function passwordMatches(password, stored) {
  const [scheme, salt, hash] = String(stored || "").split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const derived = await scrypt(String(password), `${sessionSecret()}:${salt}`, 64);
  const left = Buffer.from(hash, "hex");
  const right = Buffer.from(derived);
  return left.length === right.length && timingSafeEqual(left, right);
}

function hashToken(token) {
  return createHash("sha256").update(`${sessionSecret()}:${token}`).digest("hex");
}

function todayStamp(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function yesterdayStamp(date = new Date()) {
  const previous = new Date(date);
  previous.setUTCDate(previous.getUTCDate() - 1);
  return todayStamp(previous);
}

function publicUser(row, links = []) {
  const playerName = row.player_name || "";
  return {
    email: row.email,
    playerName,
    displayName: playerName || "Traveler",
    needsPlayerName: !playerName,
    hasPassword: !String(row.password_hash || "").startsWith("social$"),
    links,
  };
}

export async function listLinks(userId) {
  const store = await getStore();
  const rows = await store.query(
    "select provider, email from identities where user_id = $1 order by provider",
    [userId]
  );
  return rows.map((row) => ({ provider: row.provider, email: row.email || "" }));
}

export async function findUserByEmail(email) {
  const store = await getStore();
  const rows = await store.query("select * from users where email = $1", [normalizeEmail(email)]);
  return rows[0] || null;
}

export async function createSessionForUser(userId) {
  return createSession(userId);
}

async function publicAccount(row) {
  return publicUser(row, await listLinks(row.id));
}

function dailyFromUser(row) {
  const today = todayStamp();
  const claimed = row.daily_last_claim === today;
  const streak = Number(row.daily_streak || 0);
  const nextStreak = claimed ? streak : row.daily_last_claim === yesterdayStamp() ? streak + 1 : 1;
  const reward = DAILY_REWARDS[Math.min(nextStreak, DAILY_REWARDS.length) - 1];
  let pending = null;
  if (row.daily_pending) {
    try { pending = JSON.parse(row.daily_pending); } catch { pending = null; }
  }
  return {
    claimed,
    streak: claimed ? streak : Math.max(0, nextStreak - 1),
    nextStreak,
    reward,
    pending,
  };
}

function readCookie(req, name) {
  const header = req.headers?.cookie || "";
  const parts = header.split(";").map((part) => part.trim());
  const found = parts.find((part) => part.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : "";
}

export function sessionCookie(token, req) {
  const secure = Boolean(req.headers?.["x-forwarded-proto"] === "https" || process.env.VERCEL || process.env.CURSOR_APP_ID);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(req) {
  const secure = Boolean(req.headers?.["x-forwarded-proto"] === "https" || process.env.VERCEL || process.env.CURSOR_APP_ID);
  const parts = [`${SESSION_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

async function createSession(userId) {
  const store = await getStore();
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  await store.query(
    "insert into sessions (id, user_id, expires_at) values ($1, $2, $3)",
    [hashToken(token), userId, expires]
  );
  return token;
}

export async function userFromRequest(req) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return null;
  const store = await getStore();
  const rows = await store.query(
    `select users.* from sessions
     join users on users.id = sessions.user_id
     where sessions.id = $1 and sessions.expires_at > $2`,
    [hashToken(token), new Date().toISOString()]
  );
  return rows[0] || null;
}

export async function registerAccount(body) {
  const problem = validateRegistration(body || {});
  if (problem) return { ok: false, status: 400, error: problem };
  const store = await getStore();
  const email = normalizeEmail(body.email);
  const existing = await store.query("select id from users where email = $1", [email]);
  if (existing.length) return { ok: false, status: 409, error: "An account with that email already exists." };
  const id = randomBytes(16).toString("hex");
  const playerName = String(body.playerName).trim().slice(0, 40);
  await store.query(
    `insert into users (id, email, password_hash, player_name, created_at)
     values ($1, $2, $3, $4, $5)`,
    [id, email, await hashPassword(body.password), playerName, new Date().toISOString()]
  );
  const token = await createSession(id);
  const user = (await store.query("select * from users where id = $1", [id]))[0];
  return { ok: true, token, user: await publicAccount(user), daily: dailyFromUser(user) };
}

export async function loginAccount(body) {
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || "");
  if (!email || !password) return { ok: false, status: 400, error: "Enter the email and password for this account." };
  const store = await getStore();
  const rows = await store.query("select * from users where email = $1", [email]);
  const user = rows[0];
  if (user && String(user.password_hash || "").startsWith("social$")) {
    return { ok: false, status: 401, error: "This account uses a linked sign-in. Continue with that sign-in instead." };
  }
  if (!user || !(await passwordMatches(password, user.password_hash))) {
    return { ok: false, status: 401, error: "That email or password does not match an account." };
  }
  const token = await createSession(user.id);
  return { ok: true, token, user: await publicAccount(user), daily: dailyFromUser(user) };
}

export async function finishPlayerName(req, playerName) {
  const user = await userFromRequest(req);
  if (!user) return { ok: false, status: 401, error: "Log in to finish this account." };
  const name = String(playerName || "").trim();
  if (name.length < 1 || name.length > 40) {
    return { ok: false, status: 400, error: "Enter the player name for this account." };
  }
  const store = await getStore();
  await store.query("update users set player_name = $1 where id = $2", [name, user.id]);
  const updated = (await store.query("select * from users where id = $1", [user.id]))[0];
  return { ok: true, user: await publicAccount(updated), daily: dailyFromUser(updated) };
}

export async function unlinkProvider(req, provider) {
  const user = await userFromRequest(req);
  if (!user) return { ok: false, status: 401, error: "Log in to change linked sign-ins." };
  const links = await listLinks(user.id);
  const hasPassword = !String(user.password_hash || "").startsWith("social$");
  if (!hasPassword && links.length <= 1) {
    return { ok: false, status: 409, error: "Keep at least one sign-in on this account." };
  }
  if (!links.some((link) => link.provider === provider)) {
    return { ok: false, status: 404, error: "That sign-in is not linked to this account." };
  }
  const store = await getStore();
  await store.query("delete from identities where user_id = $1 and provider = $2", [user.id, provider]);
  const updated = (await store.query("select * from users where id = $1", [user.id]))[0];
  return { ok: true, user: await publicAccount(updated), daily: dailyFromUser(updated) };
}

export async function logoutAccount(req) {
  const token = readCookie(req, SESSION_COOKIE);
  if (!token) return;
  const store = await getStore();
  await store.query("delete from sessions where id = $1", [hashToken(token)]);
}

export async function accountState(req) {
  const user = await userFromRequest(req);
  if (!user) return { ok: true, user: null, daily: null };
  return { ok: true, user: await publicAccount(user), daily: dailyFromUser(user) };
}

export async function claimDaily(req) {
  const user = await userFromRequest(req);
  if (!user) return { ok: false, status: 401, error: "Log in to claim a daily reward." };
  const today = todayStamp();
  if (user.daily_last_claim === today) {
    return { ok: false, status: 409, error: "Today's reward is already claimed.", daily: dailyFromUser(user) };
  }
  const streak = user.daily_last_claim === yesterdayStamp() ? Number(user.daily_streak || 0) + 1 : 1;
  const reward = { ...DAILY_REWARDS[Math.min(streak, DAILY_REWARDS.length) - 1], streak };
  const store = await getStore();
  await store.query(
    "update users set daily_last_claim = $1, daily_streak = $2, daily_pending = $3 where id = $4",
    [today, streak, JSON.stringify(reward), user.id]
  );
  const updated = (await store.query("select * from users where id = $1", [user.id]))[0];
  return { ok: true, reward, daily: dailyFromUser(updated) };
}

export async function takePending(req) {
  const user = await userFromRequest(req);
  if (!user) return { ok: false, status: 401, error: "Log in to use a daily reward." };
  let pending = null;
  if (user.daily_pending) {
    try { pending = JSON.parse(user.daily_pending); } catch { pending = null; }
  }
  if (pending) {
    const store = await getStore();
    await store.query("update users set daily_pending = null where id = $1", [user.id]);
  }
  return { ok: true, reward: pending };
}

function safeSaveName(filename) {
  let name = String(filename || "autosave").trim() || "autosave";
  name = name.replaceAll("\\", "/").split("/").pop();
  name = name.replace(/\.json$/i, "");
  return name.slice(0, 40) || "autosave";
}

export async function listSaves(req) {
  const user = await userFromRequest(req);
  if (!user) return { ok: false, status: 401, error: "Log in to open account saves." };
  const store = await getStore();
  const rows = await store.query("select name, payload from saves where user_id = $1 order by name", [user.id]);
  const saves = {};
  for (const row of rows) {
    try { saves[row.name] = JSON.parse(row.payload); } catch { /* skip a damaged save */ }
  }
  return { ok: true, saves };
}

export async function writeSave(req, name, payload) {
  const user = await userFromRequest(req);
  if (!user) return { ok: false, status: 401, error: "Log in to save to this account." };
  if (!payload || typeof payload !== "object") return { ok: false, status: 400, error: "That save could not be stored." };
  const saveName = safeSaveName(name);
  const encoded = JSON.stringify(payload);
  if (encoded.length > 200000) return { ok: false, status: 413, error: "That save is too large to store." };
  const store = await getStore();
  const existing = await store.query("select name from saves where user_id = $1 and name = $2", [user.id, saveName]);
  if (existing.length) {
    await store.query(
      "update saves set payload = $1, updated_at = $2 where user_id = $3 and name = $4",
      [encoded, new Date().toISOString(), user.id, saveName]
    );
  } else {
    await store.query(
      "insert into saves (user_id, name, payload, updated_at) values ($1, $2, $3, $4)",
      [user.id, saveName, encoded, new Date().toISOString()]
    );
  }
  return { ok: true, name: saveName };
}
