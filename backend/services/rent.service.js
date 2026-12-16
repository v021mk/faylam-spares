const pool = require('../db');

const DEFAULT_RENT_AMOUNT = 16000;
const DEFAULT_RENT_DUE_DAY = 3;

async function getRentSettings() {
    const result = await pool.query(
        `SELECT setting_key, setting_value
         FROM system_settings
         WHERE setting_key IN ('rent_amount', 'rent_due_day')`
    );

    const settings = Object.fromEntries(
        result.rows.map(row => [row.setting_key, row.setting_value])
    );

    return {
        amount: Number(settings.rent_amount || DEFAULT_RENT_AMOUNT),
        dueDay: Number(settings.rent_due_day || DEFAULT_RENT_DUE_DAY)
    };
}

async function updateRentSettings(amount, dueDay) {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        await client.query(
            `INSERT INTO system_settings (setting_key, setting_value)
             VALUES ('rent_amount', $1)
             ON CONFLICT (setting_key)
             DO UPDATE SET
                setting_value = EXCLUDED.setting_value,
                updated_at = NOW()`,
            [String(amount)]
        );

        await client.query(
            `INSERT INTO system_settings (setting_key, setting_value)
             VALUES ('rent_due_day', $1)
             ON CONFLICT (setting_key)
             DO UPDATE SET
                setting_value = EXCLUDED.setting_value,
                updated_at = NOW()`,
            [String(dueDay)]
        );

        await client.query('COMMIT');

        return getRentSettings();
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
}

module.exports = {
    getRentSettings,
    updateRentSettings
};
