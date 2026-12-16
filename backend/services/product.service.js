const pool = require('../db');

const PRODUCT_FIELDS = `
    id,
    product_code,
    name,
    description,
    category_id,
    company,
    vehicle_type,
    compatibility,
    buying_price,
    selling_price,
    stock_quantity,
    minimum_stock,
    supplier_id,
    is_active,
    created_at,
    updated_at
`;

async function searchProducts(search = '') {
    const term = search.trim();

    const result = await pool.query(
        `SELECT
            p.id,
            p.product_code,
            p.name,
            p.company,
            p.vehicle_type,
            p.compatibility,
            p.selling_price,
            p.stock_quantity,
            p.minimum_stock,
            c.name AS category_name
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.is_active = TRUE
         AND (
            $1 = ''
            OR p.name ILIKE $2
            OR p.product_code ILIKE $2
            OR p.compatibility ILIKE $2
         )
         ORDER BY p.name ASC
         LIMIT 50`,
        [term, `%${term}%`]
    );

    return result.rows;
}

async function listManageProducts(search = '') {
    const term = search.trim();

    const result = await pool.query(
        `SELECT
            p.id,
            p.product_code,
            p.name,
            p.description,
            p.category_id,
            c.name AS category_name,
            p.company,
            p.vehicle_type,
            p.compatibility,
            p.buying_price,
            p.selling_price,
            p.stock_quantity,
            p.minimum_stock,
            p.supplier_id,
            s.name AS supplier_name,
            p.is_active,
            p.created_at,
            p.updated_at
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         LEFT JOIN suppliers s ON s.id = p.supplier_id
         WHERE (
            $1 = ''
            OR p.name ILIKE $2
            OR p.product_code ILIKE $2
            OR p.compatibility ILIKE $2
         )
         ORDER BY p.created_at DESC
         LIMIT 200`,
        [term, `%${term}%`]
    );

    return result.rows;
}

async function getProductById(id) {
    const result = await pool.query(
        `SELECT
            p.id,
            p.product_code,
            p.name,
            p.description,
            p.category_id,
            c.name AS category_name,
            p.company,
            p.vehicle_type,
            p.compatibility,
            p.buying_price,
            p.selling_price,
            p.stock_quantity,
            p.minimum_stock,
            p.supplier_id,
            s.name AS supplier_name,
            p.is_active,
            p.created_at,
            p.updated_at
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         LEFT JOIN suppliers s ON s.id = p.supplier_id
         WHERE p.id = $1`,
        [id]
    );

    return result.rows[0] || null;
}

