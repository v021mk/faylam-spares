const express = require('express');

const {
    getAll
} = require('../controllers/category.controller');

const {
    authenticateCashier
} = require('../middleware/cashier.middleware');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const router = express.Router();

// Owner access
router.get(
    '/',
    authenticateToken,
    getAll
);

// Cashier access
router.get(
    '/cashier',
    authenticateCashier,
    getAll
);

module.exports = router;
