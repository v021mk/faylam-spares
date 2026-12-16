
-- Product categories
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(150),
    address TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Spare parts inventory
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    product_code VARCHAR(80) UNIQUE NOT NULL,
    barcode VARCHAR(120) UNIQUE,

    name VARCHAR(200) NOT NULL,
    description TEXT,

    category_id UUID REFERENCES categories(id),

    company VARCHAR(50)
        CHECK (company IN ('COMBOTEK', 'OCELOT')),

    vehicle_type VARCHAR(30) NOT NULL
        CHECK (vehicle_type IN ('Motorcycle', 'Tuk-Tuk', 'Both')),

    compatibility TEXT,

    buying_price NUMERIC(12,2) NOT NULL
        CHECK (buying_price >= 0),

    selling_price NUMERIC(12,2) NOT NULL
        CHECK (selling_price >= 0),

    stock_quantity INTEGER NOT NULL DEFAULT 0
        CHECK (stock_quantity >= 0),

    minimum_stock INTEGER NOT NULL DEFAULT 5
        CHECK (minimum_stock >= 0),

    supplier_id UUID REFERENCES suppliers(id),

    image_url TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Inventory search indexes
CREATE INDEX IF NOT EXISTS idx_products_name
ON products(name);

CREATE INDEX IF NOT EXISTS idx_products_category
ON products(category_id);

CREATE INDEX IF NOT EXISTS idx_products_company
ON products(company);

CREATE INDEX IF NOT EXISTS idx_products_vehicle
ON products(vehicle_type);

CREATE INDEX IF NOT EXISTS idx_products_active
ON products(is_active);

-- Default product categories
INSERT INTO categories (name, description)
VALUES
('Engine Parts', 'Engine components and spare parts'),
('Braking System', 'Brake pads, shoes and braking components'),
('Electrical Parts', 'Electrical and ignition components'),
('Suspension', 'Shock absorbers and suspension parts'),
('Chains and Sprockets', 'Drive chains and sprockets'),
('Tyres and Tubes', 'Tyres, inner tubes and related parts'),
('Body Parts', 'Body panels and exterior components'),
('Lubricants', 'Engine oils and lubricants'),
('General Accessories', 'Other motorcycle and Tuk-Tuk accessories')
ON CONFLICT (name) DO NOTHING;