async function createProduct(data, userId, matchDecision = null) {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        // Serialize registrations with the same five matching fields.
        await client.query(
            `SELECT pg_advisory_xact_lock(
                hashtext(
                    concat_ws('|',
                        lower(btrim($1)),
                        lower(btrim($2)),
                        $3::text,
                        lower(btrim($4)),
                        lower(btrim($5))
                    )
                )
            )`,
            [
                data.productCode,
                data.name,
                data.categoryId,
                data.company,
                data.vehicleType
            ]
        );

        // Compatibility details are deliberately excluded from matching.
        const matchingResult = await client.query(
            `SELECT ${PRODUCT_FIELDS}
             FROM products
             WHERE is_active = TRUE
             AND lower(btrim(product_code)) = lower(btrim($1))
             AND lower(btrim(name)) = lower(btrim($2))
             AND category_id = $3
             AND company = $4
             AND vehicle_type = $5
             LIMIT 1
             FOR UPDATE`,
            [
                data.productCode,
                data.name,
                data.categoryId,
                data.company,
                data.vehicleType
            ]
        );

        const existing = matchingResult.rows[0];

        if (existing) {
            const oldBuyingPrice = Number(existing.buying_price);
            const newBuyingPrice = Number(data.buyingPrice);
            const priceIsDifferent = oldBuyingPrice !== newBuyingPrice;

            if (priceIsDifferent && !matchDecision) {
                const error = new Error(
                    'A matching product already exists with a different buying price.'
                );

                error.code = 'PRODUCT_MATCH_PRICE_DIFFERENCE';
                error.matchedProduct = {
                    id: existing.id,
                    name: existing.name,
                    product_code: existing.product_code,
                    buying_price: existing.buying_price,
                    new_buying_price: data.buyingPrice,
                    stock_quantity: existing.stock_quantity
                };

                throw error;
            }

            if (matchDecision) {
                if (matchDecision.matchedProductId !== existing.id) {
                    const error = new Error(
                        'The matching product changed. Please try registering the stock again.'
                    );
                    error.code = 'PRODUCT_MATCH_CHANGED';
                    throw error;
                }

                if (typeof matchDecision.updateBuyingPrice !== 'boolean') {
                    const error = new Error('Invalid buying-price decision.');
                    error.code = 'INVALID_MATCH_DECISION';
                    throw error;
                }
            }

            const shouldUpdateBuyingPrice =
                priceIsDifferent &&
                matchDecision &&
                matchDecision.updateBuyingPrice === true;

            const oldStock = Number(existing.stock_quantity);
            const addedStock = Number(data.stockQuantity);
            const newStock = oldStock + addedStock;

            const updateResult = await client.query(
                `UPDATE products
                 SET
                    stock_quantity = $1,
                    buying_price = CASE
                        WHEN $2 = TRUE THEN $3
                        ELSE buying_price
                    END,
                    updated_at = NOW()
                 WHERE id = $4
                 AND is_active = TRUE
                 RETURNING ${PRODUCT_FIELDS}`,
                [
                    newStock,
                    shouldUpdateBuyingPrice,
                    data.buyingPrice,
                    existing.id
                ]
            );

            if (addedStock > 0) {
                await client.query(
                    `INSERT INTO stock_movements (
                        product_id,
                        user_id,
                        movement_type,
                        quantity_change,
                        quantity_before,
                        quantity_after,
                        reference_type,
                        notes
                    )
                    VALUES (
                        $1, $2, 'adjustment', $3, $4, $5,
                        'product_registration', $6
                    )`,
                    [
                        existing.id,
                        userId,
                        addedStock,
                        oldStock,
                        newStock,
                        'Additional stock added during product registration.'
                    ]
                );
            }

            await client.query('COMMIT');
            transactionStarted = false;

            return {
                ...updateResult.rows[0],
                matchedExisting: true
            };
        }

        // No matching active product: register a separate product.
        const result = await client.query(
            `INSERT INTO products (
                product_code,
                name,
                description,
                category_id,
                company,
                vehicle_type,
                compatibility,
                buying_price,
                selling_price,
                stock_quantity,
                minimum_stock,
                supplier_id
            )
            VALUES (
                $1, $2, $3, $4, $5, $6,
                $7, $8, $9, $10, $11, $12
            )
            RETURNING ${PRODUCT_FIELDS}`,
            [
                data.productCode,
                data.name,
                data.description,
                data.categoryId,
                data.company,
                data.vehicleType,
                data.compatibility,
                data.buyingPrice,
                data.sellingPrice,
                data.stockQuantity,
                data.minimumStock,
                data.supplierId
            ]
        );

        const product = result.rows[0];

        if (data.stockQuantity > 0) {
            await client.query(
                `INSERT INTO stock_movements (
                    product_id,
                    user_id,
                    movement_type,
                    quantity_change,
                    quantity_before,
                    quantity_after,
                    reference_type,
                    notes
                )
                VALUES ($1, $2, 'adjustment', $3, 0, $3,
                        'product_registration', $4)`,
                [
                    product.id,
                    userId,
                    data.stockQuantity,
                    'Initial stock recorded during product registration.'
                ]
            );
        }

        await client.query('COMMIT');
        transactionStarted = false;

        return {
            ...product,
            matchedExisting: false
        };
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error(
                    'Product registration rollback failed:',
                    rollbackError.message
                );
            }
        }

        throw error;
    } finally {
        client.release();
    }
}


async function restockProduct(id, quantity, userId) {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        const existingResult = await client.query(
            `SELECT id, stock_quantity
             FROM products
             WHERE id = $1
             AND is_active = TRUE
             FOR UPDATE`,
            [id]
        );

        if (existingResult.rows.length === 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return null;
        }

        const oldStock = Number(existingResult.rows[0].stock_quantity);
        const newStock = oldStock + quantity;

        const updateResult = await client.query(
            `UPDATE products
             SET stock_quantity = $1,
                 updated_at = NOW()
             WHERE id = $2
             AND is_active = TRUE
             RETURNING ${PRODUCT_FIELDS}`,
            [newStock, id]
        );

        await client.query(
            `INSERT INTO stock_movements (
                product_id,
                user_id,
                movement_type,
                quantity_change,
                quantity_before,
                quantity_after,
                reference_type,
                notes
            )
            VALUES ($1, $2, 'adjustment', $3, $4, $5,
                    'low_stock_restock', $6)`,
            [
                id,
                userId,
                quantity,
                oldStock,
                newStock,
                'Stock received and recorded from the low-stock restocking page.'
            ]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        return updateResult.rows[0];
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error(
                    'Restocking rollback failed:',
                    rollbackError.message
                );
            }
        }

        throw error;
    } finally {
        client.release();
    }
}

