const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const pool   = require('../config/db');
const notificationService = require('./notificationService');

const SALT_ROUNDS = 12;

class AuthService {
  _makeToken() {
    const token     = uuidv4() + '-' + uuidv4();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    return { token, tokenHash };
  }

  async register({ email, password, name, phone }) {
    const exists = await pool.query('SELECT id FROM users WHERE email=$1', [email.toLowerCase()]);
    if (exists.rows.length) throw Object.assign(new Error('Email уже занят'), { status: 409 });

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const r = await pool.query(
      `INSERT INTO users (email, password_hash, name, phone, role_id)
       VALUES ($1,$2,$3,$4,2) RETURNING id, email, name, phone`,
      [email.toLowerCase(), passwordHash, name, phone || null]
    );

    const user   = r.rows[0];

    // Send verification email (non-blocking)
    notificationService.sendWelcomeEmail(user.email, user.name).catch(err => {
      const logger = require('../config/logger');
      logger.error('Failed to send verification email', { error: err.message });
    });

    const tokens = await this.generateTokens(user.id);
    return {
      user: { id: user.id, email: user.email, name: user.name, role: 'user',
              phone: user.phone || null, showPhone: true, showEmail: false, emailVerified: false },
      ...tokens
    };
  }

  // Fix 9: query show_phone, show_email, phone from users on login
  async login({ email, password }) {
    const result = await pool.query(
      `SELECT u.id, u.email, u.name, u.password_hash, u.is_active,
              u.phone, u.show_phone, u.show_email, u.email_verified, r.name as role_name
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.email = $1`,
      [email.toLowerCase()]
    );

    const user = result.rows[0];
    if (!user) throw Object.assign(new Error('Неверный email или пароль'), { status: 401 });
    if (!user.is_active) throw Object.assign(new Error('Аккаунт заблокирован'), { status: 403 });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw Object.assign(new Error('Неверный email или пароль'), { status: 401 });

    const tokens = await this.generateTokens(user.id);
    return {
      user: {
        id:        user.id,
        email:     user.email,
        name:      user.name,
        role:      user.role_name,
        phone:         user.phone         || null,
        showPhone:     user.show_phone    ?? true,
        showEmail:     user.show_email    ?? false,
        emailVerified: user.email_verified ?? false,
      },
      ...tokens
    };
  }

  async refresh(refreshToken) {
    let decoded;
    try { decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET); }
    catch { throw Object.assign(new Error('Недействительный refresh token'), { status: 401 }); }

    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const stored    = await pool.query(
      'SELECT id FROM refresh_tokens WHERE user_id=$1 AND token_hash=$2 AND expires_at > NOW()',
      [decoded.userId, tokenHash]
    );
    if (!stored.rows[0]) throw Object.assign(new Error('Refresh token недействителен'), { status: 401 });

    await pool.query('DELETE FROM refresh_tokens WHERE id=$1', [stored.rows[0].id]);
    return this.generateTokens(decoded.userId);
  }

  async logout(refreshToken) {
    if (!refreshToken) return;
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await pool.query('DELETE FROM refresh_tokens WHERE token_hash=$1', [tokenHash]);
  }

  async generateTokens(userId) {
    const accessToken = jwt.sign({ userId }, process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '15m' });

    const { token: refreshToken, tokenHash } = this._makeToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await pool.query(
      'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,$3)',
      [userId, tokenHash, expiresAt]
    );
    await pool.query('DELETE FROM refresh_tokens WHERE user_id=$1 AND expires_at < NOW()', [userId]);

    return { accessToken, refreshToken };
  }
}

module.exports = new AuthService();
