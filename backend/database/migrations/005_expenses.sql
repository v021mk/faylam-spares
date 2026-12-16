
-- Business expenses
CREATE TABLE IF NOT EXISTS expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    expense_number VARCHAR(80) UNIQUE NOT NULL,

    category VARCHAR(100) NOT NULL,

    description TEXT NOT NULL,

    amount NUMERIC(12,2) NOT NULL
        CHECK (amount > 0),

    payment_method VARCHAR(20) NOT NULL DEFAULT 'Cash'
        CHECK (payment_method IN ('Cash', 'M-Pesa', 'Bank')),

    recorded_by UUID NOT NULL REFERENCES users(id),

    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,

    receipt_reference VARCHAR(150),

    notes TEXT,

    device_id VARCHAR(120),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expenses_category
    ON expenses(category);

CREATE INDEX IF NOT EXISTS idx_expenses_date
    ON expenses(expense_date);

CREATE INDEX IF NOT EXISTS idx_expenses_recorded_by
    ON expenses(recorded_by);
