
const pool = require('../db');

async function listSuppliers(search = '') {
    const result = await pool.query(
        `SELECT id, name, phone, email, address, is_active, created_at
         FROM suppliers
         WHERE is_active = TRUE
           AND (
               $1 = ''
               OR name ILIKE '%' || $1 || '%'
               OR phone ILIKE '%' || $1 || '%'
               OR email ILIKE '%' || $1 || '%'
           )
         ORDER BY name ASC`,
        [search.trim()]
    );

    return result.rows;
}

async function getSupplierById(id) {
    const result = await pool.query(
        `SELECT id, name, phone, email, address, is_active, created_at
         FROM suppliers
         WHERE id = $1`,
        [id]
    );

    return result.rows[0] || null;
}

async function createSupplier(data) {
    const result = await pool.query(
        `INSERT INTO suppliers (name, phone, email, address)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, phone, email, address, is_active, created_at`,
        [
            data.name,
            data.phone || null,
            data.email || null,
            data.address || null
        ]
    );

    return result.rows[0];
}

async function updateSupplier(id, data) {
    const result = await pool.query(
        `UPDATE suppliers
         SET name = $1,
             phone = $2,
             email = $3,
             address = $4
         WHERE id = $5
           AND is_active = TRUE
         RETURNING id, name, phone, email, address, is_active, created_at`,
        [
            data.name,
            data.phone || null,
            data.email || null,
            data.address || null,
            id
        ]
    );

    return result.rows[0] || null;
}

async function deactivateSupplier(id) {
    const result = await pool.query(
        `UPDATE suppliers
         SET is_active = FALSE
         WHERE id = $1
           AND is_active = TRUE
         RETURNING id, name, is_active`,
        [id]
    );

    return result.rows[0] || null;
}

module.exports = {
    listSuppliers,
    getSupplierById,
    createSupplier,
    updateSupplier,
    deactivateSupplier
};
