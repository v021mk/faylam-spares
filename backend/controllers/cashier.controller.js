
const {
    setCashierPassword,
    verifyCashierPassword
} = require('../services/cashier.service');

const {
    generateCashierToken
} = require('../services/token.service');

// Owner sets or changes the shared cashier password
async function updatePassword(req, res) {
    try {
        const { password } = req.body;

        if (
            typeof password !== 'string' ||
            password.length < 12 ||
            password.length > 128
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Cashier password must be between 12 and 128 characters.'
            });
        }

        await setCashierPassword(password);

        return res.status(200).json({
            status: 'success',
            message: 'Shared cashier password updated successfully.'
        });
    } catch (error) {
        console.error('Cashier password update error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not update cashier password.'
        });
    }
}

// Cashier logs in using the shared password
async function login(req, res) {
    try {
        const { password } = req.body;

        if (typeof password !== 'string' || !password) {
            return res.status(400).json({
                status: 'error',
                message: 'Cashier password is required.'
            });
        }

        const valid = await verifyCashierPassword(password);

        if (!valid) {
            return res.status(401).json({
                status: 'error',
                message: 'Incorrect cashier password.'
            });
        }

        const token = generateCashierToken();

        return res.status(200).json({
            status: 'success',
            message: 'Cashier access granted.',
            token,
            role: 'cashier'
        });
    } catch (error) {
        console.error('Cashier login error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Cashier authentication unavailable.'
        });
    }
}

module.exports = {
    updatePassword,
    login
};
