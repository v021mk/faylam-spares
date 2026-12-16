
const cron = require('node-cron');
const pool = require('../db');
const { getRentSettings } = require('./rent.service');
const { sendPushToOwners } = require('./push.service');

const TIMEZONE = 'Africa/Nairobi';
let scheduledTask = null;

function getNairobiParts() {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(new Date());

    return Object.fromEntries(
        parts
            .filter(part => part.type !== 'literal')
            .map(part => [part.type, part.value])
    );
}

function formatMoney(value) {
    return Number(value).toLocaleString('en-KE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

async function sendRentReminder() {
    const dateParts = getNairobiParts();
    const today = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
    const settings = await getRentSettings();

    if (Number(dateParts.day) !== settings.dueDay) {
        return { skipped: true, reason: 'Not the rent due day.', today };
    }

    const reminderMonth = `${dateParts.year}-${dateParts.month}-01`;
    const title = 'FAYLAM SPARES Rent Reminder';
    const ordinal =
        settings.dueDay === 1 ? '1st' :
        settings.dueDay === 2 ? '2nd' :
        settings.dueDay === 3 ? '3rd' :
        `${settings.dueDay}th`;

    const message =
        `Monthly rent of KSh ${formatMoney(settings.amount)} is due today ` +
        `(${ordinal}).`;

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const runResult = await client.query(
            `INSERT INTO rent_reminder_runs (reminder_month)
             VALUES ($1)
             ON CONFLICT (reminder_month) DO NOTHING
             RETURNING reminder_month`,
            [reminderMonth]
        );

        if (runResult.rowCount === 0) {
            await client.query('COMMIT');
            console.log(`Rent reminder for ${reminderMonth} already exists.`);
            return { skipped: true, reason: 'Already sent this month.' };
        }

        const owners = await client.query(
            `SELECT id FROM users
             WHERE role = 'owner' AND is_active = TRUE`
        );

        for (const owner of owners.rows) {
            await client.query(
                `INSERT INTO notifications (
                    recipient_id, notification_type, title, message
                ) VALUES ($1, 'system', $2, $3)`,
                [owner.id, title, message]
            );
        }

        await client.query('COMMIT');

        try {
            const pushResult = await sendPushToOwners(title, message, {
                reminderType: 'rent',
                reminderMonth
            });
            console.log('Rent reminder push result:', pushResult);
        } catch (error) {
            console.error('Rent reminder push error:', error.message);
        }

        console.log(`Rent reminder saved for ${reminderMonth}.`);

        return {
            skipped: false,
            reminderMonth,
            ownersNotified: owners.rowCount,
            message
        };
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
}

function startRentReminderScheduler() {
    if (scheduledTask) return scheduledTask;

    scheduledTask = cron.schedule(
        '0 8 * * *',
        async () => {
            try {
                await sendRentReminder();
            } catch (error) {
                console.error('Rent reminder failed:', error.message);
            }
        },
        { timezone: TIMEZONE }
    );

    const now = getNairobiParts();

    if (Number(now.hour) >= 8) {
        sendRentReminder().catch(error => {
            console.error('Rent reminder startup check failed:', error.message);
        });
    }

    console.log('Rent reminder scheduled for 8:00 AM Africa/Nairobi.');
    return scheduledTask;
}

module.exports = {
    sendRentReminder,
    startRentReminderScheduler
};
