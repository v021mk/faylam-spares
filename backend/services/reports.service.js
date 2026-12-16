const pool = require('../db');

async function getReports(startDate, endDate) {
    const dateParams = [startDate, endDate];

    const salesSummaryQuery = `
        WITH sales_totals AS (
            SELECT
                COUNT(*)::integer AS transactions,
                COALESCE(SUM(total_amount), 0)::numeric(14,2) AS revenue,
                COALESCE(AVG(total_amount), 0)::numeric(14,2) AS average_sale
            FROM sales
            WHERE status = 'completed'
              AND sold_at >= ($1::date::timestamp AT TIME ZONE 'Africa/Nairobi')
              AND sold_at < (($2::date + 1)::timestamp AT TIME ZONE 'Africa/Nairobi')
        ),
        item_totals AS (
            SELECT
                COALESCE(SUM(si.quantity), 0)::integer AS units_sold,
                COALESCE(SUM(si.quantity * si.buying_price), 0)::numeric(14,2) AS cost_of_goods_sold,
                COALESCE(
                    SUM(si.line_total - (si.quantity * si.buying_price)),
                    0
                )::numeric(14,2) AS gross_profit
            FROM sale_items si
            JOIN sales s ON s.id = si.sale_id
            WHERE s.status = 'completed'
              AND s.sold_at >= ($1::date::timestamp AT TIME ZONE 'Africa/Nairobi')
              AND s.sold_at < (($2::date + 1)::timestamp AT TIME ZONE 'Africa/Nairobi')
        )
        SELECT *
        FROM sales_totals
        CROSS JOIN item_totals
    `;

    const dailySalesQuery = `
        WITH sales_daily AS (
            SELECT
                (sold_at AT TIME ZONE 'Africa/Nairobi')::date AS sale_date,
                COUNT(*)::integer AS transactions,
                COALESCE(SUM(total_amount), 0)::numeric(14,2) AS revenue
            FROM sales
            WHERE status = 'completed'
              AND sold_at >= ($1::date::timestamp AT TIME ZONE 'Africa/Nairobi')
              AND sold_at < (($2::date + 1)::timestamp AT TIME ZONE 'Africa/Nairobi')
            GROUP BY sale_date
        ),
        items_daily AS (
            SELECT
                (s.sold_at AT TIME ZONE 'Africa/Nairobi')::date AS sale_date,
                COALESCE(
                    SUM(si.line_total - (si.quantity * si.buying_price)),
                    0
                )::numeric(14,2) AS gross_profit
            FROM sales s
            JOIN sale_items si ON si.sale_id = s.id
            WHERE s.status = 'completed'
              AND s.sold_at >= ($1::date::timestamp AT TIME ZONE 'Africa/Nairobi')
              AND s.sold_at < (($2::date + 1)::timestamp AT TIME ZONE 'Africa/Nairobi')
            GROUP BY sale_date
        )
        SELECT
            sd.sale_date,
            sd.transactions,
            sd.revenue,
            COALESCE(id.gross_profit, 0)::numeric(14,2) AS gross_profit
        FROM sales_daily sd
        LEFT JOIN items_daily id ON id.sale_date = sd.sale_date
        ORDER BY sd.sale_date
    `;

    const companySalesQuery = `
        SELECT
            COALESCE(si.company, p.company, 'UNKNOWN') AS company,
            CASE
                WHEN si.company IS NOT NULL THEN 'recorded'
                WHEN p.company IS NOT NULL THEN 'estimated_from_current_product'
                ELSE 'unknown'
            END AS company_source,
            COUNT(DISTINCT s.id)::integer AS transactions,
            COALESCE(SUM(si.quantity), 0)::integer AS units_sold,
            COALESCE(SUM(si.line_total), 0)::numeric(14,2) AS revenue,
            COALESCE(
                SUM(si.quantity * si.buying_price),
                0
            )::numeric(14,2) AS cost_of_goods_sold,
            COALESCE(
                SUM(si.line_total - (si.quantity * si.buying_price)),
                0
            )::numeric(14,2) AS gross_profit
        FROM sales s
        JOIN sale_items si ON si.sale_id = s.id
        LEFT JOIN products p ON p.id = si.product_id
        WHERE s.status = 'completed'
          AND s.sold_at >= ($1::date::timestamp AT TIME ZONE 'Africa/Nairobi')
          AND s.sold_at < (($2::date + 1)::timestamp AT TIME ZONE 'Africa/Nairobi')
        GROUP BY
            COALESCE(si.company, p.company, 'UNKNOWN'),
            CASE
                WHEN si.company IS NOT NULL THEN 'recorded'
                WHEN p.company IS NOT NULL THEN 'estimated_from_current_product'
                ELSE 'unknown'
            END
        ORDER BY company, company_source
    `;

    const purchaseSummaryQuery = `
        SELECT
            COUNT(*)::integer AS purchases,
            COALESCE(SUM(total_amount), 0)::numeric(14,2) AS total_purchased
        FROM purchases
        WHERE purchased_at >= ($1::date::timestamp AT TIME ZONE 'Africa/Nairobi')
          AND purchased_at < (($2::date + 1)::timestamp AT TIME ZONE 'Africa/Nairobi')
    `;

    const supplierPurchasesQuery = `
        SELECT
            p.supplier_id,
            COALESCE(sp.name, 'Unknown supplier') AS supplier_name,
            COUNT(*)::integer AS purchases,
            COALESCE(SUM(p.total_amount), 0)::numeric(14,2) AS total_purchased
        FROM purchases p
        LEFT JOIN suppliers sp ON sp.id = p.supplier_id
        WHERE p.purchased_at >= ($1::date::timestamp AT TIME ZONE 'Africa/Nairobi')
          AND p.purchased_at < (($2::date + 1)::timestamp AT TIME ZONE 'Africa/Nairobi')
        GROUP BY p.supplier_id, sp.name
        ORDER BY total_purchased DESC
    `;

    const stockSummaryQuery = `
        SELECT
            COUNT(*)::integer AS active_products,
            COALESCE(SUM(stock_quantity), 0)::integer AS units_in_stock,
            COALESCE(
                SUM(stock_quantity * buying_price),
                0
            )::numeric(14,2) AS stock_value,
            COUNT(*) FILTER (
                WHERE stock_quantity <= minimum_stock
            )::integer AS low_stock_products,
            COUNT(*) FILTER (
                WHERE stock_quantity = 0
            )::integer AS out_of_stock_products
        FROM products
        WHERE is_active = TRUE
    `;

    const stockByCompanyQuery = `
        SELECT
            COALESCE(company, 'UNKNOWN') AS company,
            COUNT(*)::integer AS products,
            COALESCE(SUM(stock_quantity), 0)::integer AS units_in_stock,
            COALESCE(
                SUM(stock_quantity * buying_price),
                0
            )::numeric(14,2) AS stock_value
        FROM products
        WHERE is_active = TRUE
        GROUP BY company
        ORDER BY company
    `;

    const [
        salesSummary,
        dailySales,
        companySales,
        purchaseSummary,
        supplierPurchases,
        stockSummary,
        stockByCompany
    ] = await Promise.all([
        pool.query(salesSummaryQuery, dateParams),
        pool.query(dailySalesQuery, dateParams),
        pool.query(companySalesQuery, dateParams),
        pool.query(purchaseSummaryQuery, dateParams),
        pool.query(supplierPurchasesQuery, dateParams),
        pool.query(stockSummaryQuery),
        pool.query(stockByCompanyQuery)
    ]);

    return {
        period: {
            startDate,
            endDate,
            timezone: 'Africa/Nairobi'
        },
        sales: {
            summary: salesSummary.rows[0],
            daily: dailySales.rows,
            byCompany: companySales.rows
        },
        purchases: {
            summary: purchaseSummary.rows[0],
            bySupplier: supplierPurchases.rows
        },
        stock: {
            summary: stockSummary.rows[0],
            byCompany: stockByCompany.rows
        }
    };
}

module.exports = {
    getReports
};
