const {
    searchProducts,
    listManageProducts,
    getProductById,
    createProduct,
    restockProduct,
    updateProduct,
    deactivateProduct,
    deleteProduct
} = require('../services/product.service');

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateProduct(body) {
    const errors = [];

    const productCode =
        typeof body.productCode === 'string'
            ? body.productCode.trim()
            : '';

    const name =
        typeof body.name === 'string'
            ? body.name.trim()
            : '';

    const description =
        typeof body.description === 'string'
            ? body.description.trim()
            : '';

    const compatibility =
        typeof body.compatibility === 'string'
            ? body.compatibility.trim()
            : '';

    if (!productCode || productCode.length > 80) {
        errors.push('Product code/model is required and must not exceed 80 characters.');
    }

    if (!name || name.length > 200) {
        errors.push('Product name is required and must not exceed 200 characters.');
    }

    if (!UUID_REGEX.test(body.categoryId || '')) {
        errors.push('A valid product category is required.');
    }

    if (!['COMBOTEK', 'OCELOT'].includes(body.company)) {
        errors.push('Company must be COMBOTEK or OCELOT.');
    }

    if (!['Motorcycle', 'Tuk-Tuk', 'Both'].includes(body.vehicleType)) {
        errors.push('Vehicle type must be Motorcycle, Tuk-Tuk or Both.');
    }

    if (
        body.supplierId !== null &&
        body.supplierId !== undefined &&
        body.supplierId !== '' &&
        !UUID_REGEX.test(body.supplierId)
    ) {
        errors.push('Supplier ID is invalid.');
    }

    const buyingPrice = Number(body.buyingPrice);
    const sellingPrice = Number(body.sellingPrice);
    const stockQuantity = Number(body.stockQuantity);
    const minimumStock = Number(body.minimumStock);

    if (!Number.isFinite(buyingPrice) || buyingPrice < 0) {
        errors.push('Buying price must be zero or greater.');
    }

    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
        errors.push('Selling price must be zero or greater.');
    }

    if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
        errors.push('Stock quantity must be a non-negative whole number.');
    }

    if (!Number.isInteger(minimumStock) || minimumStock < 0) {
        errors.push('Minimum stock must be a non-negative whole number.');
    }

    if (description.length > 5000) {
        errors.push('Description is too long.');
    }

    if (compatibility.length > 1000) {
        errors.push('Compatibility information is too long.');
    }

    if (errors.length > 0) {
        return { errors };
    }

    return {
        data: {
            productCode,
            name,
            description: description || null,
            categoryId: body.categoryId,
            company: body.company,
            vehicleType: body.vehicleType,
            compatibility: compatibility || null,
            buyingPrice,
            sellingPrice,
            stockQuantity,
            minimumStock,
            supplierId: body.supplierId || null
        }
    };
}

function validateMatchDecision(body) {
    if (body.matchDecision === undefined) {
        return { data: null };
    }

    const decision = body.matchDecision;

    if (
        !decision ||
        typeof decision !== 'object' ||
        Array.isArray(decision) ||
        !UUID_REGEX.test(decision.matchedProductId || '') ||
        typeof decision.updateBuyingPrice !== 'boolean'
    ) {
        return {
            errors: ['The buying-price confirmation is invalid. Please try again.']
        };
    }

    return {
        data: {
            matchedProductId: decision.matchedProductId,
            updateBuyingPrice: decision.updateBuyingPrice
        }
    };
}

function handleDatabaseError(error, res, action) {
    console.error(`${action} error:`, error.message);

    if (error.code === '23503') {
        return res.status(400).json({
            status: 'error',
            message: 'The selected category or supplier does not exist.'
        });
    }

    if (error.code === '23514') {
        return res.status(400).json({
            status: 'error',
            message: 'One or more product values are invalid.'
        });
    }

    return res.status(500).json({
        status: 'error',
        message: `${action} failed.`
    });
}

