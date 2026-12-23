const ACCOUNTS_KEY = "hopeforth-vision-accounts";
const SESSION_KEY = "hopeforth-vision-session";
export const GUEST_SAVE_KEY = "hopeforth-vision-saves";

const DAILY_REWARDS = [
  { mood: 3, energy: 6, awareness: 1, label: "A quiet start" },
  { mood: 3, energy: 8, awareness: 1, label: "A second morning" },
  { mood: 4, energy: 8, awareness: 2, label: "You came back" },
  { mood: 4, energy: 10, awareness: 2, label: "A steady return" },
  { mood: 5, energy: 10, awareness: 2, label: "Five days of showing up" },
  { mood: 5, energy: 12, awareness: 3, label: "A longer thread" },
  { mood: 6, energy: 12, awareness: 3, label: "A full week of returns" },
];

function readJson(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : fallback;
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, value) {
  storage.setItem(key, JSON.stringify(value));
}

function normalizeUsername(username) {
  return String(username || "").trim().toLowerCase();
}

export function validateCredentials(username, password) {
  const name = normalizeUsername(username);
  if (!/^[a-z0-9_]{3,24}$/.test(name)) {
    return "Use 3 to 24 letters, numbers, or underscores for the login name.";
  }
  if (String(password || "").length < 6) {
    return "Use a password with at least 6 characters.";
  }
  return "";
}

function bytesToHex(buffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password, salt) {
  const encoded = new TextEncoder().encode(String(password || ""));
  const saltBytes = new TextEncoder().encode(salt);
  const key = await crypto.subtle.importKey("raw", encoded, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: saltBytes, iterations: 120000, hash: "SHA-256" },
    key,
    256
  );
  return bytesToHex(bits);
}

function randomSalt() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

function readAccounts() {
  return readJson(localStorage, ACCOUNTS_KEY, {});
}

function writeAccounts(accounts) {
  writeJson(localStorage, ACCOUNTS_KEY, accounts);
}

export function todayStamp(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function yesterdayStamp(date = new Date()) {
  const previous = new Date(date);
  previous.setDate(previous.getDate() - 1);
  return todayStamp(previous);
}

export function currentSession() {
  const session = readJson(sessionStorage, SESSION_KEY, null);
  if (!session || !session.username) return null;
  const account = readAccounts()[session.username];
  if (!account) return null;
  return { username: account.username, displayName: account.displayName || account.username };
}

export function saveKeyForSession() {
  const session = currentSession();
  return session ? `${GUEST_SAVE_KEY}:${session.username}` : GUEST_SAVE_KEY;
}

export function logoutAccount() {
  sessionStorage.removeItem(SESSION_KEY);
}

export async function createAccount(username, password, displayName) {
  const problem = validateCredentials(username, password);
  if (problem) return { ok: false, error: problem };
  const name = normalizeUsername(username);
  const accounts = readAccounts();
  if (accounts[name]) return { ok: false, error: "That login name is already saved in this browser." };
  const salt = randomSalt();
  accounts[name] = {
    username: name,
    displayName: String(displayName || "").trim().slice(0, 40) || name,
    salt,
    hash: await hashPassword(password, salt),
    daily: { lastClaim: "", streak: 0, pending: null },
  };
  writeAccounts(accounts);
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ username: name }));
  importGuestSaves(name);
  return { ok: true, session: currentSession() };
}

export async function loginAccount(username, password) {
  const name = normalizeUsername(username);
  const account = readAccounts()[name];
  if (!account) return { ok: false, error: "No save login with that name is stored in this browser." };
  const hash = await hashPassword(password, account.salt);
  if (hash !== account.hash) return { ok: false, error: "That password does not match this browser login." };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ username: name }));
  return { ok: true, session: currentSession() };
}

function importGuestSaves(username) {
  const accountKey = `${GUEST_SAVE_KEY}:${username}`;
  const existing = readJson(localStorage, accountKey, {});
  if (Object.keys(existing).length) return;
  const guest = readJson(localStorage, GUEST_SAVE_KEY, {});
  if (Object.keys(guest).length) writeJson(localStorage, accountKey, guest);
}

export function dailyStatus() {
  const session = currentSession();
  if (!session) return null;
  const account = readAccounts()[session.username];
  const today = todayStamp();
  const claimed = account.daily?.lastClaim === today;
  const streak = Number(account.daily?.streak || 0);
  const nextStreak = claimed ? streak : account.daily?.lastClaim === yesterdayStamp() ? streak + 1 : 1;
  const reward = DAILY_REWARDS[Math.min(nextStreak, DAILY_REWARDS.length) - 1];
  return {
    username: session.username,
    displayName: session.displayName,
    claimed,
    streak: claimed ? streak : Math.max(0, nextStreak - 1),
    nextStreak,
    reward,
    pending: account.daily?.pending || null,
  };
}

export function claimDailyReward() {
  const session = currentSession();
  if (!session) return { ok: false, error: "Log in to claim a daily reward." };
  const accounts = readAccounts();
  const account = accounts[session.username];
  const today = todayStamp();
  if (account.daily?.lastClaim === today) {
    return { ok: false, error: "Today's reward is already claimed.", status: dailyStatus() };
  }
  const streak = account.daily?.lastClaim === yesterdayStamp() ? Number(account.daily.streak || 0) + 1 : 1;
  const reward = DAILY_REWARDS[Math.min(streak, DAILY_REWARDS.length) - 1];
  account.daily = {
    lastClaim: today,
    streak,
    pending: { ...reward, streak },
  };
  writeAccounts(accounts);
  return { ok: true, reward: account.daily.pending, status: dailyStatus() };
}

export function takePendingReward() {
  const session = currentSession();
  if (!session) return null;
  const accounts = readAccounts();
  const account = accounts[session.username];
  const pending = account?.daily?.pending || null;
  if (!pending) return null;
  account.daily.pending = null;
  writeAccounts(accounts);
  return pending;
}
