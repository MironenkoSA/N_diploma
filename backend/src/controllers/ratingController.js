const pool = require('../config/db');

// Submit or update a rating for a seller
const submitRating = async (req, res) => {
  try {
    const { sellerId, listingId, rating, comment } = req.body;

    if (!sellerId || !rating) {
      return res.status(400).json({ error: 'sellerId и rating обязательны' });
    }
    const ratingNum = parseInt(rating);
    if (ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ error: 'Рейтинг должен быть от 1 до 5' });
    }
    if (sellerId === req.user.id) {
      return res.status(400).json({ error: 'Нельзя оценивать самого себя' });
    }

    // Check seller exists
    const seller = await pool.query('SELECT id FROM users WHERE id = $1', [sellerId]);
    if (!seller.rows[0]) return res.status(404).json({ error: 'Продавец не найден' });

    let result;
    if (listingId) {
      // When listingId is provided, use ON CONFLICT (unique per reviewer+listing)
      result = await pool.query(
        `INSERT INTO seller_ratings (seller_id, reviewer_id, listing_id, rating, comment)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (reviewer_id, listing_id) DO UPDATE SET
           rating = EXCLUDED.rating, comment = EXCLUDED.comment
         RETURNING *`,
        [sellerId, req.user.id, listingId, ratingNum, comment || null]
      );
    } else {
      // No listingId: check for existing general review from this reviewer for this seller
      const existing = await pool.query(
        'SELECT id FROM seller_ratings WHERE reviewer_id=$1 AND seller_id=$2 AND listing_id IS NULL LIMIT 1',
        [req.user.id, sellerId]
      );
      if (existing.rows[0]) {
        result = await pool.query(
          'UPDATE seller_ratings SET rating=$1, comment=$2 WHERE id=$3 RETURNING *',
          [ratingNum, comment || null, existing.rows[0].id]
        );
      } else {
        result = await pool.query(
          'INSERT INTO seller_ratings (seller_id, reviewer_id, listing_id, rating, comment) VALUES ($1,$2,NULL,$3,$4) RETURNING *',
          [sellerId, req.user.id, ratingNum, comment || null]
        );
      }
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get aggregated rating for a seller
const getSellerRating = async (req, res) => {
  try {
    const { sellerId } = req.params;

    const stats = await pool.query(
      `SELECT
         COUNT(*) as total,
         ROUND(AVG(rating), 1) as avg_rating,
         COUNT(*) FILTER (WHERE rating = 5) as five,
         COUNT(*) FILTER (WHERE rating = 4) as four,
         COUNT(*) FILTER (WHERE rating = 3) as three,
         COUNT(*) FILTER (WHERE rating = 2) as two,
         COUNT(*) FILTER (WHERE rating = 1) as one
       FROM seller_ratings WHERE seller_id = $1`,
      [sellerId]
    );

    const reviews = await pool.query(
      `SELECT
         sr.rating, sr.comment, sr.created_at,
         u.name as reviewer_name,
         l.title as listing_title
       FROM seller_ratings sr
       JOIN users u ON u.id = sr.reviewer_id
       LEFT JOIN listings l ON l.id = sr.listing_id
       WHERE sr.seller_id = $1
       ORDER BY sr.created_at DESC LIMIT 10`,
      [sellerId]
    );

    const s = stats.rows[0];
    res.json({
      sellerId,
      total:     parseInt(s.total),
      avgRating: s.avg_rating ? parseFloat(s.avg_rating) : null,
      breakdown: { 5: parseInt(s.five), 4: parseInt(s.four), 3: parseInt(s.three), 2: parseInt(s.two), 1: parseInt(s.one) },
      reviews:   reviews.rows
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { submitRating, getSellerRating };
