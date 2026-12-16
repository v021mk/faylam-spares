
require('dotenv').config();

const pool = require('./db');

async function testDatabase() {
    try {
        const result = await pool.query(
            'SELECT current_database(), current_user, NOW()'
        );

        console.log('DATABASE CONNECTION SUCCESSFUL');
        console.log(result.rows[0]);
    } catch (error) {
        console.error('DATABASE CONNECTION FAILED');
        console.error(error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

testDatabase();
