const { loginOwner } = require('../services/auth.service');

async function login(req, res) {
    try {
        const { password } = req.body;

        if (
            typeof password !== 'string' ||
            !password.trim() ||
            password.length > 128
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Owner password is required.'
            });
        }

        const result = await loginOwner(password);

        if (!result.success) {
            return res.status(401).json({
                status: 'error',
                message: result.message
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Login successful.',
            token: result.token,
            user: result.user
        });
    } catch (error) {
        console.error('Owner login controller error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Login service temporarily unavailable.'
        });
    }
}

module.exports = {
    login
};
