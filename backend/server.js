require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const pool = require('./db');

const authRoutes = require('./routes/auth.routes');
const cashierRoutes = require('./routes/cashier.routes');
const productRoutes = require('./routes/product.routes');
const salesRoutes = require('./routes/sales.routes');
const categoryRoutes = require('./routes/category.routes');
const supplierRoutes = require('./routes/supplier.routes');
const purchaseRoutes = require('./routes/purchase.routes');
const notificationRoutes = require('./routes/notification.routes');
const reportsRoutes = require('./routes/reports.routes');
const pushRoutes = require('./routes/push.routes');
const rentRoutes = require('./routes/rent.routes');
const { startDailySummaryScheduler } = require('./services/daily-summary.service');
const { startRentReminderScheduler } = require('./services/rent-reminder.service');

const app = express();

app.use(helmet());

app.use(cors({
    origin: [
        'http://localhost:5173',
        'https://faylam.netlify.app'
    ]
}));

app.use(express.json({ limit: '1mb' }));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/cashiers', cashierRoutes);
app.use('/api/products', productRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/push', pushRoutes);
app.use('/api/rent', rentRoutes);

// Health check
app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');

        res.status(200).json({
            status: 'success',
            message: 'FAYLAM SPARES API is running',
            database: 'connected',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({
            status: 'error',
            message: 'Database connection unavailable'
        });
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`FAYLAM SPARES API running on port ${PORT}`);
    startDailySummaryScheduler();
    startRentReminderScheduler();
});
