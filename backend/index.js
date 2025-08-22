const express = require('express');
const cors = require('cors');
const mysql = require('mysql2');
const dotenv = require('dotenv');
const bodyParser = require('body-parser');
const orderRoute = require('./routes/order');
const geminiRoute = require('./routes/gemini');

dotenv.config();

const app = express();
app.use(cors());
app.use(bodyParser.json());

// MySQL connection
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '25042006',
  database: 'chatbot'
});

const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '25042006',
  database: 'chatbot'
});

db.connect(err => {
  if (err) {
    console.error('MySQL connection error:', err);
    return;
  }
  console.log('Connected to MySQL database');
});

pool.getConnection((err, connection) => {
  if (err) {
    console.error('Pool connection error:', err);
    return;
  }
  console.log('Pool connection established');
  connection.release(); // Release the connection back to the pool
});

// Mount routes
app.use('/orders', orderRoute);
app.use('/gemini', geminiRoute);

app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = { pool }; // Export the pool object