const path = require('path');
const fs = require('fs');
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { initDb } = require('./db');
const requireAuth = require('./middleware/auth');
const { withRecurring } = require('./recurring');

if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) {
  console.error('Missing JWT_SECRET or DATABASE_URL. Copy server/.env.example to server/.env first.');
  process.exit(1);
}

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// Public routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/auth', require('./routes/passwordReset'));

// Everything below needs a logged-in user
app.use('/api/categories', requireAuth, require('./routes/categories'));
app.use('/api/transactions', requireAuth, withRecurring, require('./routes/transactions'));
app.use('/api/budgets', requireAuth, withRecurring, require('./routes/budgets'));
app.use('/api/recurring', requireAuth, require('./routes/recurring'));
app.use('/api/planner', requireAuth, withRecurring, require('./routes/planner'));
app.use('/api/goals', requireAuth, require('./routes/goals'));
app.use('/api/dashboard', requireAuth, withRecurring, require('./routes/dashboard'));
app.use('/api/profile', requireAuth, require('./routes/profile'));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// In production, the same server also serves the built React app (client/dist).
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

// Error handler. Express 5 sends errors from async routes here automatically.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

const port = process.env.PORT || 5001;

initDb()
  .then(() => {
    app.listen(port, () => console.log(`SpendSave API running on http://localhost:${port}`));
  })
  .catch((err) => {
    console.error('Could not connect to the database. Is PostgreSQL running?');
    console.error(err.message);
    process.exit(1);
  });
