const { body, query } = require('express-validator');
const { validate }    = require('../middleware/validate');
const authService     = require('../services/authService');

// ── Validation rules ──────────────────────────────────

const registerValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Неверный формат email'),
  body('password')
    .isLength({ min: 8 }).withMessage('Пароль минимум 8 символов')
    .matches(/[A-Z]/).withMessage('Пароль должен содержать заглавную букву')
    .matches(/[0-9]/).withMessage('Пароль должен содержать цифру'),
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Имя от 2 до 100 символов'),
  body('phone').optional().isMobilePhone('any').withMessage('Неверный формат телефона'),
];

const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Неверный формат email'),
  body('password').notEmpty().withMessage('Пароль обязателен'),
];

// ── Handlers ──────────────────────────────────────────

const register = [
  ...registerValidation, validate,
  async (req, res) => {
    try {
      const result = await authService.register(req.body);
      res.status(201).json(result);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }
];

const login = [
  ...loginValidation, validate,
  async (req, res) => {
    try {
      const result = await authService.login(req.body);
      res.json(result);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }
];

const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'refreshToken обязателен' });
    const tokens = await authService.refresh(refreshToken);
    res.json(tokens);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    await authService.logout(refreshToken);
    res.json({ message: 'Выход выполнен' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const me = async (req, res) => {
  res.json({
    id:            req.user.id,
    email:         req.user.email,
    name:          req.user.name,
    role:          req.user.role_name,
    emailVerified: req.user.email_verified,
  });
};

// ── Email verification ────────────────────────────────

const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;
    const result = await authService.verifyEmail(token);
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

const resendVerification = async (req, res) => {
  try {
    const result = await authService.resendVerification(req.user.id);
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

module.exports = { register, login, refresh, logout, me, verifyEmail, resendVerification };
