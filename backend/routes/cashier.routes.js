
const express = require('express');
const rateLimit = require('express-rate-limit');

const {
    updatePassword,
    login
} = require('../controllers/cashier.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    allowRoles
} = require('../middleware/role.middleware');

const router = express.Router();

const cashierLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        status: 'error',
        message: 'Too many login attempts. Try again in 15 minutes.'
    }
});

// Owner changes the shared cashier password
router.put(
    '/password',
    authenticateToken,
    allowRoles('owner'),
    updatePassword
);

// Cashier login
router.post('/login', cashierLoginLimiter, login);

module.exports = router;
