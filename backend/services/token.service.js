
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 64) {
    throw new Error('JWT_SECRET is missing or too short.');
}

// Generate an owner or registered-user token
function generateToken(user) {
    return jwt.sign(
        {
            userId: user.id,
            role: user.role,
            tokenType: 'user'
        },
        JWT_SECRET,
        {
            expiresIn: '8h',
            issuer: 'faylam-spares',
            audience: 'faylam-spares-users'
        }
    );
}

// Verify an owner or registered-user token
function verifyToken(token) {
    return jwt.verify(token, JWT_SECRET, {
        issuer: 'faylam-spares',
        audience: 'faylam-spares-users'
    });
}

// Generate a temporary shared cashier session
function generateCashierToken() {
    return jwt.sign(
        {
            role: 'cashier',
            tokenType: 'cashier'
        },
        JWT_SECRET,
        {
            expiresIn: '8h',
            issuer: 'faylam-spares',
            audience: 'faylam-spares-cashier'
        }
    );
}

// Verify a cashier session
function verifyCashierToken(token) {
    const decoded = jwt.verify(token, JWT_SECRET, {
        issuer: 'faylam-spares',
        audience: 'faylam-spares-cashier'
    });

    if (decoded.role !== 'cashier' || decoded.tokenType !== 'cashier') {
        throw new Error('Invalid cashier session.');
    }

    return decoded;
}

module.exports = {
    generateToken,
    verifyToken,
    generateCashierToken,
    verifyCashierToken
};
