const nodemailer = require('nodemailer');
const pool = require('../config/db');
const logger = require('../config/logger');

class NotificationService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
      port: parseInt(process.env.SMTP_PORT) || 2525,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || ''
      }
    });
  }

  async subscribe({ userId, email, categoryId, maxPrice, minPrice, brand, region }) {
    const result = await pool.query(
      `INSERT INTO subscriptions (user_id, email, category_id, max_price, min_price, brand, region)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [userId || null, email, categoryId || null, maxPrice || null,
       minPrice || null, brand || null, region || null]
    );
    return result.rows[0];
  }

  async unsubscribe(id, userId) {
    const sub = await pool.query('SELECT user_id FROM subscriptions WHERE id = $1', [id]);
    if (!sub.rows[0]) throw Object.assign(new Error('Подписка не найдена'), { status: 404 });
    if (sub.rows[0].user_id && sub.rows[0].user_id !== userId) {
      throw Object.assign(new Error('Нет прав'), { status: 403 });
    }
    await pool.query('DELETE FROM subscriptions WHERE id = $1', [id]);
  }

  async getUserSubscriptions(userId) {
    const result = await pool.query(
      `SELECT s.*, c.name as category_name FROM subscriptions s
       LEFT JOIN categories c ON c.id = s.category_id
       WHERE s.user_id = $1 ORDER BY s.created_at DESC`,
      [userId]
    );
    return result.rows;
  }

  async notifySubscribers(listing) {
    const subs = await pool.query(
      `SELECT s.*, c.name as category_name FROM subscriptions s
       LEFT JOIN categories c ON c.id = s.category_id
       WHERE s.is_active = TRUE
         AND (s.category_id IS NULL OR s.category_id = $1)
         AND (s.max_price IS NULL OR s.max_price >= $2)
         AND (s.min_price IS NULL OR s.min_price <= $2)
         AND (s.region IS NULL OR $3 ILIKE '%' || s.region || '%')`,
      [listing.category_id, listing.price, listing.region || '']
    );

    for (const sub of subs.rows) {
      try {
        await this.sendNewListingEmail(sub.email, listing);
        await pool.query(
          'UPDATE subscriptions SET last_notified_at = NOW() WHERE id = $1',
          [sub.id]
        );
      } catch (err) {
        logger.error('Email notification failed', { subId: sub.id, error: err.message });
      }
    }
  }

  async sendNewListingEmail(email, listing) {
    if (!process.env.SMTP_USER) {
      logger.info('SMTP not configured, skipping email to:', email);
      return;
    }

    // Fix #11: use env var for base URL, not hardcoded localhost
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

    await this.transporter.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@agromarket.local',
      to: email,
      subject: `Новое объявление: ${listing.title}`,
      html: `
        <h2>Новое подходящее объявление на AgroMarket</h2>
        <h3>${listing.title}</h3>
        <p><strong>Цена:</strong> ${new Intl.NumberFormat('ru-RU').format(listing.price)} ₽</p>
        <p><strong>Местоположение:</strong> ${listing.location}</p>
        <p><a href="${baseUrl}/listings/${listing.id}">Посмотреть объявление</a></p>
        <hr>
        <small>Вы получили это письмо, так как подписались на уведомления AgroMarket.
        <a href="${baseUrl}/subscriptions">Управление подписками</a></small>
      `
    });
  }

  async sendVerificationEmail(email, name, token) {
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const verifyUrl = `${baseUrl}/verify-email?token=${token}`;

    if (!process.env.SMTP_USER) {
      // Log to console so developers can verify in dev mode without SMTP
      const logger = require('../config/logger');
      logger.info(`[DEV] Verification link for ${email}: ${verifyUrl}`);
      return;
    }

    await this.transporter.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@agromarket.local',
      to: email,
      subject: 'Подтвердите email — AgroMarket',
      html: `
        <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto;">
          <h2 style="color: #3d2b1f;">🌾 Добро пожаловать в AgroMarket!</h2>
          <p>Здравствуйте, ${name}!</p>
          <p>Для завершения регистрации подтвердите ваш email-адрес:</p>
          <p style="margin: 1.5rem 0;">
            <a href="${verifyUrl}"
               style="background: #4a7c59; color: white; padding: 0.75rem 1.5rem;
                      border-radius: 6px; text-decoration: none; font-weight: 600;">
              ✅ Подтвердить email
            </a>
          </p>
          <p style="color: #888; font-size: 0.85rem;">
            Ссылка действительна 24 часа.<br>
            Если вы не регистрировались — просто проигнорируйте это письмо.
          </p>
          <hr style="border-color: #eee; margin: 1.5rem 0;">
          <p style="color: #aaa; font-size: 0.8rem;">
            Или скопируйте ссылку в браузер:<br>
            <a href="${verifyUrl}" style="color: #4a7c59;">${verifyUrl}</a>
          </p>
        </div>
      `
    });
  }
}

module.exports = new NotificationService();
