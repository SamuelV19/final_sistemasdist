require('dotenv').config();

const app = require('./app');
const pool = require('./db/pool');
const { initDatabase } = require('./db/init');

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  try {
    await initDatabase();

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Servidor escuchando en http://0.0.0.0:${PORT}`);
    });

    const shutdown = async (signal) => {
      console.log(`Señal ${signal} recibida. Cerrando servidor...`);
      server.close(async () => {
        await pool.end();
        console.log('Conexiones cerradas correctamente.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('No se pudo iniciar la aplicación:', error);
    process.exit(1);
  }
}

startServer();
