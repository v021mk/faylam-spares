const webpush = require('web-push');
const pool = require('../db');

function configurePush() {
    const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;

    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
        throw new Error('Web Push VAPID configuration is incomplete.');
    }

    webpush.setVapidDetails(
        VAPID_SUBJECT,
        VAPID_PUBLIC_KEY,
        VAPID_PRIVATE_KEY
    );
}

function getPublicKey() {
    return process.env.VAPID_PUBLIC_KEY || null;
}

async function saveSubscription(userId, subscription) {
    const endpoint = subscription.endpoint;
    const p256dh = subscription.keys.p256dh;
    const auth = subscription.keys.auth;
    const expirationTime = subscription.expirationTime || null;

    await pool.query(
        `INSERT INTO push_subscriptions
            (user_id, endpoint, p256dh, auth, expiration_time)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (endpoint)
         DO UPDATE SET
            user_id = EXCLUDED.user_id,
            p256dh = EXCLUDED.p256dh,
            auth = EXCLUDED.auth,
            expiration_time = EXCLUDED.expiration_time,
            updated_at = NOW()`,
        [userId, endpoint, p256dh, auth, expirationTime]
    );
}

async function removeSubscription(userId, endpoint) {
    await pool.query(
        `DELETE FROM push_subscriptions
         WHERE user_id = $1 AND endpoint = $2`,
        [userId, endpoint]
    );
}

async function sendPushToOwners(title, body, data = {}) {
    try {
        configurePush();

        const result = await pool.query(
            `SELECT ps.id, ps.user_id, ps.endpoint, ps.p256dh, ps.auth
             FROM push_subscriptions ps
             JOIN users u ON u.id = ps.user_id
             WHERE u.role = 'owner' AND u.is_active = TRUE`
        );

        const payload = JSON.stringify({
            title,
            body,
            data: {
                url: '/#/owner',
                ...data
            }
        });

        const outcomes = await Promise.allSettled(
            result.rows.map(async (row) => {
                const subscription = {
                    endpoint: row.endpoint,
                    keys: {
                        p256dh: row.p256dh,
                        auth: row.auth
                    }
                };

                try {
                    await webpush.sendNotification(subscription, payload);
                    return 'sent';
                } catch (error) {
                    if (error.statusCode === 404 || error.statusCode === 410) {
                        await pool.query(
                            'DELETE FROM push_subscriptions WHERE id = $1',
                            [row.id]
                        );
                    }

                    throw error;
                }
            })
        );

        const sent = outcomes.filter(item => item.status === 'fulfilled').length;
        const failed = outcomes.length - sent;

        if (failed > 0) {
            console.warn(`Push delivery: ${sent} sent, ${failed} failed.`);
        }

        return { sent, failed };
    } catch (error) {
        console.error('Push notification service error:', error.message);
        return { sent: 0, failed: 0, error: error.message };
    }
}

module.exports = {
    getPublicKey,
    saveSubscription,
    removeSubscription,
    sendPushToOwners
};
