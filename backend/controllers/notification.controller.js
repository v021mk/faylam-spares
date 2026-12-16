const {
    listNotifications,
    markNotificationAsRead
} = require('../services/notification.service');

async function getAll(req, res) {
    try {
        const limit = Math.min(
            Math.max(Number.parseInt(req.query.limit, 10) || 50, 1),
            100
        );

        const offset = Math.max(
            Number.parseInt(req.query.offset, 10) || 0,
            0
        );

        const result = await listNotifications(
            req.user.id,
            limit,
            offset
        );

        return res.status(200).json({
            status: 'success',
            ...result
        });
    } catch (error) {
        console.error('Notification retrieval error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not retrieve notifications.'
        });
    }
}

async function markRead(req, res) {
    try {
        const { id } = req.params;

        const uuidPattern =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

        if (!uuidPattern.test(id)) {
            return res.status(400).json({
                status: 'error',
                message: 'Invalid notification ID.'
            });
        }

        const notification = await markNotificationAsRead(
            id,
            req.user.id
        );

        if (!notification) {
            return res.status(404).json({
                status: 'error',
                message: 'Notification not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Notification marked as read.',
            notification
        });
    } catch (error) {
        console.error('Notification update error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not update notification.'
        });
    }
}

module.exports = {
    getAll,
    markRead
};