async function search(req, res) {
    try {
        const searchTerm =
            typeof req.query.search === 'string'
                ? req.query.search.trim()
                : '';

        if (searchTerm.length > 100) {
            return res.status(400).json({
                status: 'error',
                message: 'Search term is too long.'
            });
        }

        const products = await searchProducts(searchTerm);

        return res.status(200).json({
            status: 'success',
            count: products.length,
            products
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Product search');
    }
}

async function manageList(req, res) {
    try {
        const searchTerm =
            typeof req.query.search === 'string'
                ? req.query.search.trim()
                : '';

        if (searchTerm.length > 100) {
            return res.status(400).json({
                status: 'error',
                message: 'Search term is too long.'
            });
        }

        const products = await listManageProducts(searchTerm);

        return res.status(200).json({
            status: 'success',
            count: products.length,
            products
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Product list');
    }
}

async function getOne(req, res) {
    try {
        if (!UUID_REGEX.test(req.params.id)) {
            return res.status(400).json({
                status: 'error',
                message: 'Invalid product ID.'
            });
        }

        const product = await getProductById(req.params.id);

        if (!product || !product.is_active) {
            return res.status(404).json({
                status: 'error',
                message: 'Product not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            product
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Product retrieval');
    }
}

async function create(req, res) {
    const validation = validateProduct(req.body);

    if (validation.errors) {
        return res.status(400).json({
            status: 'error',
            message: 'Please correct the product details.',
            errors: validation.errors
        });
    }

    const decisionValidation = validateMatchDecision(req.body);

    if (decisionValidation.errors) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid buying-price confirmation.',
            errors: decisionValidation.errors
        });
    }

    try {
        const product = await createProduct(
            validation.data,
            req.user.id,
            decisionValidation.data
        );

        if (product.matchedExisting) {
            return res.status(200).json({
                status: 'success',
                message: 'Stock added to the existing product successfully.',
                product
            });
        }

        return res.status(201).json({
            status: 'success',
            message: 'Product registered successfully.',
            product
        });
    } catch (error) {
        if (error.code === 'PRODUCT_MATCH_PRICE_DIFFERENCE') {
            return res.status(409).json({
                status: 'error',
                code: error.code,
                message: 'A matching product already exists, but its buying price is different.',
                product: error.matchedProduct
            });
        }

        if (error.code === 'PRODUCT_MATCH_CHANGED') {
            return res.status(409).json({
                status: 'error',
                code: error.code,
                message: error.message
            });
        }

        if (error.code === 'INVALID_MATCH_DECISION') {
            return res.status(400).json({
                status: 'error',
                code: error.code,
                message: error.message
            });
        }

        return handleDatabaseError(error, res, 'Product registration');
    }
}

async function update(req, res) {
    if (!UUID_REGEX.test(req.params.id)) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid product ID.'
        });
    }

    const validation = validateProduct(req.body);

    if (validation.errors) {
        return res.status(400).json({
            status: 'error',
            message: 'Please correct the product details.',
            errors: validation.errors
        });
    }

    try {
        const product = await updateProduct(
            req.params.id,
            validation.data,
            req.user.id
        );

        if (!product) {
            return res.status(404).json({
                status: 'error',
                message: 'Product not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Product updated successfully.',
            product
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Product update');
    }
}

async function restock(req, res) {
    if (!UUID_REGEX.test(req.params.id)) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid product ID.'
        });
    }

    const quantity = Number(req.body.quantity);

    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        return res.status(400).json({
            status: 'error',
            message: 'Restock quantity must be a positive whole number.'
        });
    }

    try {
        const product = await restockProduct(
            req.params.id,
            quantity,
            req.user.id
        );

        if (!product) {
            return res.status(404).json({
                status: 'error',
                message: 'Active product not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Product stock restocked successfully.',
            product
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Product restocking');
    }
}

async function deactivate(req, res) {
    if (!UUID_REGEX.test(req.params.id)) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid product ID.'
        });
    }

    try {
        const product = await deactivateProduct(req.params.id);

        if (!product) {
            return res.status(404).json({
                status: 'error',
                message: 'Active product not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Product deactivated successfully.'
        });
    } catch (error) {
        return handleDatabaseError(error, res, 'Product deactivation');
    }
}

async function remove(req, res) {
    if (!UUID_REGEX.test(req.params.id)) {
        return res.status(400).json({
            status: 'error',
            message: 'Invalid product ID.'
        });
    }

    try {
        const product = await deleteProduct(req.params.id);

        if (!product) {
            return res.status(404).json({
                status: 'error',
                message: 'Product not found.'
            });
        }

        return res.status(200).json({
            status: 'success',
            message: 'Product permanently deleted.'
        });
    } catch (error) {
        if (
            error.code === 'PRODUCT_HAS_HISTORY' ||
            error.code === 'PRODUCT_MUST_BE_INACTIVE'
        ) {
            return res.status(409).json({
                status: 'error',
                code: error.code,
                message: error.message
            });
        }

        return handleDatabaseError(error, res, 'Product deletion');
    }
}

module.exports = {
    search,
    manageList,
    getOne,
    create,
    update,
    restock,
    deactivate,
    remove
};
