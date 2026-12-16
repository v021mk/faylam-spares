
-- Record every stock increase and decrease
CREATE TABLE IF NOT EXISTS stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    product_id UUID NOT NULL REFERENCES products(id),

    user_id UUID REFERENCES users(id),

    movement_type VARCHAR(30) NOT NULL
        CHECK (movement_type IN (
            'purchase',
            'sale',
            'return',
            'damage',
            'loss',
            'adjustment'
        )),

    quantity_change INTEGER NOT NULL
        CHECK (quantity_change <> 0),

    quantity_before INTEGER NOT NULL
        CHECK (quantity_before >= 0),

    quantity_after INTEGER NOT NULL
        CHECK (quantity_after >= 0),

    reference_type VARCHAR(30),
    reference_id UUID,

    notes TEXT,

    device_id VARCHAR(120),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT stock_movement_quantity_check
        CHECK (quantity_after = quantity_before + quantity_change)
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_product
    ON stock_movements(product_id);

CREATE INDEX IF NOT EXISTS idx_stock_movements_user
    ON stock_movements(user_id);

CREATE INDEX IF NOT EXISTS idx_stock_movements_type
    ON stock_movements(movement_type);

CREATE INDEX IF NOT EXISTS idx_stock_movements_created
    ON stock_movements(created_at);
