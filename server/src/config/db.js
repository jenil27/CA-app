const { Pool } = require('pg');
// A pool reuses connections instead of opening a new one per request —
// standard practice for any Express + Postgres app.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle database client', err);
  process.exit(1);
});

module.exports = pool;
