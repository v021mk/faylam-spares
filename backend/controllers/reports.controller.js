const { getReports } = require('../services/reports.service');

function isValidDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

async function getAll(req, res) {
    try {
        const { startDate, endDate } = req.query;

        if (!isValidDate(startDate) || !isValidDate(endDate)) {
            return res.status(400).json({
                status: 'error',
                message: 'Provide valid startDate and endDate in YYYY-MM-DD format.'
            });
        }

        if (startDate > endDate) {
            return res.status(400).json({
                status: 'error',
                message: 'startDate cannot be later than endDate.'
            });
        }

        const reports = await getReports(startDate, endDate);

        return res.status(200).json({
            status: 'success',
            reports
        });
    } catch (error) {
        console.error('Reports retrieval error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not retrieve reports.'
        });
    }
}

module.exports = {
    getAll
};
