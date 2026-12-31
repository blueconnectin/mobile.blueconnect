-- Presentation-only access to public/externally authenticated shortcuts.
-- Native application policies are untouched; rolling back code leaves this table unused.
CREATE TABLE IF NOT EXISTS portal_shortcut_access (
  uid TEXT PRIMARY KEY REFERENCES portal_users(uid),
  shortcuts TEXT NOT NULL,
  change_id TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
