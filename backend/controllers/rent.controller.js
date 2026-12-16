const {
    getRentSettings,
    updateRentSettings
} = require('../services/rent.service');

async function getSettings(req, res) {
    try {
        const settings = await getRentSettings();

        return res.status(200).json({
            status: 'success',
            settings
        });
    } catch (error) {
        console.error('Rent settings retrieval error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not retrieve rent settings.'
        });
    }
}

async function updateSettings(req, res) {
    try {
        const amount = Number(req.body.amount);
        const dueDay = Number(req.body.dueDay);

        if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
            return res.status(400).json({
                status: 'error',
                message: 'Enter a valid rent amount greater than zero.'
            });
        }

        if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) {
            return res.status(400).json({
                status: 'error',
                message: 'Rent due day must be a whole number from 1 to 31.'
            });
        }

        const settings = await updateRentSettings(amount, dueDay);

        return res.status(200).json({
            status: 'success',
            message: 'Rent settings updated successfully.',
            settings
        });
    } catch (error) {
        console.error('Rent settings update error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not update rent settings.'
        });
    }
}

module.exports = {
    getSettings,
    updateSettings
};
