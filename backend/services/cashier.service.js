
const pool = require('../db');
const bcrypt = require('bcryptjs');

// Set or change the shared cashier password
async function setCashierPassword(password) {
    const passwordHash = await bcrypt.hash(password, 12);

    await pool.query(
        `INSERT INTO system_settings (setting_key, setting_value)
         VALUES ('cashier_password_hash', $1)
         ON CONFLICT (setting_key)
         DO UPDATE SET
            setting_value = EXCLUDED.setting_value,
            updated_at = NOW()`,
        [passwordHash]
    );

    return true;
}

// Verify the shared cashier password
async function verifyCashierPassword(password) {
    const result = await pool.query(
        `SELECT setting_value
         FROM system_settings
         WHERE setting_key = 'cashier_password_hash'`
    );

    if (result.rows.length === 0) {
        return false;
    }

    return bcrypt.compare(password, result.rows[0].setting_value);
}

module.exports = {
    setCashierPassword,
    verifyCashierPassword
};
