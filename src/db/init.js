const pool = require('./pool');

const CREATE_PRODUCTS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    precio NUMERIC(10, 2) NOT NULL CHECK (precio >= 0),
    cantidad INTEGER NOT NULL CHECK (cantidad >= 0),
    categoria VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
  );
`;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function initDatabase({ retries = 10, delayMs = 2000 } = {}) {
  let lastError;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      await pool.query('SELECT 1');
      await pool.query(CREATE_PRODUCTS_TABLE_SQL);
      console.log('Base de datos PostgreSQL conectada y tabla products verificada.');
      return;
    } catch (error) {
      lastError = error;
      console.warn(
        `Intento ${attempt}/${retries} fallido al conectar con PostgreSQL: ${error.message}`
      );
      if (attempt < retries) {
        await wait(delayMs);
      }
    }
  }

  throw lastError;
}

module.exports = { initDatabase };
