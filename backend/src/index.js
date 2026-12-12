const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const cors = require('cors');
const { errorHandler, notFound } = require('./middleware/errorHandler');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set (see .env.example)');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
if (process.env.NODE_ENV !== 'production') app.use(cors());
app.use(express.json({ limit: '200kb' }));

const { query } = require('./db');

app.get('/api/health', async (req, res) => {
  if (req.query.db === '1') {
    try {
      const { rows } = await query(`SELECT to_regclass('public.users') IS NOT NULL AS seeded`);
      return res.json({ ok: true, db: 'connected', seeded: !!(rows[0] && rows[0].seeded) });
    } catch (err) {
      return res.json({ ok: true, db: 'error', dbErrorCode: err.code || err.name || 'UNKNOWN' });
    }
  }
  res.json({ ok: true });
});
app.use('/api/auth', require('./routes/auth'));
app.use('/api/fees', require('./routes/fees'));
app.use('/api/courses', require('./routes/courses'));
app.use('/api/registrations', require('./routes/registrations'));
app.use('/api/exams', require('./routes/exams'));
app.use('/api/results', require('./routes/results'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/teacher', require('./routes/teacher'));
app.use('/api', notFound);

// Serve the built React app (single service in production)
const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use(errorHandler);

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`API listening on :${port}`));
