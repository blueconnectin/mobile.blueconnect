-- Additive migration. Existing users and native account mappings stay intact.
CREATE TABLE IF NOT EXISTS portal_application_access (
 uid TEXT PRIMARY KEY REFERENCES portal_users(uid),
 policies TEXT NOT NULL,
 change_id TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
