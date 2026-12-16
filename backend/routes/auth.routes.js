const express = require('express');
const { login } = require('../controllers/auth.controller');
const { authenticateToken } = require('../middleware/auth.middleware');

const router = express.Router();

// Public login endpoint
router.post('/login', login);

// Protected endpoint to verify the current session
router.get('/me', authenticateToken, (req, res) => {
    res.status(200).json({
        status: 'success',
        user: {
            id: req.user.id,
            fullName: req.user.full_name,
            username: req.user.username,
            phone: req.user.phone,
            role: req.user.role
        }
    });
});

module.exports = router;
