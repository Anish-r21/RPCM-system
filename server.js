/**
 * RPCMS - Research Project Collaboration and Management System
 * 
 * Main server entry point. Configures Express with session management,
 * CORS, static file serving, and API route mounting.
 */

// Load environment variables before anything else
require('dotenv').config();

const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const fs = require('fs');

const { testConnection } = require('./config/db');

// ---------------------------------------------------------------------------
// App Initialization
// ---------------------------------------------------------------------------
const app = express();
const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------------------------
// Ensure required directories exist
// ---------------------------------------------------------------------------
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
  console.log('📁 Created uploads directory');
}

// ---------------------------------------------------------------------------
// Core Middleware
// ---------------------------------------------------------------------------

// Security headers
app.use(helmet());

// Basic rate limiter to mitigate brute-force and abuse (adjust as needed)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.RATE_LIMIT_MAX ? parseInt(process.env.RATE_LIMIT_MAX, 10) : 200,
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api/', apiLimiter);

// Enable CORS for cross-origin requests (frontend ↔ backend)
// CORS: allow requests from configured origin or reflect origin for dev
const corsOptions = {
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization'],
  methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS']
};
app.use(cors(corsOptions));

// Parse incoming JSON and URL-encoded payloads
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Session configuration — sessions stored in MySQL so they persist across
// server restarts (nodemon, deployments, etc.)
const sessionStore = new MySQLStore({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'rpcms_db',
  clearExpired: true,
  checkExpirationInterval: 900000, // 15 min
  expiration: 86400000,            // 24 hours
  createDatabaseTable: true,       // auto-create sessions table
});

// Trust first proxy when deployed behind a reverse proxy (e.g., Heroku, Render)
if (process.env.TRUST_PROXY === '1' || process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(session({
  secret: process.env.SESSION_SECRET || 'fallback_secret_key',
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
  }
}));

// ---------------------------------------------------------------------------
// Static File Serving
// ---------------------------------------------------------------------------

// Serve the frontend from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// Serve uploaded files under the /uploads URL path
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------

app.use('/api/auth',         require('./routes/auth'));
app.use('/api/projects',     require('./routes/projects'));
app.use('/api/applications', require('./routes/applications'));
app.use('/api/milestones',   require('./routes/milestones'));
app.use('/api/admin',        require('./routes/admin'));
app.use('/api/profile',      require('./routes/profile'));

// ---------------------------------------------------------------------------
// Health-check endpoint
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    message: 'RPCMS API is running',
    timestamp: new Date().toISOString()
  });
});

// ---------------------------------------------------------------------------
// Catch-all: serve index.html for any non-API route (SPA support)
// ---------------------------------------------------------------------------
app.get('*', (_req, res) => {
  const indexPath = path.join(__dirname, 'public', 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).json({
      success: false,
      message: 'Resource not found'
    });
  }
});

// ---------------------------------------------------------------------------
// Global Error-Handling Middleware
// ---------------------------------------------------------------------------
// Express recognises a 4-argument function as an error handler.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error('🔥 Unhandled error:', err.stack || err.message || err);

  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error'
  });
});

// ---------------------------------------------------------------------------
// Start Server
// ---------------------------------------------------------------------------
async function startServer() {
  // Verify database connectivity before accepting requests
  const dbConnected = await testConnection();

  if (!dbConnected) {
    console.warn('⚠️  Server starting without a database connection.');
    console.warn('   Some features may not work until the database is available.');
  }

  app.listen(PORT, () => {
    console.log('');
    console.log('===========================================');
    console.log('  RPCMS Server');
    console.log('===========================================');
    console.log(`  🚀  Running on http://localhost:${PORT}`);
    console.log(`  📂  Static files: ./public`);
    console.log(`  📎  Uploads:      ./uploads`);
    console.log(`  🔑  Session:      cookie (24 h)`);
    console.log('===========================================');
    console.log('');
  });
}

startServer();
