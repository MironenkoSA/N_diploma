const pool = require('../config/db');
const xss = require('xss');

const MAX_LIMIT = 100;

// Hardened XSS: strip all HTML tags, block javascript:/data: URIs
const xssOptions = {
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
};

class ListingService {
  sanitize(str) {
    if (!str) return str;
    const cleaned = xss(str.trim(), xssOptions);
    return cleaned.replace(/javascript\s*:/gi, '').replace(/data\s*:/gi, '');
  }

  async getAll({ page = 1, limit = 20, category, minPrice, maxPrice, brand, region, search, sort = 'newest', userId }) {
    // Fix #4: parse and clamp page/limit
    page  = Math.max(1, parseInt(page) || 1);
    limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(limit) || 20));
    const offset = (page - 1) * limit;

    const params = [];
    const conditions = ["l.status = 'active'"];

    if (category) {
      params.push(category);
      conditions.push(`c.slug = $${params.length}`);
    }
    if (minPrice) {
      params.push(parseFloat(minPrice));
      conditions.push(`l.price >= $${params.length}`);
    }
    if (maxPrice) {
      params.push(parseFloat(maxPrice));
      conditions.push(`l.price <= $${params.length}`);
    }
    if (brand) {
      params.push(`%${brand}%`);
      conditions.push(`ls.brand ILIKE $${params.length}`);
    }
    if (region) {
      params.push(`%${region}%`);
      conditions.push(`l.region ILIKE $${params.length}`);
    }
    if (search) {
      params.push(search);
      conditions.push(`to_tsvector('russian', l.title || ' ' || l.description) @@ plainto_tsquery('russian', $${params.length})`);
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    const sortMap = {
      newest:     'l.created_at DESC',
      oldest:     'l.created_at ASC',
      price_asc:  'l.price ASC',
      price_desc: 'l.price DESC'
    };
    const orderBy = sortMap[sort] || sortMap.newest;

    // Fix #8: capture filter-only param count before adding pagination/userId
    const filterParamCount = params.length;

    params.push(limit, offset);
    const favParamIdx = userId ? params.length + 1 : null;
    if (userId) params.push(userId);

    const query = `
      SELECT
        l.id, l.title, l.price, l.location, l.region, l.views_count,
        l.created_at, l.is_featured,
        c.name as category_name, c.slug as category_slug,
        u.name as seller_name,
        ls.brand, ls.model, ls.year, ls.engine_hours, ls.power_hp,
        (SELECT url FROM listing_images WHERE listing_id = l.id AND is_main = TRUE LIMIT 1) as main_image,
        cc.overall_score, cc.engine_condition
        ${userId ? `, EXISTS(SELECT 1 FROM favorites WHERE user_id = $${favParamIdx} AND listing_id = l.id) as is_favorite` : ''}
      FROM listings l
      JOIN categories c ON l.category_id = c.id
      JOIN users u ON l.user_id = u.id
      LEFT JOIN listing_specs ls ON ls.listing_id = l.id
      LEFT JOIN condition_checklist cc ON cc.listing_id = l.id
      ${where}
      ORDER BY l.is_featured DESC, ${orderBy}
      LIMIT $${filterParamCount + 1} OFFSET $${filterParamCount + 2}
    `;

    // Fix #8: count query uses only filter params (no pagination/userId)
    const countQuery = `
      SELECT COUNT(*) FROM listings l
      JOIN categories c ON l.category_id = c.id
      LEFT JOIN listing_specs ls ON ls.listing_id = l.id
      ${where}
    `;

    const [rows, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, filterParamCount))
    ]);

    return {
      listings: rows.rows,
      total: parseInt(countResult.rows[0].count),
      page,
      limit,
      pages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
    };
  }

  async getById(id, userId = null) {
    const result = await pool.query(
      `SELECT
        l.id, l.title, l.description, l.price, l.location, l.region,
        l.video_url, l.status, l.views_count, l.is_featured,
        l.created_at, l.updated_at, l.user_id,
        c.name as category_name, c.slug as category_slug,
        u.name as seller_name,
        u.id as seller_id, u.created_at as seller_since,
        -- Fix #6: phone/email only for authenticated users
        CASE WHEN $2::uuid IS NOT NULL THEN u.phone ELSE NULL END as seller_phone,
        CASE WHEN $2::uuid IS NOT NULL THEN u.email ELSE NULL END as seller_email
        ${userId ? ', EXISTS(SELECT 1 FROM favorites WHERE user_id = $2 AND listing_id = l.id) as is_favorite' : ''}
      FROM listings l
      JOIN categories c ON l.category_id = c.id
      JOIN users u ON l.user_id = u.id
      WHERE l.id = $1`,
      [id, userId || null]
    );

    if (!result.rows[0]) return null;
    const listing = result.rows[0];

    const [specs, images, checklist] = await Promise.all([
      pool.query('SELECT * FROM listing_specs WHERE listing_id = $1', [id]),
      pool.query('SELECT * FROM listing_images WHERE listing_id = $1 ORDER BY is_main DESC, sort_order ASC', [id]),
      pool.query('SELECT * FROM condition_checklist WHERE listing_id = $1', [id])
    ]);

    listing.specs    = specs.rows[0]     || null;
    listing.images   = images.rows;
    listing.checklist = checklist.rows[0] || null;

    // Increment views
    await pool.query('UPDATE listings SET views_count = views_count + 1 WHERE id = $1', [id]);

    return listing;
  }

  async create(userId, data) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { title, description, price, location, region, categoryId, videoUrl, specs, checklist } = data;

      const listingResult = await client.query(
        `INSERT INTO listings (user_id, category_id, title, description, price, location, region, video_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [userId, categoryId, this.sanitize(title), this.sanitize(description),
         price, this.sanitize(location), this.sanitize(region), videoUrl || null]
      );

      const listingId = listingResult.rows[0].id;

      if (specs) {
        await client.query(
          `INSERT INTO listing_specs (listing_id, brand, model, year, engine_hours, power_hp, weight_kg, fuel_type, transmission, extra_specs)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [listingId, specs.brand, specs.model, specs.year, specs.engineHours,
           specs.powerHp, specs.weightKg, specs.fuelType, specs.transmission,
           JSON.stringify(specs.extra || {})]
        );
      }

      if (checklist) {
        await client.query(
          `INSERT INTO condition_checklist
           (listing_id, engine_condition, hydraulics_condition, wear_level, has_defects,
            defects_description, has_service_history, service_notes, tires_condition,
            body_condition, electrics_condition)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [listingId, checklist.engineCondition, checklist.hydraulicsCondition,
           checklist.wearLevel, checklist.hasDefects, checklist.defectsDescription,
           checklist.hasServiceHistory, checklist.serviceNotes, checklist.tiresCondition,
           checklist.bodyCondition, checklist.electricsCondition]
        );
      }

      if (specs?.brand && specs?.model) {
        await client.query(
          `INSERT INTO price_history (listing_id, brand, model, price, year)
           VALUES ($1, $2, $3, $4, $5)`,
          [listingId, specs.brand, specs.model, price, specs.year]
        );
      }

      await client.query('COMMIT');
      return listingId;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async update(listingId, userId, isAdmin, data) {
    const listing = await pool.query('SELECT user_id, title, description, price, location, region, video_url, status FROM listings WHERE id = $1', [listingId]);
    if (!listing.rows[0]) throw Object.assign(new Error('Объявление не найдено'), { status: 404 });
    if (!isAdmin && listing.rows[0].user_id !== userId) {
      throw Object.assign(new Error('Нет прав'), { status: 403 });
    }

    const existing = listing.rows[0];
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Fix #12: merge with existing values so partial updates (status-only) don't wipe fields
      const title       = data.title       !== undefined ? this.sanitize(data.title)       : existing.title;
      const description = data.description !== undefined ? this.sanitize(data.description) : existing.description;
      const price       = data.price       !== undefined ? data.price                      : existing.price;
      const location    = data.location    !== undefined ? this.sanitize(data.location)    : existing.location;
      const region      = data.region      !== undefined ? this.sanitize(data.region)      : existing.region;
      const videoUrl    = data.videoUrl    !== undefined ? data.videoUrl                   : existing.video_url;
      // Only owner can change status, admin can always change
      const status      = (isAdmin || data.status === 'sold' || data.status === 'active' || data.status === 'archived')
                          ? (data.status || existing.status)
                          : existing.status;

      await client.query(
        `UPDATE listings SET title=$1, description=$2, price=$3, location=$4, region=$5,
         video_url=$6, status=$7 WHERE id=$8`,
        [title, description, price, location, region, videoUrl, status, listingId]
      );

      if (data.specs) {
        await client.query(
          `INSERT INTO listing_specs (listing_id, brand, model, year, engine_hours, power_hp, weight_kg, fuel_type, transmission, extra_specs)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           ON CONFLICT (listing_id) DO UPDATE SET
           brand=$2, model=$3, year=$4, engine_hours=$5, power_hp=$6, weight_kg=$7,
           fuel_type=$8, transmission=$9, extra_specs=$10`,
          [listingId, data.specs.brand, data.specs.model, data.specs.year, data.specs.engineHours,
           data.specs.powerHp, data.specs.weightKg, data.specs.fuelType, data.specs.transmission,
           JSON.stringify(data.specs.extra || {})]
        );
      }

      if (data.checklist) {
        await client.query(
          `INSERT INTO condition_checklist
           (listing_id, engine_condition, hydraulics_condition, wear_level, has_defects,
            defects_description, has_service_history, service_notes, tires_condition,
            body_condition, electrics_condition)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
           ON CONFLICT (listing_id) DO UPDATE SET
           engine_condition=$2, hydraulics_condition=$3, wear_level=$4, has_defects=$5,
           defects_description=$6, has_service_history=$7, service_notes=$8,
           tires_condition=$9, body_condition=$10, electrics_condition=$11`,
          [listingId, data.checklist.engineCondition, data.checklist.hydraulicsCondition,
           data.checklist.wearLevel, data.checklist.hasDefects, data.checklist.defectsDescription,
           data.checklist.hasServiceHistory, data.checklist.serviceNotes, data.checklist.tiresCondition,
           data.checklist.bodyCondition, data.checklist.electricsCondition]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async delete(listingId, userId, isAdmin) {
    const listing = await pool.query('SELECT user_id FROM listings WHERE id = $1', [listingId]);
    if (!listing.rows[0]) throw Object.assign(new Error('Объявление не найдено'), { status: 404 });
    if (!isAdmin && listing.rows[0].user_id !== userId) {
      throw Object.assign(new Error('Нет прав'), { status: 403 });
    }
    await pool.query('DELETE FROM listings WHERE id = $1', [listingId]);
  }

  async addImages(listingId, userId, isAdmin, files) {
    const listing = await pool.query('SELECT user_id FROM listings WHERE id = $1', [listingId]);
    if (!listing.rows[0]) throw Object.assign(new Error('Не найдено'), { status: 404 });
    if (!isAdmin && listing.rows[0].user_id !== userId) {
      throw Object.assign(new Error('Нет прав'), { status: 403 });
    }

    const existingCount = await pool.query(
      'SELECT COUNT(*) FROM listing_images WHERE listing_id = $1', [listingId]
    );
    if (parseInt(existingCount.rows[0].count) + files.length > 10) {
      throw Object.assign(new Error('Максимум 10 фото'), { status: 400 });
    }

    const hasMain = await pool.query(
      'SELECT id FROM listing_images WHERE listing_id = $1 AND is_main = TRUE', [listingId]
    );

    const results = [];
    for (let i = 0; i < files.length; i++) {
      const isMain = hasMain.rows.length === 0 && i === 0;
      const url = `/uploads/${files[i].filename}`;
      const r = await pool.query(
        `INSERT INTO listing_images (listing_id, url, filename, is_main, sort_order)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [listingId, url, files[i].filename, isMain, parseInt(existingCount.rows[0].count) + i]
      );
      results.push(r.rows[0]);
    }
    return results;
  }

  async deleteImage(imageId, userId, isAdmin) {
    const img = await pool.query(
      `SELECT li.*, l.user_id FROM listing_images li
       JOIN listings l ON l.id = li.listing_id WHERE li.id = $1`, [imageId]
    );
    if (!img.rows[0]) throw Object.assign(new Error('Не найдено'), { status: 404 });
    if (!isAdmin && img.rows[0].user_id !== userId) {
      throw Object.assign(new Error('Нет прав'), { status: 403 });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM listing_images WHERE id = $1', [imageId]);

      // Fix #1 + #10: use CTE in a transaction to atomically set new main image
      if (img.rows[0].is_main) {
        await client.query(
          `UPDATE listing_images SET is_main = TRUE
           WHERE id = (
             SELECT id FROM listing_images
             WHERE listing_id = $1
             ORDER BY sort_order ASC
             LIMIT 1
           )`,
          [img.rows[0].listing_id]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return img.rows[0].filename;
  }

  async getUserListings(userId, page = 1, limit = 20) {
    page  = Math.max(1, parseInt(page) || 1);
    limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(limit) || 20));
    const offset = (page - 1) * limit;

    const [rows, countResult] = await Promise.all([
      pool.query(
        `SELECT l.*, c.name as category_name, c.slug as category_slug,
          (SELECT url FROM listing_images WHERE listing_id = l.id AND is_main = TRUE LIMIT 1) as main_image
         FROM listings l JOIN categories c ON l.category_id = c.id
         WHERE l.user_id = $1 ORDER BY l.created_at DESC LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      ),
      pool.query('SELECT COUNT(*) FROM listings WHERE user_id = $1', [userId])
    ]);

    const total = parseInt(countResult.rows[0].count);
    return {
      listings: rows.rows,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit)
    };
  }
}

module.exports = new ListingService();
