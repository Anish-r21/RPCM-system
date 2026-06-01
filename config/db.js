/**
 * Database Configuration
 * 
 * Creates a MySQL connection pool using mysql2/promise.
 * All database operations should use the exported pool for
 * automatic connection management and query pipelining.
 */

const mysql = require('mysql2/promise');
require('dotenv').config();

// Create a connection pool with environment-based configuration
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'rpcms_db',
  port: parseInt(process.env.DB_PORT, 10) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // Enable named placeholders for cleaner parameterized queries
  namedPlaceholders: true
});

/**
 * Tests the database connection by executing a simple query.
 * Logs success or failure to the console. Should be called
 * once during server startup to verify connectivity.
 * 
 * @returns {Promise<boolean>} true if connection succeeds, false otherwise
 */
async function testConnection() {
  try {
    const connection = await pool.getConnection();
    console.log('✅ Database connected successfully');
    console.log(`   Host: ${process.env.DB_HOST || 'localhost'}`);
    console.log(`   Database: ${process.env.DB_NAME || 'rpcms_db'}`);
    connection.release();
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    console.error('   Please check your .env file and ensure MySQL is running.');
    return false;
  }
}

module.exports = { pool, testConnection };
