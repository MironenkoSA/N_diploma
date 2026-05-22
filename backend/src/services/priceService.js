const pool = require('../config/db');

class PriceService {
  async getFairPrice(brand, model, year = null) {
    let query = `
      SELECT
        COUNT(*) as count,
        AVG(price) as avg_price,
        MIN(price) as min_price,
        MAX(price) as max_price,
        PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY price) as p25,
        PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY price) as p75
      FROM price_history
      WHERE brand ILIKE $1 AND model ILIKE $2
    `;
    const params = [brand, model];

    if (year) {
      query += ` AND year BETWEEN $3 AND $4`;
      params.push(year - 2, year + 2);
    }

    const result = await pool.query(query, params);
    const row = result.rows[0];

    if (!row || parseInt(row.count) < 3) {
      // Fallback: search active listings
      const activeResult = await pool.query(
        `SELECT
           COUNT(*) as count,
           AVG(l.price) as avg_price,
           MIN(l.price) as min_price,
           MAX(l.price) as max_price
         FROM listings l
         JOIN listing_specs ls ON ls.listing_id = l.id
         WHERE l.status = 'active' AND ls.brand ILIKE $1 AND ls.model ILIKE $2`,
        [brand, model]
      );
      const ar = activeResult.rows[0];
      if (!ar || parseInt(ar.count) === 0) {
        return null;
      }
      return {
        brand, model,
        count: parseInt(ar.count),
        avgPrice: parseFloat(ar.avg_price),
        minPrice: parseFloat(ar.min_price),
        maxPrice: parseFloat(ar.max_price),
        p25: null, p75: null,
        source: 'active_listings'
      };
    }

    return {
      brand, model,
      count: parseInt(row.count),
      avgPrice: Math.round(parseFloat(row.avg_price)),
      minPrice: parseFloat(row.min_price),
      maxPrice: parseFloat(row.max_price),
      p25: Math.round(parseFloat(row.p25)),
      p75: Math.round(parseFloat(row.p75)),
      source: 'price_history'
    };
  }

  async getPricesByCategory(categorySlug) {
    const result = await pool.query(
      `SELECT
         ls.brand, ls.model,
         COUNT(*) as count,
         ROUND(AVG(l.price)) as avg_price,
         MIN(l.price) as min_price,
         MAX(l.price) as max_price
       FROM listings l
       JOIN categories c ON c.id = l.category_id
       JOIN listing_specs ls ON ls.listing_id = l.id
       WHERE c.slug = $1 AND l.status = 'active' AND ls.brand IS NOT NULL
       GROUP BY ls.brand, ls.model
       HAVING COUNT(*) >= 1
       ORDER BY count DESC, ls.brand, ls.model
       LIMIT 50`,
      [categorySlug]
    );
    return result.rows;
  }

  async getPriceDynamics(brand, model) {
    const result = await pool.query(
      `SELECT
         DATE_TRUNC('month', recorded_at) as month,
         ROUND(AVG(price)) as avg_price,
         COUNT(*) as count
       FROM price_history
       WHERE brand ILIKE $1 AND model ILIKE $2
       GROUP BY DATE_TRUNC('month', recorded_at)
       ORDER BY month DESC
       LIMIT 12`,
      [brand, model]
    );
    return result.rows.reverse();
  }
}

module.exports = new PriceService();
