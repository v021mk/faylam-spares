const express = require('express');

const {
    getSettings,
    updateSettings
} = require('../controllers/rent.controller');

const { authenticateToken } = require('../middleware/auth.middleware');
const { allowRoles } = require('../middleware/role.middleware');

const router = express.Router();

router.use(authenticateToken, allowRoles('owner'));

router.get('/', getSettings);
router.put('/', updateSettings);

module.exports = router;
