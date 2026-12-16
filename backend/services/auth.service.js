const pool = require('../db');
const bcrypt = require('bcryptjs');
const { generateToken } = require('./token.service');

async function loginOwner(password) {
    const result = await pool.query(
        `SELECT id, full_name, username, phone, password_hash, role, is_active
         FROM users
         WHERE role = 'owner'
         AND is_active = TRUE
         ORDER BY created_at ASC
         LIMIT 1`
    );

    if (result.rows.length === 0) {
        return {
            success: false,
            message: 'Owner account not found or disabled.'
        };
    }

    const user = result.rows[0];

    const passwordMatches = await bcrypt.compare(
        password,
        user.password_hash
    );

    if (!passwordMatches) {
        return {
            success: false,
            message: 'Invalid owner password.'
        };
    }

    const token = generateToken(user);

    return {
        success: true,
        token,
        user: {
            id: user.id,
            fullName: user.full_name,
            username: user.username,
            phone: user.phone,
            role: user.role
        }
    };
}

module.exports = {
    loginOwner
};
