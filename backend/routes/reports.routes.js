const express = require('express');
const { getAll } = require('../controllers/reports.controller');
const { authenticateToken } = require('../middleware/auth.middleware');
const { allowRoles } = require('../middleware/role.middleware');

const router = express.Router();

router.use(authenticateToken, allowRoles('owner'));
router.get('/', getAll);

module.exports = router;
