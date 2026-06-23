const pool = require('../config/db');

// Mark listing as sold and create/upsert a transaction record
const markSold = async (req, res) => {
  const client = await pool.connect();
  try {
    const { listingId, amount, note } = req.body;
    if (!listingId) return res.status(400).json({ error: 'listingId обязателен' });

    const listing = await pool.query(
      'SELECT id, user_id, price, title FROM listings WHERE id = $1', [listingId]
    );
    if (!listing.rows[0]) return res.status(404).json({ error: 'Объявление не найдено' });
    if (listing.rows[0].user_id !== req.user.id) {
      return res.status(403).json({ error: 'Нет прав' });
    }

    await client.query('BEGIN');

    // Set sold status (idempotent)
    await client.query("UPDATE listings SET status = 'sold' WHERE id = $1", [listingId]);

    // Check if transaction already exists for this listing
    const existing = await client.query(
      'SELECT id FROM transactions WHERE listing_id = $1 AND seller_id = $2 LIMIT 1',
      [listingId, req.user.id]
    );

    let txResult;
    if (existing.rows[0]) {
      // Already exists — just return it
      txResult = await client.query('SELECT * FROM transactions WHERE id = $1', [existing.rows[0].id]);
    } else {
      txResult = await client.query(
        `INSERT INTO transactions (listing_id, buyer_id, seller_id, amount, status, note)
         VALUES ($1, $2, $2, $3, 'completed', $4) RETURNING *`,
        [listingId, req.user.id, amount || listing.rows[0].price, note || null]
      );
    }

    await client.query('COMMIT');
    res.json(txResult.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
};

// Get seller's transaction history
const getMySales = async (req, res) => {
  try {
    let { page = 1, limit = 20 } = req.query;
    page  = Math.max(1, parseInt(page)  || 1);
    limit = Math.min(50,  Math.max(1, parseInt(limit) || 20));
    const offset = (page - 1) * limit;

    const [rows, cnt] = await Promise.all([
      pool.query(
        `SELECT t.*,
                l.title as listing_title,
                c.name as category_name,
                (SELECT url FROM listing_images WHERE listing_id = l.id AND is_main = TRUE LIMIT 1) as listing_image
         FROM transactions t
         LEFT JOIN listings l ON l.id = t.listing_id
         LEFT JOIN categories c ON c.id = l.category_id
         WHERE t.seller_id = $1
         ORDER BY t.created_at DESC LIMIT $2 OFFSET $3`,
        [req.user.id, limit, offset]
      ),
      pool.query('SELECT COUNT(*) FROM transactions WHERE seller_id = $1', [req.user.id])
    ]);

    res.json({
      transactions: rows.rows,
      total: parseInt(cnt.rows[0].count),
      page, limit,
      pages: Math.ceil(parseInt(cnt.rows[0].count) / limit)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { markSold, getMySales };
