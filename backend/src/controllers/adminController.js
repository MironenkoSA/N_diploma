const pool = require('../config/db');

const getStats = async (req, res) => {
  try {
    const [users, listings, active, sold] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM users'),
      pool.query('SELECT COUNT(*) FROM listings'),
      pool.query("SELECT COUNT(*) FROM listings WHERE status = 'active'"),
      pool.query("SELECT COUNT(*) FROM listings WHERE status = 'sold'"),
    ]);
    res.json({
      totalUsers:    parseInt(users.rows[0].count),
      totalListings: parseInt(listings.rows[0].count),
      activeListings: parseInt(active.rows[0].count),
      soldListings:  parseInt(sold.rows[0].count),
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

const getUsers = async (req, res) => {
  try {
    // Fix 5: parseInt page/limit
    let { page = 1, limit = 20 } = req.query;
    page  = Math.max(1, parseInt(page)  || 1);
    limit = Math.min(100, Math.max(1, parseInt(limit) || 20));
    const offset = (page - 1) * limit;

    const result = await pool.query(
      `SELECT u.id, u.email, u.name, u.phone, u.is_active, u.created_at, r.name as role_name,
              (SELECT COUNT(*) FROM listings WHERE user_id = u.id) as listings_count
       FROM users u JOIN roles r ON r.id = u.role_id
       ORDER BY u.created_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

const toggleUserStatus = async (req, res) => {
  try {
    // Fix 6: prevent admin from blocking themselves or other admins
    if (req.params.id === req.user.id)
      return res.status(400).json({ error: 'Нельзя заблокировать самого себя' });

    const target = await pool.query(
      'SELECT is_active, role_id FROM users WHERE id=$1', [req.params.id]
    );
    if (!target.rows[0]) return res.status(404).json({ error: 'Пользователь не найден' });

    // Check if target is admin via roles table
    const role = await pool.query('SELECT name FROM roles WHERE id=$1', [target.rows[0].role_id]);
    if (role.rows[0]?.name === 'admin')
      return res.status(403).json({ error: 'Нельзя блокировать других администраторов' });

    const result = await pool.query(
      'UPDATE users SET is_active = NOT is_active WHERE id=$1 RETURNING is_active',
      [req.params.id]
    );
    res.json({ isActive: result.rows[0].is_active });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

const getListings = async (req, res) => {
  try {
    // Fix 5: parseInt page/limit
    let { page = 1, limit = 20, status } = req.query;
    page  = Math.max(1, parseInt(page)  || 1);
    limit = Math.min(100, Math.max(1, parseInt(limit) || 20));
    const offset = (page - 1) * limit;

    const validStatuses = ['active','sold','archived','moderation'];
    const hasStatus = status && validStatuses.includes(status);
    const params = hasStatus ? [limit, offset, status] : [limit, offset];

    const result = await pool.query(
      `SELECT l.id, l.title, l.price, l.status, l.created_at, l.views_count, l.is_featured,
              u.name as seller_name, u.email as seller_email,
              c.name as category_name
       FROM listings l
       JOIN users u ON u.id = l.user_id
       JOIN categories c ON c.id = l.category_id
       ${hasStatus ? 'WHERE l.status = $3' : ''}
       ORDER BY l.created_at DESC LIMIT $1 OFFSET $2`,
      params
    );
    res.json(result.rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
};

const moderateListing = async (req, res) => {
  try {
    const { status } = req.body;
    const valid = ['active','archived','moderation','sold'];
    if (!valid.includes(status))
      return res.status(400).json({ error: 'Неверный статус' });

    const result = await pool.query(
      'UPDATE listings SET status=$1 WHERE id=$2 RETURNING id',
      [status, req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Не найдено' });
    res.json({ message: 'Статус обновлён' });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

const toggleFeatured = async (req, res) => {
  try {
    const result = await pool.query(
      'UPDATE listings SET is_featured = NOT is_featured WHERE id=$1 RETURNING is_featured',
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Не найдено' });
    res.json({ isFeatured: result.rows[0].is_featured });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

module.exports = { getStats, getUsers, toggleUserStatus, getListings, moderateListing, toggleFeatured };
