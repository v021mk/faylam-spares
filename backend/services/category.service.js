const pool = require('../db');

async function listCategories() {
    const result = await pool.query(
        `SELECT id, name, description
         FROM categories
         ORDER BY name ASC`
    );

    return result.rows;
}

module.exports = {
    listCategories
};
