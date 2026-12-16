const express = require('express');

const {
    getAll,
    markRead
} = require('../controllers/notification.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    allowRoles
} = require('../middleware/role.middleware');

const router = express.Router();

router.use(authenticateToken, allowRoles('owner'));

router.get('/', getAll);

router.patch('/:id/read', markRead);

module.exports = router;