async function updateProduct(id, data, userId) {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        const existingResult = await client.query(
            `SELECT id, stock_quantity
             FROM products
             WHERE id = $1
             AND is_active = TRUE
             FOR UPDATE`,
            [id]
        );

        if (existingResult.rows.length === 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return null;
        }

        const existing = existingResult.rows[0];
        const oldStock = existing.stock_quantity;
        const stockDifference = data.stockQuantity - oldStock;

        const result = await client.query(
            `UPDATE products
             SET
                product_code = $1,
                name = $2,
                description = $3,
                category_id = $4,
                company = $5,
                vehicle_type = $6,
                compatibility = $7,
                buying_price = $8,
                selling_price = $9,
                stock_quantity = $10,
                minimum_stock = $11,
                supplier_id = $12,
                updated_at = NOW()
             WHERE id = $13
             AND is_active = TRUE
             RETURNING ${PRODUCT_FIELDS}`,
            [
                data.productCode,
                data.name,
                data.description,
                data.categoryId,
                data.company,
                data.vehicleType,
                data.compatibility,
                data.buyingPrice,
                data.sellingPrice,
                data.stockQuantity,
                data.minimumStock,
                data.supplierId,
                id
            ]
        );

        if (stockDifference !== 0) {
            await client.query(
                `INSERT INTO stock_movements (
                    product_id,
                    user_id,
                    movement_type,
                    quantity_change,
                    quantity_before,
                    quantity_after,
                    reference_type,
                    notes
                )
                VALUES ($1, $2, 'adjustment', $3, $4, $5,
                        'product_update', $6)`,
                [
                    id,
                    userId,
                    stockDifference,
                    oldStock,
                    data.stockQuantity,
                    'Stock quantity changed during product editing.'
                ]
            );
        }

        await client.query('COMMIT');
        transactionStarted = false;

        return result.rows[0];
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error(
                    'Product update rollback failed:',
                    rollbackError.message
                );
            }
        }

        throw error;
    } finally {
        client.release();
    }
}

async function deactivateProduct(id) {
    const result = await pool.query(
        `UPDATE products
         SET is_active = FALSE, updated_at = NOW()
         WHERE id = $1
         AND is_active = TRUE
         RETURNING id`,
        [id]
    );

    return result.rows[0] || null;
}

async function deleteProduct(id) {
    const client = await pool.connect();
    let transactionStarted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        const productResult = await client.query(
            `SELECT id, is_active
             FROM products
             WHERE id = $1
             FOR UPDATE`,
            [id]
        );

        if (productResult.rows.length === 0) {
            await client.query('ROLLBACK');
            transactionStarted = false;
            return null;
        }

        if (productResult.rows[0].is_active) {
            const error = new Error(
                'Only inactive products can be permanently deleted.'
            );
            error.code = 'PRODUCT_MUST_BE_INACTIVE';
            throw error;
        }

        const historyResult = await client.query(
            `SELECT
                EXISTS (
                    SELECT 1 FROM sale_items WHERE product_id = $1
                ) AS has_sales,
                EXISTS (
                    SELECT 1 FROM purchase_items WHERE product_id = $1
                ) AS has_purchases,
                EXISTS (
                    SELECT 1 FROM stock_movements WHERE product_id = $1
                ) AS has_stock_history`,
            [id]
        );

        const history = historyResult.rows[0];

        if (
            history.has_sales ||
            history.has_purchases ||
            history.has_stock_history
        ) {
            const error = new Error(
                'This product has sales, purchases or stock history and cannot be permanently deleted.'
            );
            error.code = 'PRODUCT_HAS_HISTORY';
            throw error;
        }

        const deleteResult = await client.query(
            `DELETE FROM products
             WHERE id = $1
             AND is_active = FALSE
             RETURNING id`,
            [id]
        );

        await client.query('COMMIT');
        transactionStarted = false;

        return deleteResult.rows[0] || null;
    } catch (error) {
        if (transactionStarted) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error(
                    'Product deletion rollback failed:',
                    rollbackError.message
                );
            }
        }

        throw error;
    } finally {
        client.release();
    }
}

module.exports = {
    searchProducts,
    listManageProducts,
    getProductById,
    createProduct,
    restockProduct,
    updateProduct,
    deactivateProduct,
    deleteProduct
};
