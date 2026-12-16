const express = require('express');

const { create } = require('../controllers/sales.controller');
const { getAll } = require('../controllers/sales-query.controller');

const {
    authenticateCashier
} = require('../middleware/cashier.middleware');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    allowRoles
} = require('../middleware/role.middleware');

const router = express.Router();

// Owner retrieves sales history for management and reports.
router.get(
    '/',
    authenticateToken,
    allowRoles('owner'),
    getAll
);

// Cashier retrieves sales history for the cashier History screen.
router.get(
    '/cashier',
    authenticateCashier,
    getAll
);

// Cashier completes a sale.
router.post(
    '/',
    authenticateCashier,
    create
);

module.exports = router;
