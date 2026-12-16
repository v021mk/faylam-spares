
const { verifyCashierToken } = require('../services/token.service');

function authenticateCashier(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                status: 'error',
                message: 'Cashier authentication required.'
            });
        }

        const token = authHeader.split(' ')[1];
        const decoded = verifyCashierToken(token);

        req.cashier = {
            role: decoded.role
        };

        next();
    } catch (error) {
        return res.status(401).json({
            status: 'error',
            message: 'Invalid or expired cashier session.'
        });
    }
}

module.exports = {
    authenticateCashier
};
