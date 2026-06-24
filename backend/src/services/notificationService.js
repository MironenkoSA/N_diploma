const nodemailer = require('nodemailer');
const pool   = require('../config/db');
const logger = require('../config/logger');

class NotificationService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host:   process.env.SMTP_HOST || 'smtp.mailtrap.io',
      port:   parseInt(process.env.SMTP_PORT) || 2525,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || ''
      }
    });
  }

  // ── Subscriptions ─────────────────────────────────────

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
    const sub = await pool.query('SELECT user_id FROM subscriptions WHERE id=$1', [id]);
    if (!sub.rows[0]) throw Object.assign(new Error('Подписка не найдена'), { status: 404 });
    if (sub.rows[0].user_id && sub.rows[0].user_id !== userId)
      throw Object.assign(new Error('Нет прав'), { status: 403 });
    await pool.query('DELETE FROM subscriptions WHERE id=$1', [id]);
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

  // ── Notifications on new listing ─────────────────────

  async notifySubscribers(listing) {
    const subs = await pool.query(
      `SELECT s.* FROM subscriptions s
       WHERE s.is_active = TRUE
         AND (s.category_id IS NULL OR s.category_id = $1)
         AND (s.max_price   IS NULL OR s.max_price   >= $2)
         AND (s.min_price   IS NULL OR s.min_price   <= $2)
         AND (s.region      IS NULL OR $3 ILIKE '%' || s.region || '%')`,
      [listing.category_id, listing.price, listing.region || '']
    );

    for (const sub of subs.rows) {
      try {
        await this.sendNewListingEmail(sub.email, listing);
        await pool.query(
          'UPDATE subscriptions SET last_notified_at = NOW() WHERE id=$1', [sub.id]
        );
      } catch (err) {
        logger.error('Email notification failed', { subId: sub.id, error: err.message });
      }
    }
  }

  async sendNewListingEmail(email, listing) {
    if (!process.env.SMTP_USER) {
      // Dev mode — log link to console instead of sending email
      const url = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/listings/${listing.id}`;
      logger.info(`[DEV] New listing notification for ${email}: ${url}`);
      return;
    }

    // Fix 4: use FRONTEND_URL env var, not hardcoded localhost
    const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, '');

    logger.info(`[SMTP] Sending email to ${email}`);
    try {
    await this.transporter.sendMail({
      from:    process.env.SMTP_FROM || 'noreply@agromarket.local',
      to:      email,
      subject: `Новое объявление: ${listing.title}`,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
          <h2 style="color:#2d6a30">🌾 AgroMarket — новое объявление по вашей подписке</h2>
          <h3>${listing.title}</h3>
          <p><strong>Цена:</strong> ${new Intl.NumberFormat('ru-RU').format(listing.price)} ₽</p>
          <p><strong>Местоположение:</strong> ${listing.location}</p>
          <p style="margin:1.5rem 0">
            <a href="${baseUrl}/listings/${listing.id}"
               style="background:#2d6a30;color:white;padding:0.75rem 1.5rem;border-radius:6px;text-decoration:none;font-weight:600">
              Посмотреть объявление →
            </a>
          </p>
          <hr style="border-color:#eee">
          <p style="color:#888;font-size:0.85rem">
            Вы получили это письмо, так как подписались на уведомления AgroMarket.<br>
            <a href="${baseUrl}/subscriptions" style="color:#2d6a30">Управление подписками</a>
          </p>
        </div>
      `
      });
      logger.info(`[SMTP] Email sent successfully to ${email}`);
    } catch (err) {
      logger.error(`[SMTP] Failed to send email to ${email}`, { error: err.message });
      throw err;
    }
  }

  async sendWelcomeEmail(email, name) {
    const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3002').replace(/\/$/, '');
    logger.info(`[SMTP] Sending welcome email to ${email}`);
    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: 'Добро пожаловать в AgroMarket!',
        html: `
          <div style="font-family:sans-serif;max-width:520px;margin:0 auto">
            <h2 style="color:#2d6a30">🌾 Добро пожаловать в AgroMarket!</h2>
            <p>Здравствуйте, ${name}!</p>
            <p>Ваш аккаунт успешно создан. Теперь вы можете размещать объявления и находить технику.</p>
            <p style="margin:1.5rem 0">
              <a href="${baseUrl}"
                 style="background:#2d6a30;color:white;padding:0.75rem 1.5rem;border-radius:6px;text-decoration:none;font-weight:600">
                Перейти на сайт →
              </a>
            </p>
          </div>
        `
      });
      logger.info(`[SMTP] Welcome email sent to ${email}`);
    } catch (err) {
      logger.error(`[SMTP] Failed to send welcome email to ${email}`, { error: err.message });
      throw err;
    }
  }
}

module.exports = new NotificationService();
