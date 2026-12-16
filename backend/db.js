
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

require('dotenv').config();

const certificatePath = path.join(
    __dirname,
    'certs',
    'supabase-prod-ca-2021.crt'
);

const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    ssl: process.env.DB_SSL === 'true'
        ? {
            ca: fs.readFileSync(certificatePath, 'utf8'),
            rejectUnauthorized: true
        }
        : false,

    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
});

pool.on('error', (error) => {
    console.error(
        'Unexpected PostgreSQL connection error:',
        error.message
    );
});

module.exports = pool;
