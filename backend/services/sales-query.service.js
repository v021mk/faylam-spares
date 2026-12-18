const pool = require('../db');

async function listSales(limit = 50, offset = 0) {
    const result = await pool.query(
        `WITH page AS (
            SELECT
                s.id,
                s.transaction_number,
                s.subtotal,
                s.total_amount,
                s.payment_method,
                s.mpesa_transaction_code,
                s.payment_status,
                s.amount_paid,
                s.change_amount,
                s.status,
                s.cashier_label,
                s.sold_at,
                COUNT(*) OVER() AS total_count
            FROM sales s
            ORDER BY s.sold_at DESC, s.id DESC
            LIMIT $1 OFFSET $2
        )
        SELECT
            page.*,
            si.id AS item_id,
            si.product_id,
            si.product_name,
            si.product_code,
            si.quantity,
            si.unit_price,
            si.buying_price,
            si.line_total
        FROM page
        LEFT JOIN sale_items si ON si.sale_id = page.id
        ORDER BY page.sold_at DESC, page.id DESC, si.created_at ASC`,
        [limit, offset]
    );

    const salesMap = new Map();

    for (const row of result.rows) {
        if (!salesMap.has(row.id)) {
            salesMap.set(row.id, {
                id: row.id,
                transactionNumber: row.transaction_number,
                subtotal: row.subtotal,
                totalAmount: row.total_amount,
                paymentMethod: row.payment_method,
                mpesaTransactionCode: row.mpesa_transaction_code,
                paymentStatus: row.payment_status,
                amountPaid: row.amount_paid,
                changeAmount: row.change_amount,
                status: row.status,
                cashierLabel: row.cashier_label,
                soldAt: row.sold_at,
                items: []
            });
        }

        if (row.item_id) {
            salesMap.get(row.id).items.push({
                id: row.item_id,
                productId: row.product_id,
                productName: row.product_name,
                productCode: row.product_code,
                quantity: row.quantity,
                unitPrice: row.unit_price,
                buyingPrice: row.buying_price,
                lineTotal: row.line_total
            });
        }
    }

    const sales = [...salesMap.values()];
    const total = result.rows.length > 0
        ? Number(result.rows[0].total_count)
        : 0;

    return {
        sales,
        total,
        limit,
        offset
    };
}

module.exports = { listSales };
