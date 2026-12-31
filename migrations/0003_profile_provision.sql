-- Explicit opt-in authorization for first-login native profile creation.
CREATE TABLE IF NOT EXISTS portal_profile_intents(
 uid TEXT NOT NULL REFERENCES portal_users(uid),
 application TEXT NOT NULL CHECK(application IN ('finance','hr','gudang','payment','administrasi')),
 grant_id TEXT NOT NULL UNIQUE,
 role TEXT NOT NULL,
 email TEXT NOT NULL,
 employee_nip TEXT NOT NULL DEFAULT '',
 policy_change_id TEXT NOT NULL,
 user_revision INTEGER NOT NULL,
 actor_uid TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 created_at TEXT NOT NULL,
 PRIMARY KEY(uid,application)
);
