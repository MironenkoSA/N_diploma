const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const pool   = require('../config/db');
const notificationService = require('./notificationService');

const SALT_ROUNDS = 12;

class AuthService {
  // ── Helpers ───────────────────────────────────────────

  /** Generate a secure random token + its SHA-256 hash */
  _makeToken() {
    const token     = uuidv4() + '-' + uuidv4();
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    return { token, tokenHash };
  }

  // ── Registration ──────────────────────────────────────

  async register({ email, password, name, phone }) {
    const exists = await pool.query(
      'SELECT id FROM users WHERE email = $1', [email.toLowerCase()]
    );
    if (exists.rows.length > 0) {
      throw Object.assign(new Error('Email уже занят'), { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, name, phone, role_id, email_verified)
       VALUES ($1, $2, $3, $4, 2, FALSE) RETURNING id, email, name`,
      [email.toLowerCase(), passwordHash, name, phone || null]
    );

    const user = result.rows[0];

    // Create and send verification email (non-blocking)
    this._createAndSendVerification(user.id, user.email, user.name).catch(() => {});

    // Return tokens so user can start using the app immediately
    const tokens = await this.generateTokens(user.id);
    return {
      user: { id: user.id, email: user.email, name: user.name, emailVerified: false },
      requiresVerification: true,
      ...tokens
    };
  }

  /** Create a verification token and send the email */
  async _createAndSendVerification(userId, email, name) {
    // Delete any previous tokens for this user
    await pool.query(
      'DELETE FROM email_verification_tokens WHERE user_id = $1', [userId]
    );

    const { token, tokenHash } = this._makeToken();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    await pool.query(
      `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt]
    );

    await notificationService.sendVerificationEmail(email, name, token);
  }

  // ── Verify email ──────────────────────────────────────

  async verifyEmail(token) {
    if (!token) throw Object.assign(new Error('Токен обязателен'), { status: 400 });

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const stored = await pool.query(
      `SELECT evt.user_id, evt.expires_at
       FROM email_verification_tokens evt
       WHERE evt.token_hash = $1`,
      [tokenHash]
    );

    if (!stored.rows[0]) {
      throw Object.assign(new Error('Токен недействителен или уже использован'), { status: 400 });
    }
    if (new Date(stored.rows[0].expires_at) < new Date()) {
      await pool.query('DELETE FROM email_verification_tokens WHERE token_hash = $1', [tokenHash]);
      throw Object.assign(new Error('Токен истёк. Запросите новый.'), { status: 400 });
    }

    const userId = stored.rows[0].user_id;

    // Mark verified + delete token in one transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('UPDATE users SET email_verified = TRUE WHERE id = $1', [userId]);
      await client.query('DELETE FROM email_verification_tokens WHERE token_hash = $1', [tokenHash]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return { message: 'Email успешно подтверждён' };
  }

  // ── Resend verification ───────────────────────────────

  async resendVerification(userId) {
    const user = await pool.query(
      'SELECT id, email, name, email_verified FROM users WHERE id = $1', [userId]
    );
    if (!user.rows[0]) throw Object.assign(new Error('Пользователь не найден'), { status: 404 });
    if (user.rows[0].email_verified) {
      throw Object.assign(new Error('Email уже подтверждён'), { status: 400 });
    }

    // Rate-limit: check if a token was sent in the last 2 minutes
    const recent = await pool.query(
      `SELECT created_at FROM email_verification_tokens
       WHERE user_id = $1 AND created_at > NOW() - INTERVAL '2 minutes'`,
      [userId]
    );
    if (recent.rows.length > 0) {
      throw Object.assign(new Error('Подождите 2 минуты перед повторной отправкой'), { status: 429 });
    }

    await this._createAndSendVerification(
      user.rows[0].id, user.rows[0].email, user.rows[0].name
    );
    return { message: 'Письмо отправлено повторно' };
  }

  // ── Login ─────────────────────────────────────────────

  async login({ email, password }) {
    const result = await pool.query(
      `SELECT u.id, u.email, u.name, u.password_hash, u.is_active, u.email_verified,
              r.name as role_name
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.email = $1`,
      [email.toLowerCase()]
    );

    const user = result.rows[0];
    if (!user) {
      throw Object.assign(new Error('Неверный email или пароль'), { status: 401 });
    }
    if (!user.is_active) {
      throw Object.assign(new Error('Аккаунт заблокирован'), { status: 403 });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      throw Object.assign(new Error('Неверный email или пароль'), { status: 401 });
    }

    const tokens = await this.generateTokens(user.id);
    return {
      user: {
        id:            user.id,
        email:         user.email,
        name:          user.name,
        role:          user.role_name,
        emailVerified: user.email_verified,
      },
      ...tokens
    };
  }

  // ── Tokens ────────────────────────────────────────────

  async refresh(refreshToken) {
    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch {
      throw Object.assign(new Error('Недействительный refresh token'), { status: 401 });
    }

    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const stored    = await pool.query(
      `SELECT id FROM refresh_tokens
       WHERE user_id = $1 AND token_hash = $2 AND expires_at > NOW()`,
      [decoded.userId, tokenHash]
    );
    if (!stored.rows[0]) {
      throw Object.assign(new Error('Refresh token недействителен'), { status: 401 });
    }

    await pool.query('DELETE FROM refresh_tokens WHERE id = $1', [stored.rows[0].id]);
    return this.generateTokens(decoded.userId);
  }

  async logout(refreshToken) {
    if (!refreshToken) return;
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await pool.query('DELETE FROM refresh_tokens WHERE token_hash = $1', [tokenHash]);
  }

  async generateTokens(userId) {
    const accessToken = jwt.sign(
      { userId },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
    );

    const { token: refreshToken, tokenHash } = this._makeToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt]
    );
    // Cleanup expired tokens for this user
    await pool.query(
      `DELETE FROM refresh_tokens WHERE user_id = $1 AND expires_at < NOW()`,
      [userId]
    );

    return { accessToken, refreshToken };
  }
}

module.exports = new AuthService();
