BEGIN;

ALTER TABLE suppliers
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_suppliers_active_name
ON suppliers(is_active, name);

COMMIT;
