-- Missing tables required by FAYLAM SPARES.
-- Recovered system_settings structure from the previous database backup.

BEGIN;

-- System settings: rent configuration and shared cashier password.
CREATE TABLE IF NOT EXISTS system_settings (
    setting_key VARCHAR(100) PRIMARY KEY,
    setting_value TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Purchase transactions.
CREATE TABLE IF NOT EXISTS purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    client_purchase_id UUID NOT NULL UNIQUE,

    purchase_number VARCHAR(100) NOT NULL UNIQUE,

    supplier_id UUID NOT NULL REFERENCES suppliers(id),

    user_id UUID NOT NULL REFERENCES users(id),

    invoice_number VARCHAR(100),

    total_amount NUMERIC(12,2) NOT NULL
        CHECK (total_amount >= 0),

    notes TEXT,

    purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_purchases_supplier
    ON purchases(supplier_id);

CREATE INDEX IF NOT EXISTS idx_purchases_user
    ON purchases(user_id);

CREATE INDEX IF NOT EXISTS idx_purchases_purchased_at
    ON purchases(purchased_at);

-- Individual product lines belonging to each purchase.
CREATE TABLE IF NOT EXISTS purchase_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    purchase_id UUID NOT NULL REFERENCES purchases(id),

    product_id UUID NOT NULL REFERENCES products(id),

    product_name VARCHAR(200) NOT NULL,

    product_code VARCHAR(80) NOT NULL,

    quantity INTEGER NOT NULL
        CHECK (quantity > 0),

    unit_cost NUMERIC(12,2) NOT NULL
        CHECK (unit_cost >= 0),

    line_total NUMERIC(12,2) NOT NULL
        CHECK (line_total >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT purchase_items_purchase_product_unique
        UNIQUE (purchase_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase
    ON purchase_items(purchase_id);

CREATE INDEX IF NOT EXISTS idx_purchase_items_product
    ON purchase_items(product_id);

COMMIT;
