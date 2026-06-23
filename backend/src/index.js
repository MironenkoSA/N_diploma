require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
const logger = require('./config/logger');
const routes = require('./routes');

const app = express();

// ── Security middleware ────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

app.use(cors({
  origin: process.env.CORS_ORIGIN || ['http://localhost:3000', 'http://localhost:5173'],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { error: 'Слишком много запросов, попробуйте позже' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Слишком много попыток входа' }
});

app.use('/api/auth', authLimiter);
app.use('/api', limiter);

// ── Body parsing ──────────────────────────────────────
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── Static files (uploads) ────────────────────────────
app.use('/uploads', express.static(process.env.UPLOAD_DIR || '/uploads'));

// ── Request logging ───────────────────────────────────
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, { ip: req.ip });
  next();
});

// ── Routes ────────────────────────────────────────────
app.use('/api', routes);

// ── Health check ──────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ── 404 handler ───────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Маршрут не найден' }));

// ── Error handler ─────────────────────────────────────
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  if (err.code === 'LIMIT_FILE_SIZE') {
    const isVideo = req.path.includes('/video');
    return res.status(400).json({ error: isVideo ? 'Видео слишком большое (максимум 50 МБ)' : 'Фото слишком большое (максимум 5 МБ)' });
  }
  if (err.message && err.message.includes('Разрешены только')) {
    return res.status(400).json({ error: err.message });
  }
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

// ── Start ─────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
app.listen(PORT, '0.0.0.0', () => {
  logger.info(`AgroMarket API running on port ${PORT}`);
});

module.exports = app;
