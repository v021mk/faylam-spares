const express = require('express');

const {
    create,
    list,
    getOne
} = require('../controllers/purchase.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    allowRoles
} = require('../middleware/role.middleware');

const router = express.Router();

// All purchase operations require an authenticated owner.
router.use(authenticateToken);
router.use(allowRoles('owner'));

// Purchase history.
router.get('/', list);

// Individual purchase details.
router.get('/:id', getOne);

// Record a new purchase.
router.post('/', create);

module.exports = router;
