/**
 * Pay Cash App - Local Development Server
 * Uses Lightning Address (LNURL-pay) — no third-party payment processor.
 * Run with: npm run dev
 */

require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;
const USER_NAME = 'evelyn'; // Update this to change the payment page URL

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Import serverless function handlers
const createCharge = require('./api/create-charge');
const chargeStatus = require('./api/charge-status');
const webhook = require('./api/webhook');

// Route API calls to the serverless function handlers
app.post('/api/create-charge', (req, res) => createCharge(req, res));
app.get('/api/charge-status', (req, res) => chargeStatus(req, res));
app.post('/api/webhook', (req, res) => webhook(req, res));

// Serve the amount selection page
app.get(`/${USER_NAME}`, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'amount.html'));
});

// Native redirect for the root path
app.get('/', (req, res) => {
  res.redirect(`/${USER_NAME}`);
});

// Fallback: serve index.html for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log('  ⚡ Pay Cash App is running!');
  console.log(`  🌐 http://localhost:${PORT}`);
  console.log(`  ⚡ Lightning Address: ${process.env.LIGHTNING_ADDRESS || '(not set — add to .env)'}`);
  console.log(`  🗄️  Supabase: ${process.env.SUPABASE_URL ? 'connected' : 'not configured (optional)'}`);
});
