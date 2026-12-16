const cron = require('node-cron');
const pool = require('../db');
const { getReports } = require('./reports.service');
const { sendPushToOwners } = require('./push.service');

const TIMEZONE = 'Africa/Nairobi';
let scheduledTask = null;

function getNairobiDate() {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date());

    const values = {};
    for (const part of parts) {
        if (part.type !== 'literal') values[part.type] = part.value;
    }

    return `${values.year}-${values.month}-${values.day}`;
}

function formatMoney(value) {
    return Number(value || 0).toLocaleString('en-KE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

async function buildDailySummary(date = getNairobiDate()) {
    const report = await getReports(date, date);
    const sales = report.sales.summary;

    const revenue = Number(sales.revenue || 0);
    const transactions = Number(sales.transactions || 0);
    const unitsSold = Number(sales.units_sold || 0);
    const grossProfit = Number(sales.gross_profit || 0);

    return {
        date,
        title: 'FAYLAM SPARES Daily Sales Summary',
        message:
            `${date} | Sales: KSh ${formatMoney(revenue)} | ` +
            `Transactions: ${transactions} | Units sold: ${unitsSold} | ` +
            `Gross profit: KSh ${formatMoney(grossProfit)}`,
        revenue,
        transactions,
        unitsSold,
        grossProfit
    };
}

async function sendDailySalesSummary(date = getNairobiDate()) {
    const summary = await buildDailySummary(date);
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const runResult = await client.query(
            `INSERT INTO daily_summary_runs (summary_date)
             VALUES ($1)
             ON CONFLICT (summary_date) DO NOTHING
             RETURNING summary_date`,
            [date]
        );

        if (runResult.rowCount === 0) {
            await client.query('COMMIT');
            console.log(`Daily summary for ${date} already exists. Skipping.`);
            return { skipped: true, date };
        }

        const owners = await client.query(
            `SELECT id FROM users
             WHERE role = 'owner' AND is_active = TRUE`
        );

        for (const owner of owners.rows) {
            await client.query(
                `INSERT INTO notifications (
                    recipient_id, notification_type, title, message
                ) VALUES ($1, 'daily_summary', $2, $3)`,
                [owner.id, summary.title, summary.message]
            );
        }

        await client.query('COMMIT');

        try {
            const pushResult = await sendPushToOwners(
                summary.title,
                summary.message,
                { summaryDate: date }
            );
            console.log('Daily summary push result:', pushResult);
        } catch (error) {
            console.error('Daily summary push error:', error.message);
        }

        console.log(`Daily sales summary saved for ${date}.`);

        return {
            skipped: false,
            date,
            ownersNotified: owners.rowCount,
            summary
        };
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
}

function startDailySummaryScheduler() {
    if (scheduledTask) return scheduledTask;

    scheduledTask = cron.schedule(
        '0 20 * * *',
        async () => {
            try {
                await sendDailySalesSummary();
            } catch (error) {
                console.error('Daily sales summary failed:', error.message);
            }
        },
        { timezone: TIMEZONE }
    );

    console.log('Daily sales summary scheduled for 8:00 PM Africa/Nairobi.');
    return scheduledTask;
}

module.exports = {
    buildDailySummary,
    sendDailySalesSummary,
    startDailySummaryScheduler
};
