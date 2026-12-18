const pool = require('../db');
const crypto = require('crypto');
const { sendPushToOwners } = require('./push.service');

function toCents(value) {
    const amount = String(value);

    if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
        throw new Error('Invalid monetary amount.');
    }

    const [whole, decimal = ''] = amount.split('.');
    return Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
}

function fromCents(cents) {
    return (cents / 100).toFixed(2);
}

function createTransactionNumber() {
    return `FSP-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function getExistingSale(client, clientTransactionId) {
    const result = await client.query(
        `SELECT
            id,
            transaction_number,
            subtotal,
            total_amount,
            amount_paid,
            change_amount,
            payment_method,
            mpesa_transaction_code,
            payment_status,
            sold_at
         FROM sales
         WHERE client_transaction_id = $1`,
        [clientTransactionId]
    );

    if (result.rows.length === 0) {
        return null;
    }

    const sale = result.rows[0];

    const itemsResult = await client.query(
        `SELECT
            product_id,
            product_name,
            product_code,
            quantity,
            unit_price,
            buying_price,
            line_total
         FROM sale_items
         WHERE sale_id = $1
         ORDER BY created_at, id`,
        [sale.id]
    );

    return {
        ...sale,
        items: itemsResult.rows.map(item => ({
            productId: item.product_id,
            productName: item.product_name,
            productCode: item.product_code,
            quantity: item.quantity,
            unitPrice: item.unit_price,
            buyingPrice: item.buying_price,
            lineTotal: item.line_total
        }))
    };
}

async function createSale({
    clientTransactionId,
    items,
    amountPaid,
    paymentMethod = 'Cash',
    mpesaTransactionCode = null,
    deviceId = null
}) {
    if (
        typeof clientTransactionId !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientTransactionId)
    ) {
        throw new Error('A valid client transaction UUID is required.');
    }

    if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
        throw new Error('A sale must contain between 1 and 100 products.');
    }

    if (!['Cash', 'M-Pesa'].includes(paymentMethod)) {
        throw new Error('Invalid payment method.');
    }

    let normalizedMpesaCode = null;
    let paidCents = null;

    if (paymentMethod === 'M-Pesa') {
        normalizedMpesaCode = String(mpesaTransactionCode || '')
            .trim()
            .toUpperCase();

        if (!/^[A-Z0-9]{10}$/.test(normalizedMpesaCode)) {
            throw new Error('M-Pesa transaction code must contain exactly 10 letters and numbers.');
        }
    } else {
        if (
            typeof amountPaid !== 'string' &&
            typeof amountPaid !== 'number'
        ) {
            throw new Error('A valid payment amount is required.');
        }

        paidCents = toCents(amountPaid);

        if (!Number.isSafeInteger(paidCents) || paidCents < 0) {
            throw new Error('Invalid payment amount.');
        }
    }

    const quantities = new Map();

    for (const item of items) {
        if (
            !item ||
            typeof item.productId !== 'string' ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.productId) ||
            !Number.isSafeInteger(item.quantity) ||
            item.quantity < 1 ||
            item.quantity > 100000
        ) {
            throw new Error('Invalid product or quantity in sale.');
        }

        if (quantities.has(item.productId)) {
            throw new Error('Duplicate products are not allowed in the sale.');
        }

        quantities.set(item.productId, item.quantity);
    }

    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        // Serialize requests that use the same client transaction UUID.
        await client.query(
            `SELECT pg_advisory_xact_lock(
                hashtextextended($1, 0)
            )`,
            [clientTransactionId]
        );

        // Check again after acquiring the lock.
        const existingSale = await getExistingSale(
            client,
            clientTransactionId
        );

        if (existingSale) {
            await client.query('COMMIT');
            transactionStarted = false;

            return {
                duplicate: true,
                sale: existingSale
            };
        }

        const productIds = [...quantities.keys()].sort();

        // Lock products to prevent simultaneous sales from overselling stock.
        const productsResult = await client.query(
            `SELECT
                id,
                product_code,
                name,
                company,
                buying_price,
                selling_price,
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

        let subtotalCents = 0;
        const saleItems = [];

        for (const [productId, quantity] of quantities) {
            const product = products.get(productId);

            if (!product.is_active) {
                throw new Error(`Product ${product.name} is inactive.`);
            }

            if (product.stock_quantity < quantity) {
                throw new Error(
                    `Insufficient stock for ${product.name}. Available: ${product.stock_quantity}.`
                );
            }

            const unitPriceCents = toCents(product.selling_price);
            const buyingPriceCents = toCents(product.buying_price);
            const lineTotalCents = unitPriceCents * quantity;

            if (!Number.isSafeInteger(lineTotalCents)) {
                throw new Error('Sale amount is too large.');
            }

            subtotalCents += lineTotalCents;

            if (!Number.isSafeInteger(subtotalCents)) {
                throw new Error('Sale total is too large.');
            }

            saleItems.push({
                product,
                quantity,
                unitPriceCents,
                buyingPriceCents,
                lineTotalCents
            });
        }

        if (paymentMethod === 'M-Pesa') {
            paidCents = subtotalCents;
        }

        if (paidCents < subtotalCents) {
            throw new Error('Payment is less than the total sale amount.');
        }

        const changeCents = paymentMethod === 'Cash'
            ? paidCents - subtotalCents
            : 0;

        const saleResult = await client.query(
            `INSERT INTO sales (
                transaction_number,
                client_transaction_id,
                cashier_id,
                cashier_label,
                subtotal,
                total_amount,
                payment_method,
                mpesa_transaction_code,
                payment_status,
                amount_paid,
                change_amount,
                status,
                device_id
            )
            VALUES ($1, $2, NULL, 'Shared Cashier', $3, $4, $5, $6, $7, $8, $9, 'completed', $10)
            RETURNING
                id,
                transaction_number,
                subtotal,
                total_amount,
                payment_method,
                mpesa_transaction_code,
                payment_status,
                amount_paid,
                change_amount,
                sold_at`,
            [
                createTransactionNumber(),
                clientTransactionId,
                fromCents(subtotalCents),
                fromCents(subtotalCents),
                paymentMethod,
                normalizedMpesaCode,
                paymentMethod === 'M-Pesa' ? 'recorded' : 'not_applicable',
                fromCents(paidCents),
                fromCents(changeCents),
                deviceId
            ]
        );

        const sale = saleResult.rows[0];

        for (const item of saleItems) {
            const { product, quantity } = item;
            const quantityBefore = product.stock_quantity;
            const quantityAfter = quantityBefore - quantity;

            await client.query(
                `INSERT INTO sale_items (
                    sale_id,
                    product_id,
                    product_name,
                    product_code,
                    company,
                    quantity,
                    unit_price,
                    buying_price,
                    line_total
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                [
                    sale.id,
                    product.id,
                    product.name,
                    product.product_code,
                    product.company,
                    quantity,
                    fromCents(item.unitPriceCents),
                    fromCents(item.buyingPriceCents),
                    fromCents(item.lineTotalCents)
                ]
            );

            const stockResult = await client.query(
                `UPDATE products
                 SET stock_quantity = $1,
                     updated_at = NOW()
                 WHERE id = $2
                   AND stock_quantity = $3`,
                [quantityAfter, product.id, quantityBefore]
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
                    notes,
                    device_id
                )
                VALUES ($1, NULL, 'sale', $2, $3, $4, 'sale', $5, $6, $7)`,
                [
                    product.id,
                    -quantity,
                    quantityBefore,
                    quantityAfter,
                    sale.id,
                    `Sale ${sale.transaction_number}`,
                    deviceId
                ]
            );
        }

        // Notify every active owner about this completed sale.
        const notificationTitle = 'New sale completed';
        const notificationMessage =
            `Sale ${sale.transaction_number} was completed for KSh ${Number(sale.total_amount).toFixed(2)} at ${new Date(sale.sold_at).toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}.`;

        await client.query(
            `INSERT INTO notifications (
                recipient_id,
                notification_type,
                title,
                message,
                reference_type,
                reference_id,
                device_id
            )
            SELECT
                id,
                'sale',
                $1,
                $2,
                'sale',
                $3,
                $4
            FROM users
            WHERE role = 'owner'
              AND is_active = TRUE`,
            [
                notificationTitle,
                notificationMessage,
                sale.id,
                deviceId
            ]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        // Send browser push notifications only after the sale is committed.
        try {
            await sendPushToOwners(
                notificationTitle,
                notificationMessage,
                { saleId: sale.id }
            );
        } catch (pushError) {
            console.error(
                'Sale push notification error:',
                pushError.message
            );
        }

        return {
            duplicate: false,
            sale: {
                ...sale,
                items: saleItems.map(item => ({
                    productId: item.product.id,
                    productName: item.product.name,
                    productCode: item.product.product_code,
                    quantity: item.quantity,
                    unitPrice: fromCents(item.unitPriceCents),
                    buyingPrice: fromCents(item.buyingPriceCents),
                    lineTotal: fromCents(item.lineTotalCents)
                }))
            }
        };
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Sale rollback error:', rollbackError.message);
            }
        }

        throw error;
    } finally {
        client.release();
    }
}

module.exports = {
    createSale
};
