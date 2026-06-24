const jwt  = require('jsonwebtoken');
const pool = require('../config/db');

const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer '))
      return res.status(401).json({ error: 'Токен авторизации отсутствует' });

    const token   = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await pool.query(
      `SELECT u.id, u.email, u.name, u.phone, u.role_id,
              r.name as role_name, u.is_active,
              u.show_phone, u.show_email, u.email_verified
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.id = $1`,
      [decoded.userId]
    );

    if (!result.rows[0] || !result.rows[0].is_active)
      return res.status(401).json({ error: 'Пользователь не найден или заблокирован' });

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError')
      return res.status(401).json({ error: 'Токен истёк', code: 'TOKEN_EXPIRED' });
    return res.status(401).json({ error: 'Неверный токен' });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) { req.user = null; return next(); }

    const token   = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await pool.query(
      `SELECT u.id, u.email, u.name, u.phone, u.role_id,
              r.name as role_name, u.is_active,
              u.show_phone, u.show_email, u.email_verified
       FROM users u JOIN roles r ON u.role_id = r.id WHERE u.id = $1`,
      [decoded.userId]
    );

    const u = result.rows[0];
    req.user = (u && u.is_active) ? u : null;
  } catch {
    req.user = null;
  }
  next();
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Требуется авторизация' });
  if (!roles.includes(req.user.role_name))
    return res.status(403).json({ error: 'Недостаточно прав' });
  next();
};

const requireAdmin = requireRole('admin');
const requireUser  = requireRole('user', 'admin');

module.exports = { authenticate, optionalAuth, requireRole, requireAdmin, requireUser };
