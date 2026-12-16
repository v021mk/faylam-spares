const pool = require('../db');

async function listNotifications(recipientId, limit = 50, offset = 0) {
    const [notificationsResult, countResult] = await Promise.all([
        pool.query(
            `SELECT
                id,
                notification_type,
                title,
                message,
                reference_type,
                reference_id,
                is_read,
                read_at,
                whatsapp_status,
                created_at
             FROM notifications
             WHERE recipient_id = $1
             ORDER BY created_at DESC, id DESC
             LIMIT $2 OFFSET $3`,
            [recipientId, limit, offset]
        ),

        pool.query(
            `SELECT
                COUNT(*) AS total,
                COUNT(*) FILTER (WHERE is_read = FALSE) AS unread
             FROM notifications
             WHERE recipient_id = $1`,
            [recipientId]
        )
    ]);

    return {
        notifications: notificationsResult.rows,
        total: Number(countResult.rows[0].total),
        unread: Number(countResult.rows[0].unread),
        limit,
        offset
    };
}

async function markNotificationAsRead(notificationId, recipientId) {
    const result = await pool.query(
        `UPDATE notifications
         SET is_read = TRUE,
             read_at = COALESCE(read_at, NOW())
         WHERE id = $1
           AND recipient_id = $2
         RETURNING id, is_read, read_at`,
        [notificationId, recipientId]
    );

    return result.rows[0] || null;
}

module.exports = {
    listNotifications,
    markNotificationAsRead
};
