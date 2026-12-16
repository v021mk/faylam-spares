CREATE TABLE IF NOT EXISTS daily_summary_runs (
    summary_date DATE PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
