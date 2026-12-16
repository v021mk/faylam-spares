const {
    listCategories
} = require('../services/category.service');

async function getAll(req, res) {
    try {
        const categories = await listCategories();

        return res.status(200).json({
            status: 'success',
            count: categories.length,
            categories
        });
    } catch (error) {
        console.error('Category retrieval error:', error.message);

        return res.status(500).json({
            status: 'error',
            message: 'Unable to retrieve product categories.'
        });
    }
}

module.exports = {
    getAll
};
