import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";

const SCHEMA = [
  `create table if not exists users (
    id text primary key,
    email text not null unique,
    password_hash text not null,
    player_name text not null,
    daily_last_claim text not null default '',
    daily_streak integer not null default 0,
    daily_pending text,
    created_at text not null
  )`,
  `create table if not exists sessions (
    id text primary key,
    user_id text not null,
    expires_at text not null
  )`,
  `create table if not exists saves (
    user_id text not null,
    name text not null,
    payload text not null,
    updated_at text not null,
    primary key (user_id, name)
  )`,
  `create table if not exists identities (
    provider text not null,
    provider_user_id text not null,
    user_id text not null,
    email text not null default '',
    created_at text not null,
    primary key (provider, provider_user_id)
  )`,
  `create table if not exists oauth_states (
    id text primary key,
    provider text not null,
    mode text not null,
    user_id text not null default '',
    expires_at text not null
  )`,
  `create table if not exists app_secrets (
    name text primary key,
    value text not null
  )`,
];

let ready;

function databaseUrl() {
  return process.env.DATABASE_URL?.trim() || "";
}

function sqlitePath() {
  return process.env.HOPEFORTH_SQLITE_PATH || join(process.cwd(), ".data", "hopeforth.sqlite");
}

async function openStore() {
  if (databaseUrl()) {
    const pool = new pg.Pool({ connectionString: databaseUrl(), max: 3 });
    for (const statement of SCHEMA) await pool.query(statement);
    return {
      kind: "postgres",
      async query(sql, params = []) {
        const result = await pool.query(sql, params);
        return result.rows;
      },
    };
  }

  if (process.env.VERCEL || process.env.CURSOR_APP_ID) {
    throw new Error("Online accounts need DATABASE_URL.");
  }

  const file = sqlitePath();
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  for (const statement of SCHEMA) db.exec(statement);
  return {
    kind: "sqlite",
    async query(sql, params = []) {
      const converted = sql.replace(/\$(\d+)/g, "?");
      const statement = db.prepare(converted);
      if (/^\s*select/i.test(converted)) return statement.all(...params);
      statement.run(...params);
      return [];
    },
  };
}

export async function getStore() {
  if (!ready) {
    ready = openStore().catch((error) => {
      ready = undefined;
      throw error;
    });
  }
  return ready;
}
