const { body }    = require('express-validator');
const { validate } = require('../middleware/validate');
const authService  = require('../services/authService');

const registerValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Неверный формат email'),
  body('password')
    .isLength({ min: 8 }).withMessage('Пароль минимум 8 символов')
    .matches(/[A-Z]/).withMessage('Пароль должен содержать заглавную букву')
    .matches(/[0-9]/).withMessage('Пароль должен содержать цифру'),
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Имя от 2 до 100 символов'),
  body('phone').optional().trim().isLength({ max: 20 }).withMessage('Телефон слишком длинный'),
];

const loginValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Неверный формат email'),
  body('password').notEmpty().withMessage('Пароль обязателен'),
];

const register = [
  ...registerValidation, validate,
  async (req, res) => {
    try {
      const result = await authService.register(req.body);
      res.status(201).json(result);
    } catch (err) { res.status(err.status || 500).json({ error: err.message }); }
  }
];

const login = [
  ...loginValidation, validate,
  async (req, res) => {
    try {
      const result = await authService.login(req.body);
      res.json(result);
    } catch (err) { res.status(err.status || 500).json({ error: err.message }); }
  }
];

const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'refreshToken обязателен' });
    const tokens = await authService.refresh(refreshToken);
    res.json(tokens);
  } catch (err) { res.status(err.status || 500).json({ error: err.message }); }
};

const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    await authService.logout(refreshToken);
    res.json({ message: 'Выход выполнен' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

// Fix 8: return all profile fields including phone, showPhone, showEmail
const me = async (req, res) => {
  res.json({
    id:        req.user.id,
    email:     req.user.email,
    name:      req.user.name,
    role:          req.user.role_name,
    phone:         req.user.phone        || null,
    showPhone:     req.user.show_phone   ?? true,
    showEmail:     req.user.show_email   ?? false,
    emailVerified: req.user.email_verified ?? false,
  });
};

// In-memory rate limit: userId -> timestamp of last send
const resendCooldowns = new Map();
const RESEND_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour

const resendVerification = async (req, res) => {
  try {
    const userId = req.user.id;
    const lastSent = resendCooldowns.get(userId);
    const now = Date.now();

    if (lastSent && now - lastSent < RESEND_COOLDOWN_MS) {
      const minutesLeft = Math.ceil((RESEND_COOLDOWN_MS - (now - lastSent)) / 60000);
      return res.status(429).json({
        error: `Подождите ${minutesLeft} мин. перед повторной отправкой`
      });
    }

    const notificationService = require('../services/notificationService');
    await notificationService.sendWelcomeEmail(req.user.email, req.user.name);

    resendCooldowns.set(userId, now);
    res.json({ message: 'Письмо отправлено' });
  } catch (err) {
    res.status(500).json({ error: 'Не удалось отправить письмо' });
  }
};

module.exports = { register, login, refresh, logout, me, resendVerification };
