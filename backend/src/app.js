const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const { testConnection } = require('./config/db');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const requestLogger = require('./middleware/requestLogger');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { sendResponse } = require('./utils/apiResponse');
const apiRoutes = require('./routes');

const app = express();

// Trust reverse proxy (Render/Nginx) so express-rate-limit reads real client IP
app.set('trust proxy', 1);

const allowedOrigins = env.corsOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)
  .map((o) => (o.startsWith('http://') || o.startsWith('https://') ? o : `https://${o}`));
if (allowedOrigins.includes('http://localhost:5173') && !allowedOrigins.includes('http://127.0.0.1:5173')) {
  allowedOrigins.push('http://127.0.0.1:5173');
}

app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      // Allow Render and Vercel preview/production subdomains for EduTrack frontend
      if (
        env.nodeEnv === 'production' &&
        (/^https:\/\/edutrack-web(?:-[a-z0-9]+)?\.onrender\.com$/i.test(origin) ||
          /^https:\/\/edutrack(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin))
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);
app.use('/api', apiRateLimiter);

app.get('/api/health', async (req, res) => {
  let dbStatus = 'disconnected';
  try {
    await testConnection();
    dbStatus = 'connected';
  } catch {
    dbStatus = 'disconnected';
  }

  return sendResponse(res, 200, 'EduTrack API is healthy', {
    status: 'ok',
    database: dbStatus,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', apiRoutes);

// Serve built React frontend in single-service deployments (e.g., Render)
const frontendDistDir = path.resolve(__dirname, '../../frontend/dist');
const frontendIndexFile = path.join(frontendDistDir, 'index.html');
if (env.nodeEnv !== 'test' && fs.existsSync(frontendIndexFile)) {
  app.use(express.static(frontendDistDir));
  app.get(/^\/(?!api(?:\/|$)).*/, (req, res) => {
    res.sendFile(frontendIndexFile);
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
