CREATE TABLE IF NOT EXISTS rent_reminder_runs (
    reminder_month DATE PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
