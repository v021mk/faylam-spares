
const {
    createPurchase,
    getPurchases,
    getPurchaseById
} = require('../services/purchase.service');

// RECORD A PURCHASE
async function create(req, res) {
    try {
        const {
            clientPurchaseId,
            supplierId,
            invoiceNumber,
            notes,
            items
        } = req.body;

        if (
            !clientPurchaseId ||
            !supplierId ||
            !Array.isArray(items)
        ) {
            return res.status(400).json({
                status: 'error',
                message: 'Purchase ID, supplier and purchase items are required.'
            });
        }

        const result = await createPurchase({
            clientPurchaseId,
            supplierId,
            invoiceNumber,
            notes,
            items,
            userId: req.user.id
        });

        return res.status(result.duplicate ? 200 : 201).json({
            status: 'success',
            message: result.duplicate
                ? 'This purchase was already processed.'
                : 'Purchase recorded successfully.',
            duplicate: result.duplicate,
            purchase: result.purchase
        });
    } catch (error) {
        console.error('Purchase creation error:', error.message);

        const clientErrors = [
            'A valid client purchase UUID is required.',
            'A valid supplier is required.',
            'A valid owner account is required.',
            'A purchase must contain between 1 and 100 products.',
            'Invalid invoice number.',
            'Invalid purchase notes.',
            'Invalid monetary amount.',
            'Purchase amount is too large.',
            'Invalid product or quantity in purchase.',
            'Duplicate products are not allowed in a purchase.',
            'One or more products could not be found.',
            'Supplier not found or inactive.',
            'Purchase total is too large.',
            'Could not calculate the new buying price.'
        ];

        if (
            clientErrors.includes(error.message) ||
            error.message.startsWith('Product ') ||
            error.message.startsWith('Stock quantity is too large for ')
        ) {
            return res.status(400).json({
                status: 'error',
                message: error.message
            });
        }

        return res.status(500).json({
            status: 'error',
            message: 'Could not record the purchase.'
        });
    }
}

// GET PURCHASE HISTORY
async function list(req, res) {
    try {
        const {
            limit = 20,
            offset = 0,
            search = ''
        } = req.query;

        const result = await getPurchases({
            limit,
            offset,
            search
        });

        return res.status(200).json({
            status: 'success',
            ...result
        });
    } catch (error) {
        console.error('Purchase history error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not retrieve purchase history.'
        });
    }
}

// GET ONE PURCHASE WITH ITS ITEMS
async function getOne(req, res) {
    try {
        const purchase = await getPurchaseById(req.params.id);

        if (!purchase) {
            return res.status(404).json({
                status: 'error',
                message: 'Purchase not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            purchase
        });
    } catch (error) {
        if (error.message === 'A valid purchase ID is required.') {
            return res.status(400).json({
                status: 'error',
                message: error.message
            });
        }

        console.error('Purchase details error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Could not retrieve purchase details.'
        });
    }
}

module.exports = {
    create,
    list,
    getOne
};
