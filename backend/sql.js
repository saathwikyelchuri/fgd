const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '25042006',
  database: 'chatbot'
});

async function initializeDatabase() {
  try {
    // Create customer_preferences table with id as PRIMARY KEY and user_id as UNIQUE
    await pool.query(`
      CREATE TABLE IF NOT EXISTS customer_preferences (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT UNIQUE,
        preferences JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create communication_channels table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS communication_channels (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT,
        channel VARCHAR(50),
        last_used TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES customer_preferences(user_id)
      )
    `);

    // Create sentiment_history table
   await pool.query(`
  CREATE TABLE IF NOT EXISTS sentiment_history (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    sentiment VARCHAR(20) NULL, -- Allow NULL
    frustration_level INT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES customer_preferences(user_id)
  )
`);

    // Create orders table with id as PRIMARY KEY and explicit UNIQUE index on order_id
    await pool.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id INT AUTO_INCREMENT PRIMARY KEY,
        order_id VARCHAR(50),
        user_id INT,
        product_name VARCHAR(255),
        order_date DATE,
        estimated_delivery DATE,
        order_status VARCHAR(50),
        tracking_number VARCHAR(50),
        shipping_carrier VARCHAR(50),
        FOREIGN KEY (user_id) REFERENCES customer_preferences(user_id),
        CONSTRAINT unique_order_id UNIQUE (order_id)
      )
    `);

    // Create cases table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS cases (
        id INT AUTO_INCREMENT PRIMARY KEY,
        case_id VARCHAR(50) UNIQUE,
        user_id INT,
        order_id VARCHAR(50),
        status VARCHAR(50),
        priority VARCHAR(20),
        sla_deadline TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES customer_preferences(user_id),
        FOREIGN KEY (order_id) REFERENCES orders(order_id)
      )
    `);

    console.log('Database tables initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error;
  }
}

async function getOrdersByUserId(userId) {
  const [rows] = await pool.query(
    'SELECT order_id, product_name AS productName, o.user_id, order_date, estimated_delivery, order_status, tracking_number, shipping_carrier ' +
    'FROM orders o WHERE o.user_id = ? ORDER BY order_date DESC LIMIT 3',
    [userId]
  );
  return rows;
}

async function getCustomerPreferences(userId) {
  const [rows] = await pool.query(
    'SELECT preferences FROM customer_preferences WHERE user_id = ?',
    [userId]
  );
  return rows[0] ? rows[0].preferences : null;
}

async function updateSentimentHistory(userId, sentiment, frustrationLevel) {
  try {
    const [rows] = await pool.query(
      'SELECT user_id FROM customer_preferences WHERE user_id = ?',
      [userId]
    );

    if (rows.length === 0) {
      await pool.query(
        'INSERT INTO customer_preferences (user_id, preferences) VALUES (?, ?)',
        [userId, JSON.stringify({})]
      );
      console.log(`Created customer_preferences entry for user_id: ${userId}`);
    }

    await pool.query(
      'INSERT INTO sentiment_history (user_id, sentiment, frustration_level) VALUES (?, ?, ?)',
      [userId, sentiment || 'neutral', frustrationLevel] // Default to 'neutral' if sentiment is NULL
    );
    console.log(`Updated sentiment history for user_id: ${userId}`);
  } catch (error) {
    console.error('Error updating sentiment history:', error);
    throw error;
  }
}
async function createCase(userId, orderId, status = 'Open', priority = 'Normal') {
  const caseId = `CASE${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const slaDeadline = new Date();
  slaDeadline.setDate(slaDeadline.getDate() + 2);
  await pool.query(
    'INSERT INTO cases (case_id, user_id, order_id, status, priority, sla_deadline) VALUES (?, ?, ?, ?, ?, ?)',
    [caseId, userId, orderId, status, priority, slaDeadline]
  );
  return caseId;
}

async function getCaseDetails(caseId) {
  const [rows] = await pool.query(
    'SELECT * FROM cases WHERE case_id = ?',
    [caseId]
  );
  return rows[0] || null;
}

// Initialize database when the module is loaded
initializeDatabase().catch(err => console.error('Failed to initialize database on startup:', err));

module.exports = { getOrdersByUserId, getCustomerPreferences, updateSentimentHistory, createCase, getCaseDetails, pool };