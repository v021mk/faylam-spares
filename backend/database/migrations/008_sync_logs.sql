
-- Offline transaction synchronization history
CREATE TABLE IF NOT EXISTS sync_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    device_id VARCHAR(120) NOT NULL,

    client_transaction_id UUID,

    transaction_type VARCHAR(50) NOT NULL
        CHECK (transaction_type IN (
            'sale',
            'stock_movement',
            'expense'
        )),

    sync_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (sync_status IN (
            'pending',
            'processing',
            'completed',
            'failed',
            'conflict'
        )),

    attempt_count INTEGER NOT NULL DEFAULT 0
        CHECK (attempt_count >= 0),

    error_message TEXT,

    conflict_details JSONB,

    last_attempt_at TIMESTAMPTZ,

    completed_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_logs_device
    ON sync_logs(device_id);

CREATE INDEX IF NOT EXISTS idx_sync_logs_status
    ON sync_logs(sync_status);

CREATE INDEX IF NOT EXISTS idx_sync_logs_transaction
    ON sync_logs(client_transaction_id);

CREATE INDEX IF NOT EXISTS idx_sync_logs_created
    ON sync_logs(created_at);
