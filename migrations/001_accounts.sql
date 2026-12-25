create table if not exists users (
  id text primary key,
  email text not null unique,
  password_hash text not null,
  player_name text not null,
  daily_last_claim text not null default '',
  daily_streak integer not null default 0,
  daily_pending text,
  created_at text not null
);

create table if not exists sessions (
  id text primary key,
  user_id text not null,
  expires_at text not null
);

create table if not exists saves (
  user_id text not null,
  name text not null,
  payload text not null,
  updated_at text not null,
  primary key (user_id, name)
);

create table if not exists identities (
  provider text not null,
  provider_user_id text not null,
  user_id text not null,
  email text not null default '',
  created_at text not null,
  primary key (provider, provider_user_id)
);

create table if not exists oauth_states (
  id text primary key,
  provider text not null,
  mode text not null,
  user_id text not null default '',
  expires_at text not null
);

create table if not exists app_secrets (
  name text primary key,
  value text not null
);
