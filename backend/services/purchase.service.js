
const pool = require('../db');
const crypto = require('crypto');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function toCents(value) {
    const amount = String(value);

    if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
        throw new Error('Invalid monetary amount.');
    }

    const [whole, decimal = ''] = amount.split('.');
    const cents = Number(whole) * 100 + Number(decimal.padEnd(2, '0'));

    if (!Number.isSafeInteger(cents)) {
        throw new Error('Purchase amount is too large.');
    }

    return cents;
}

function fromCents(cents) {
    return (cents / 100).toFixed(2);
}

function createPurchaseNumber() {
    return `FSP-PUR-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function getExistingPurchase(client, clientPurchaseId) {
    const result = await client.query(
        `SELECT
            p.id,
            p.purchase_number,
            p.supplier_id,
            s.name AS supplier_name,
            p.invoice_number,
            p.total_amount,
            p.notes,
            p.purchased_at
         FROM purchases p
         JOIN suppliers s ON s.id = p.supplier_id
         WHERE p.client_purchase_id = $1`,
        [clientPurchaseId]
    );

    if (result.rows.length === 0) {
        return null;
    }

    const purchase = result.rows[0];

    const itemsResult = await client.query(
        `SELECT
            product_id,
            product_name,
            product_code,
            quantity,
            unit_cost,
            line_total
         FROM purchase_items
         WHERE purchase_id = $1
         ORDER BY created_at, id`,
        [purchase.id]
    );

    return {
        ...purchase,
        items: itemsResult.rows.map(item => ({
            productId: item.product_id,
            productName: item.product_name,
            productCode: item.product_code,
            quantity: item.quantity,
            unitCost: item.unit_cost,
            lineTotal: item.line_total
        }))
    };
}

// RECORD A NEW PURCHASE AND UPDATE STOCK
async function createPurchase({
    clientPurchaseId,
    supplierId,
    invoiceNumber = null,
    notes = null,
    items,
    userId
}) {
    if (
        typeof clientPurchaseId !== 'string' ||
        !UUID_REGEX.test(clientPurchaseId)
    ) {
        throw new Error('A valid client purchase UUID is required.');
    }

    if (
        typeof supplierId !== 'string' ||
        !UUID_REGEX.test(supplierId)
    ) {
        throw new Error('A valid supplier is required.');
    }

    if (
        typeof userId !== 'string' ||
        !UUID_REGEX.test(userId)
    ) {
        throw new Error('A valid owner account is required.');
    }

    if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
        throw new Error('A purchase must contain between 1 and 100 products.');
    }

    if (
        invoiceNumber !== null &&
        (typeof invoiceNumber !== 'string' || invoiceNumber.length > 100)
    ) {
        throw new Error('Invalid invoice number.');
    }

    if (
        notes !== null &&
        (typeof notes !== 'string' || notes.length > 2000)
    ) {
        throw new Error('Invalid purchase notes.');
    }

    const quantities = new Map();

    for (const item of items) {
        if (
            !item ||
            typeof item.productId !== 'string' ||
            !UUID_REGEX.test(item.productId) ||
            !Number.isSafeInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 100000
        ) {
            throw new Error('Invalid product or quantity in purchase.');
        }

        if (quantities.has(item.productId)) {
            throw new Error('Duplicate products are not allowed in a purchase.');
        }

        const unitCostCents = toCents(item.unitCost);

        quantities.set(item.productId, {
            quantity: item.quantity,
            unitCostCents
        });
    }

    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        // Prevent two requests with the same purchase UUID from processing twice.
        await client.query(
            `SELECT pg_advisory_xact_lock(
                hashtextextended($1, 0)
            )`,
            [clientPurchaseId]
        );

        const existingPurchase = await getExistingPurchase(
            client,
            clientPurchaseId
        );

        if (existingPurchase) {
            await client.query('COMMIT');
            transactionStarted = false;

            return {
                duplicate: true,
                purchase: existingPurchase
            };
        }

        // Confirm that the selected supplier is active.
        const supplierResult = await client.query(
            `SELECT id, name
             FROM suppliers
             WHERE id = $1
               AND is_active = TRUE
             FOR SHARE`,
            [supplierId]
        );

        if (supplierResult.rows.length === 0) {
            throw new Error('Supplier not found or inactive.');
        }

        const supplier = supplierResult.rows[0];
        const productIds = [...quantities.keys()].sort();

        // Lock products to prevent simultaneous stock changes.
        const productsResult = await client.query(
            `SELECT
                id,
                product_code,
                name,
                buying_price,
                stock_quantity,
                is_active
             FROM products
             WHERE id = ANY($1::uuid[])
             ORDER BY id
             FOR UPDATE`,
            [productIds]
        );

        if (productsResult.rows.length !== productIds.length) {
            throw new Error('One or more products could not be found.');
        }

        const products = new Map(
            productsResult.rows.map(product => [product.id, product])
        );

        let totalCents = 0;
        const purchaseItems = [];

        for (const [productId, details] of quantities) {
            const product = products.get(productId);

            if (!product.is_active) {
                throw new Error(`Product ${product.name} is inactive.`);
            }

            const oldStock = product.stock_quantity;
            const newStock = oldStock + details.quantity;

            if (!Number.isSafeInteger(newStock) || newStock > 2147483647) {
                throw new Error(`Stock quantity is too large for ${product.name}.`);
            }

            const lineTotalCents = details.unitCostCents * details.quantity;

            if (!Number.isSafeInteger(lineTotalCents)) {
                throw new Error('Purchase amount is too large.');
            }

            totalCents += lineTotalCents;

            if (!Number.isSafeInteger(totalCents)) {
                throw new Error('Purchase total is too large.');
            }

            const oldBuyingPriceCents = toCents(product.buying_price);

            // Calculate weighted-average buying price.
            const weightedCost =
                oldStock === 0
                    ? details.unitCostCents
                    : Math.round(
                        (
                            oldStock * oldBuyingPriceCents +
                            details.quantity * details.unitCostCents
                        ) / newStock
                    );

            if (!Number.isSafeInteger(weightedCost)) {
                throw new Error('Could not calculate the new buying price.');
            }

            purchaseItems.push({
                product,
                quantity: details.quantity,
                unitCostCents: details.unitCostCents,
                lineTotalCents,
                oldStock,
                newStock,
                newBuyingPriceCents: weightedCost
            });
        }

        const purchaseResult = await client.query(
            `INSERT INTO purchases (
                client_purchase_id,
                purchase_number,
                supplier_id,
                user_id,
                invoice_number,
                total_amount,
                notes
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING
                id,
                purchase_number,
                supplier_id,
                invoice_number,
                total_amount,
                notes,
                purchased_at`,
            [
                clientPurchaseId,
                createPurchaseNumber(),
                supplierId,
                userId,
                invoiceNumber ? invoiceNumber.trim() : null,
                fromCents(totalCents),
                notes ? notes.trim() : null
            ]
        );

        const purchase = purchaseResult.rows[0];

        for (const item of purchaseItems) {
            const { product } = item;

            await client.query(
                `INSERT INTO purchase_items (
                    purchase_id,
                    product_id,
                    product_name,
                    product_code,
                    quantity,
                    unit_cost,
                    line_total
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [
                    purchase.id,
                    product.id,
                    product.name,
                    product.product_code,
                    item.quantity,
                    fromCents(item.unitCostCents),
                    fromCents(item.lineTotalCents)
                ]
            );

            const stockResult = await client.query(
                `UPDATE products
                 SET stock_quantity = $1,
                     buying_price = $2,
                     updated_at = NOW()
                 WHERE id = $3
                   AND stock_quantity = $4`,
                [
                    item.newStock,
                    fromCents(item.newBuyingPriceCents),
                    product.id,
                    item.oldStock
                ]
            );

            if (stockResult.rowCount !== 1) {
                throw new Error(`Could not update stock for ${product.name}.`);
            }

            await client.query(
                `INSERT INTO stock_movements (
                    product_id,
                    user_id,
                    movement_type,
                    quantity_change,
                    quantity_before,
                    quantity_after,
                    reference_type,
                    reference_id,
                    notes
                )
                VALUES ($1, $2, 'purchase', $3, $4, $5, 'purchase', $6, $7)`,
                [
                    product.id,
                    userId,
                    item.quantity,
                    item.oldStock,
                    item.newStock,
                    purchase.id,
                    `Purchase ${purchase.purchase_number}`
                ]
            );
        }

        await client.query(
            `INSERT INTO audit_logs (
                user_id,
                action,
                entity_type,
                entity_id,
                description,
                new_values
            )
            VALUES ($1, 'create', 'purchase', $2, $3, $4::jsonb)`,
            [
                userId,
                purchase.id,
                `Created purchase ${purchase.purchase_number} from ${supplier.name}.`,
                JSON.stringify({
                    purchaseNumber: purchase.purchase_number,
                    supplierId,
                    supplierName: supplier.name,
                    totalAmount: fromCents(totalCents),
                    itemCount: purchaseItems.length
                })
            ]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        return {
            duplicate: false,
            purchase: {
                ...purchase,
                supplier_name: supplier.name,
                items: purchaseItems.map(item => ({
                    productId: item.product.id,
                    productName: item.product.name,
                    productCode: item.product.product_code,
                    quantity: item.quantity,
                    unitCost: fromCents(item.unitCostCents),
                    lineTotal: fromCents(item.lineTotalCents),
                    stockBefore: item.oldStock,
                    stockAfter: item.newStock,
                    newBuyingPrice: fromCents(item.newBuyingPriceCents)
                }))
            }
        };
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Purchase rollback error:', rollbackError.message);
            }
        }

        throw error;
    } finally {
        client.release();
    }
}

