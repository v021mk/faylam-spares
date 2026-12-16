
const {
    listSuppliers,
    getSupplierById,
    createSupplier,
    updateSupplier,
    deactivateSupplier
} = require('../services/supplier.service');

const { z } = require('zod');

const supplierSchema = z.object({
    name: z.string().trim().min(2).max(150),
    phone: z.string().trim().max(20).optional().or(z.literal('')),
    email: z.string().trim().email().max(150).optional().or(z.literal('')),
    address: z.string().trim().max(1000).optional().or(z.literal(''))
}).strict();

async function getAll(req, res) {
    try {
        const search = typeof req.query.search === 'string'
            ? req.query.search.trim().slice(0, 100)
            : '';

        const suppliers = await listSuppliers(search);

        return res.status(200).json({
            status: 'success',
            count: suppliers.length,
            suppliers
        });
    } catch (error) {
        console.error('Supplier retrieval error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Unable to retrieve suppliers.'
        });
    }
}

async function getOne(req, res) {
    try {
        const supplier = await getSupplierById(req.params.id);

        if (!supplier) {
            return res.status(404).json({
                status: 'error',
                message: 'Supplier not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            supplier
        });
    } catch (error) {
        console.error('Supplier retrieval error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Unable to retrieve supplier.'
        });
    }
}

async function create(req, res) {
    const validation = supplierSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid supplier details.',
            errors: validation.error.issues.map(issue => ({
                field: issue.path.join('.'),
                message: issue.message
            }))
        });
    }

    try {
        const supplier = await createSupplier(validation.data);

        return res.status(201).json({
            status: 'success',
            message: 'Supplier registered successfully.',
            supplier
        });
    } catch (error) {
        console.error('Supplier creation error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Unable to register supplier.'
        });
    }
}

async function update(req, res) {
    const validation = supplierSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid supplier details.',
            errors: validation.error.issues.map(issue => ({
                field: issue.path.join('.'),
                message: issue.message
            }))
        });
    }

    try {
        const supplier = await updateSupplier(
            req.params.id,
            validation.data
        );

        if (!supplier) {
            return res.status(404).json({
                status: 'error',
                message: 'Active supplier not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Supplier updated successfully.',
            supplier
        });
    } catch (error) {
        console.error('Supplier update error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Unable to update supplier.'
        });
    }
}

async function deactivate(req, res) {
    try {
        const supplier = await deactivateSupplier(req.params.id);

        if (!supplier) {
            return res.status(404).json({
                status: 'error',
                message: 'Active supplier not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Supplier deactivated successfully.',
            supplier
        });
    } catch (error) {
        console.error('Supplier deactivation error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Unable to deactivate supplier.'
        });
    }
}

module.exports = {
    getAll,
    getOne,
    create,
    update,
    deactivate
};
