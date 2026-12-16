const { listSales } = require('../services/sales-query.service');

async function getAll(req, res) {
    try {
        const limitValue = req.query.limit === undefined
            ? 50
            : Number(req.query.limit);

        const offsetValue = req.query.offset === undefined
            ? 0
            : Number(req.query.offset);

        if (
            !Number.isInteger(limitValue) ||
            limitValue < 1 ||
            limitValue > 100 ||
            !Number.isInteger(offsetValue) ||
            offsetValue < 0 ||
            offsetValue > 100000
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Invalid sales history pagination.'
            });
        }

        const result = await listSales(limitValue, offsetValue);

        return res.status(200).json({
            status: 'success',
            ...result
        });
    } catch (error) {
        console.error('Sales history error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not retrieve sales history.'
        });
    }
}

module.exports = { getAll };
