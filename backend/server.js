const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const { getSupabase, checkDatabaseConnection } = require('./config/db');

// Load environment variables (supports root and backend dirs for local dev)
dotenv.config();
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Ensure Supabase configuration is present before handling DB-backed API routes
const requireDB = (req, res, next) => {
  try {
    getSupabase();
    return next();
  } catch (error) {
    return res.status(503).json({
      success: false,
      error: error.message
    });
  }
};

// API health check endpoint
app.get('/api', async (req, res) => {
  try {
    await checkDatabaseConnection();
    return res.json({
      success: true,
      message: '🍃 Green Productivity API is running (Supabase)...',
      database: 'connected'
    });
  } catch (error) {
    return res.status(503).json({
      success: false,
      message: '🍃 Green Productivity API is running, but database is not ready.',
      database: 'error',
      error: error.message
    });
  }
});

// API Routes
app.use('/api/auth', requireDB, require('./routes/authRoutes'));
app.use('/api/tasks', requireDB, require('./routes/taskRoutes'));

// Serve frontend static files in local development (Vercel serves frontend/ via vercel.json)
if (!process.env.VERCEL) {
  const frontendPath = path.join(__dirname, '../frontend');
  app.use(express.static(frontendPath));
  app.get('/', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
  });
}

// Run server directly only when executed via node locally (never on Vercel Serverless)
if (!process.env.VERCEL && require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    checkDatabaseConnection()
      .then(() => console.log('🍃 Supabase Connected'))
      .catch((err) => console.warn(`⚠️ Supabase not ready yet: ${err.message}`));
  });
}

module.exports = app;