// GET PURCHASE HISTORY WITH SEARCH AND PAGINATION
async function getPurchases({
    limit = 20,
    offset = 0,
    search = ''
} = {}) {
    const safeLimit = Math.min(
        Math.max(Number.parseInt(limit, 10) || 20, 1),
        100
    );

    const safeOffset = Math.max(
        Number.parseInt(offset, 10) || 0,
        0
    );

    const searchTerm = String(search).trim().slice(0, 100);
    const searchPattern = `%${searchTerm}%`;

    const result = await pool.query(
        `SELECT
            p.id,
            p.purchase_number,
            p.supplier_id,
            s.name AS supplier_name,
            p.user_id,
            u.full_name AS recorded_by,
            p.invoice_number,
            p.total_amount,
            p.notes,
            p.purchased_at,
            COUNT(pi.id)::int AS item_count
         FROM purchases p
         LEFT JOIN suppliers s ON s.id = p.supplier_id
         LEFT JOIN users u ON u.id = p.user_id
         LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
         WHERE (
            $1 = ''
            OR p.purchase_number ILIKE $2
            OR COALESCE(p.invoice_number, '') ILIKE $2
            OR COALESCE(s.name, '') ILIKE $2
         )
         GROUP BY
            p.id,
            s.name,
            u.full_name
         ORDER BY p.purchased_at DESC, p.id DESC
         LIMIT $3 OFFSET $4`,
        [searchTerm, searchPattern, safeLimit, safeOffset]
    );

    const countResult = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM purchases p
         LEFT JOIN suppliers s ON s.id = p.supplier_id
         WHERE (
            $1 = ''
            OR p.purchase_number ILIKE $2
            OR COALESCE(p.invoice_number, '') ILIKE $2
            OR COALESCE(s.name, '') ILIKE $2
         )`,
        [searchTerm, searchPattern]
    );

    const total = countResult.rows[0].total;

    return {
        purchases: result.rows,
        pagination: {
            total,
            limit: safeLimit,
            offset: safeOffset,
            hasMore: safeOffset + result.rows.length < total
        }
    };
}

// GET ONE PURCHASE WITH ITS SUPPLIER, OWNER AND ITEMS
async function getPurchaseById(id) {
    if (typeof id !== 'string' || !UUID_REGEX.test(id)) {
        throw new Error('A valid purchase ID is required.');
    }

    const purchaseResult = await pool.query(
        `SELECT
            p.id,
            p.purchase_number,
            p.supplier_id,
            s.name AS supplier_name,
            s.phone AS supplier_phone,
            s.email AS supplier_email,
            s.address AS supplier_address,
            p.user_id,
            u.full_name AS recorded_by,
            p.invoice_number,
            p.total_amount,
            p.notes,
            p.purchased_at
         FROM purchases p
         LEFT JOIN suppliers s ON s.id = p.supplier_id
         LEFT JOIN users u ON u.id = p.user_id
         WHERE p.id = $1`,
        [id]
    );

    if (purchaseResult.rows.length === 0) {
        return null;
    }

    const itemsResult = await pool.query(
        `SELECT
            product_id,
            product_name,
            product_code,
            quantity,
            unit_cost,
            line_total
         FROM purchase_items
         WHERE purchase_id = $1
         ORDER BY created_at, id`,
        [id]
    );

    return {
        ...purchaseResult.rows[0],
        items: itemsResult.rows.map(item => ({
            productId: item.product_id,
            productName: item.product_name,
            productCode: item.product_code,
            quantity: item.quantity,
            unitCost: item.unit_cost,
            lineTotal: item.line_total
        }))
    };
}

module.exports = {
    createPurchase,
    getPurchases,
    getPurchaseById
};
