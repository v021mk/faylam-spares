
-- Owner and system notifications
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    recipient_id UUID NOT NULL REFERENCES users(id),

    notification_type VARCHAR(50) NOT NULL
        CHECK (notification_type IN (
            'sale',
            'daily_summary',
            'low_stock',
            'system',
            'sync',
            'security'
        )),

    title VARCHAR(200) NOT NULL,

    message TEXT NOT NULL,

    reference_type VARCHAR(50),

    reference_id UUID,

    is_read BOOLEAN NOT NULL DEFAULT FALSE,

    read_at TIMESTAMPTZ,

    whatsapp_status VARCHAR(20) NOT NULL DEFAULT 'not_sent'
        CHECK (whatsapp_status IN (
            'not_sent',
            'pending',
            'sent',
            'failed'
        )),

    whatsapp_message_id VARCHAR(150),

    device_id VARCHAR(120),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient
    ON notifications(recipient_id);

CREATE INDEX IF NOT EXISTS idx_notifications_unread
    ON notifications(recipient_id, is_read);

CREATE INDEX IF NOT EXISTS idx_notifications_created
    ON notifications(created_at);

CREATE INDEX IF NOT EXISTS idx_notifications_whatsapp
    ON notifications(whatsapp_status);
