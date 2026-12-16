const pool = require('../db');
const {
    verifyToken,
    verifyCashierToken
} = require('../services/token.service');

async function authenticateToken(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                status: 'error',
                message: 'Authentication required.'
            });
        }

        const token = authHeader.slice(7).trim();

        if (!token) {
            return res.status(401).json({
                status: 'error',
                message: 'Invalid authentication token.'
            });
        }

        let decoded;

        try {
            decoded = verifyCashierToken(token);

            req.user = {
                id: null,
                full_name: 'Shared Cashier',
                username: null,
                phone: null,
                role: 'cashier',
                is_active: true
            };

            return next();
        } catch (cashierError) {
            // Not a valid cashier token; try ordinary user authentication.
        }

        decoded = verifyToken(token);

        const result = await pool.query(
            `SELECT id, full_name, username, phone, role, is_active
             FROM users
             WHERE id = $1`,
            [decoded.userId]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                status: 'error',
                message: 'User account not found.'
            });
        }

        const user = result.rows[0];

        if (!user.is_active) {
            return res.status(403).json({
                status: 'error',
                message: 'Your account has been disabled.'
            });
        }

        if (user.role !== decoded.role) {
            return res.status(401).json({
                status: 'error',
                message: 'Authentication session is no longer valid.'
            });
        }

        req.user = user;
        return next();

    } catch (error) {
        if (
            error.name === 'TokenExpiredError' ||
            error.name === 'JsonWebTokenError' ||
            error.name === 'NotBeforeError'
        ) {
            return res.status(401).json({
                status: 'error',
                message: 'Invalid or expired authentication token.'
            });
        }

        console.error('Authentication error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Authentication service unavailable.'
        });
    }
}

module.exports = {
    authenticateToken
};
