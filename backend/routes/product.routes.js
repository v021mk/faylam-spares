const express = require('express');

const {
    search,
    manageList,
    getOne,
    create,
    update,
    restock,
    deactivate,
    remove
} = require('../controllers/product.controller');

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

// Owner-only product management
router.get(
    '/manage',
    authenticateToken,
    allowRoles('owner'),
    manageList
);

router.post(
    '/',
    authenticateToken,
    allowRoles('owner'),
    create
);

router.put(
    '/:id',
    authenticateToken,
    allowRoles('owner'),
    update
);

router.post(
    '/:id/restock',
    authenticateToken,
    allowRoles('owner'),
    restock
);

router.patch(
    '/:id/deactivate',
    authenticateToken,
    allowRoles('owner'),
    deactivate
);

router.delete(
    '/:id',
    authenticateToken,
    allowRoles('owner'),
    remove
);

// Cashier product search and details
router.get('/', authenticateCashier, search);
router.get('/:id', authenticateCashier, getOne);

module.exports = router;
