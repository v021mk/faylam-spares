const express = require('express');

const {
    getKey,
    subscribe,
    unsubscribe
} = require('../controllers/push.controller');

const {
    authenticateToken
} = require('../middleware/auth.middleware');

const {
    allowRoles
} = require('../middleware/role.middleware');

const router = express.Router();

router.get('/public-key', getKey);

router.use(authenticateToken, allowRoles('owner'));

router.post('/subscribe', subscribe);
router.delete('/unsubscribe', unsubscribe);

module.exports = router;
