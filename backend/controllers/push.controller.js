const {
    getPublicKey,
    saveSubscription,
    removeSubscription
} = require('../services/push.service');

function getKey(req, res) {
    const publicKey = getPublicKey();

    if (!publicKey) {
        return res.status(503).json({
            status: 'error',
            message: 'Push notifications are not configured.'
        });
    }

    return res.json({
        status: 'success',
        publicKey
    });
}

async function subscribe(req, res) {
    try {
        const subscription = req.body;

        if (
            !subscription ||
            typeof subscription.endpoint !== 'string' ||
            !subscription.endpoint.startsWith('https://') ||
            !subscription.keys ||
            typeof subscription.keys.p256dh !== 'string' ||
            typeof subscription.keys.auth !== 'string' ||
            !subscription.keys.p256dh ||
            !subscription.keys.auth
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'A valid browser push subscription is required.'
            });
        }

        if (
            subscription.endpoint.length > 4096 ||
            subscription.keys.p256dh.length > 512 ||
            subscription.keys.auth.length > 512
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Push subscription data is too large.'
            });
        }

        await saveSubscription(req.user.id, subscription);

        return res.status(201).json({
            status: 'success',
            message: 'This device has been registered for owner notifications.'
        });
    } catch (error) {
        console.error('Push subscription error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not register this device.'
        });
    }
}

async function unsubscribe(req, res) {
    try {
        const { endpoint } = req.body || {};

        if (
            typeof endpoint !== 'string' ||
            !endpoint.startsWith('https://') ||
            endpoint.length > 4096
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'A valid subscription endpoint is required.'
            });
        }

        await removeSubscription(req.user.id, endpoint);

        return res.json({
            status: 'success',
            message: 'This device has been unregistered.'
        });
    } catch (error) {
        console.error('Push unsubscription error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not unregister this device.'
        });
    }
}

module.exports = {
    getKey,
    subscribe,
    unsubscribe
};
