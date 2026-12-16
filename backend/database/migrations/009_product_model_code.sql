-- Product code represents the vehicle/model reference.
-- Different spare parts may share the same model code.

ALTER TABLE products
DROP CONSTRAINT IF EXISTS products_product_code_key;

CREATE INDEX IF NOT EXISTS idx_products_product_code
ON products(product_code);
