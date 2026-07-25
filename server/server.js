const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const helmet = require('helmet');
const morgan = require('morgan');
const connectDB = require('./src/config/db');

// Load Secret Variables
dotenv.config();

// Connect to Database
connectDB();

const app = express();

// Security & Utility Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Test API Route
app.get('/api/health', (req, res) => {
  res.status(200).json({ 
    status: 'success', 
    message: '⚡ ClearFrame AI Backend is Running Perfectly!',
    timestamp: new Date().toISOString()
  });
});

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});