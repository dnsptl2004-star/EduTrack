const env = require('./config/env');
const logger = require('./config/logger');
const { closePool, testConnection } = require('./config/db');
const app = require('./app');

let server;

async function startServer() {
  try {
    await testConnection();
    logger.info('MySQL database connected successfully');
  } catch (err) {
    logger.warn('Starting server without active MySQL connection', { error: err.message });
  }

  server = app.listen(env.port, () => {
    logger.info(`EduTrack backend listening on port ${env.port} (${env.nodeEnv})`);
  });
}

async function shutdown(signal) {
  logger.info(`Received ${signal}. Gracefully shutting down...`);
  if (server) {
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000).unref();
  } else {
    await closePool();
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection', { reason: reason?.message || reason });
});

startServer();
