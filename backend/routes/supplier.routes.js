
const express = require('express');

const {
    getAll,
    getOne,
    create,
    update,
    deactivate
} = require('../controllers/supplier.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    allowRoles
} = require('../middleware/role.middleware');

const router = express.Router();

// All supplier management routes are owner-only.
router.use(authenticateToken, allowRoles('owner'));

router.get('/', getAll);
router.get('/:id', getOne);
router.post('/', create);
router.put('/:id', update);
router.patch('/:id/deactivate', deactivate);

module.exports = router;
