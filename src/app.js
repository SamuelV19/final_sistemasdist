const path = require('path');
const express = require('express');
const pool = require('./db/pool');
const productRoutes = require('./routes/productRoutes');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.status(200).json({
      status: 'ok',
      database: 'connected',
      uptime: Math.floor(process.uptime())
    });
  } catch (error) {
    return res.status(503).json({
      status: 'error',
      database: 'disconnected'
    });
  }
});

app.use('/api/products', productRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Endpoint no encontrado.' });
});

app.use((err, req, res, next) => {
  console.error('Error en el servidor:', err);
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido en el cuerpo de la petición.' });
  }
  return res.status(500).json({ error: 'Error interno del servidor.' });
});

module.exports = app;
