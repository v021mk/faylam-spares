
const { createSale } = require('../services/sales.service');

async function create(req, res) {
    try {
        const {
            clientTransactionId,
            items,
            amountPaid,
            paymentMethod = 'Cash',
            mpesaTransactionCode,
            deviceId
        } = req.body;

        if (
            !clientTransactionId ||
            !Array.isArray(items) ||
            !['Cash', 'M-Pesa'].includes(paymentMethod) ||
            (paymentMethod === 'Cash' && amountPaid === undefined) ||
            (paymentMethod === 'M-Pesa' &&
                (typeof mpesaTransactionCode !== 'string' ||
                 !/^[A-Za-z0-9]{10}$/.test(mpesaTransactionCode.trim())))
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Transaction ID, sale items and payment amount are required.'
            });
        }

        if (
            deviceId !== undefined &&
            deviceId !== null &&
            (
                typeof deviceId !== 'string' ||
                deviceId.length > 120
            )
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Invalid device ID.'
            });
        }

        const result = await createSale({
            clientTransactionId,
            items,
            amountPaid,
            paymentMethod,
            mpesaTransactionCode,
            deviceId: deviceId || null
        });

        return res.status(result.duplicate ? 200 : 201).json({
            status: 'success',
            message: result.duplicate
                ? 'This transaction was already processed.'
                : 'Sale completed successfully.',
            duplicate: result.duplicate,
            sale: result.sale
        });
    } catch (error) {
        console.error('Sale creation error:', error.message);

        const clientErrors = [
            'A valid client transaction UUID is required.',
            'A sale must contain between 1 and 100 products.',
            'A valid payment amount is required.',
            'Invalid payment method.',
            'A valid M-Pesa transaction code is required.',
            'Invalid monetary amount.',
            'Invalid payment amount.',
            'Invalid product or quantity in sale.',
            'Duplicate products are not allowed in the sale.',
            'One or more products could not be found.',
            'Payment is less than the total sale amount.',
            'Sale amount is too large.',
            'Sale total is too large.'
        ];

        if (
            clientErrors.includes(error.message) ||
            error.message.startsWith('Insufficient stock for ') ||
            error.message.startsWith('Product ')
        ) {
            return res.status(400).json({
                status: 'error',
                message: error.message
            });
        }

        return res.status(500).json({
            status: 'error',
            message: 'Could not complete the sale.'
        });
    }
}

module.exports = {
    create
};
