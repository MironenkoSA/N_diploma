const pool = require('../config/db');
const xss  = require('xss');
const path = require('path');
const fs   = require('fs');

const MAX_LIMIT = 100;

const xssOptions = { whiteList: {}, stripIgnoreTag: true, stripIgnoreTagBody: ['script','style'] };

class ListingService {

  sanitize(str) {
    if (!str) return str;
    return xss(str.trim(), xssOptions)
      .replace(/javascript\s*:/gi, '')
      .replace(/data\s*:/gi, '');
  }

  // ── GET ALL (public feed) ─────────────────────────────
  async getAll({ page=1, limit=20, category, minPrice, maxPrice, brand, region, search, sort='newest', userId }) {
    page  = Math.max(1, parseInt(page)  || 1);
    limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(limit) || 20));
    const offset = (page - 1) * limit;

    const params = [];
    const conds  = ["l.status = 'active'"];

    if (category) { params.push(category);              conds.push(`c.slug = $${params.length}`); }
    if (minPrice) { params.push(parseFloat(minPrice));  conds.push(`l.price >= $${params.length}`); }
    if (maxPrice) { params.push(parseFloat(maxPrice));  conds.push(`l.price <= $${params.length}`); }
    if (brand)    { params.push(`%${brand}%`);          conds.push(`ls.brand ILIKE $${params.length}`); }
    if (region)   { params.push(`%${region}%`);         conds.push(`l.region ILIKE $${params.length}`); }
    if (search)   { params.push(search);                conds.push(`to_tsvector('russian', l.title || ' ' || l.description) @@ plainto_tsquery('russian', $${params.length})`); }

    const where   = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
    const sortMap = { newest:'l.created_at DESC', oldest:'l.created_at ASC', price_asc:'l.price ASC', price_desc:'l.price DESC' };
    const orderBy = sortMap[sort] || sortMap.newest;

    const filterCount = params.length;
    params.push(limit, offset);
    if (userId) params.push(userId);

    const favIdx = userId ? filterCount + 3 : null;

    const query = `
      SELECT l.id, l.title, l.price, l.location, l.region, l.views_count,
             l.created_at, l.is_featured,
             c.name as category_name, c.slug as category_slug,
             u.name as seller_name,
             ls.brand, ls.model, ls.year, ls.engine_hours, ls.power_hp,
             (SELECT url FROM listing_images WHERE listing_id = l.id AND is_main = TRUE LIMIT 1) as main_image,
             cc.overall_score, cc.engine_condition
             ${userId ? `, EXISTS(SELECT 1 FROM favorites WHERE user_id = $${favIdx} AND listing_id = l.id) as is_favorite` : ''}
      FROM listings l
      JOIN categories c ON l.category_id = c.id
      JOIN users u ON l.user_id = u.id
      LEFT JOIN listing_specs ls ON ls.listing_id = l.id
      LEFT JOIN condition_checklist cc ON cc.listing_id = l.id
      ${where}
      ORDER BY l.is_featured DESC, ${orderBy}
      LIMIT $${filterCount+1} OFFSET $${filterCount+2}`;

    const countQuery = `
      SELECT COUNT(*) FROM listings l
      JOIN categories c ON l.category_id = c.id
      LEFT JOIN listing_specs ls ON ls.listing_id = l.id
      ${where}`;

    const [rows, cnt] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, filterCount))
    ]);

    return {
      listings: rows.rows,
      total:    parseInt(cnt.rows[0].count),
      page, limit,
      pages: Math.ceil(parseInt(cnt.rows[0].count) / limit)
    };
  }

  // ── GET BY ID ─────────────────────────────────────────
  async getById(id, userId = null) {
    const result = await pool.query(
      `SELECT l.*,
              c.name as category_name, c.slug as category_slug,
              u.name as seller_name, u.id as seller_id, u.created_at as seller_since,
              u.phone as seller_phone_raw,
              u.email as seller_email_raw
              ${userId ? ', EXISTS(SELECT 1 FROM favorites WHERE user_id = $2 AND listing_id = l.id) as is_favorite' : ''}
       FROM listings l
       JOIN categories c ON l.category_id = c.id
       JOIN users u ON l.user_id = u.id
       WHERE l.id = $1`,
      userId ? [id, userId] : [id]
    );

    if (!result.rows[0]) return null;
    const listing = result.rows[0];

    const [specs, images, checklist] = await Promise.all([
      pool.query('SELECT * FROM listing_specs WHERE listing_id = $1', [id]),
      pool.query('SELECT * FROM listing_images WHERE listing_id = $1 ORDER BY is_main DESC, sort_order ASC', [id]),
      pool.query('SELECT * FROM condition_checklist WHERE listing_id = $1', [id])
    ]);

    listing.specs     = specs.rows[0]     || null;
    listing.images    = images.rows;
    listing.checklist = checklist.rows[0] || null;
    // Apply contact visibility in JS (resilient if DB columns missing)
    listing.seller_phone = listing.show_phone !== false ? listing.seller_phone_raw : null;
    listing.seller_email = listing.show_email === true  ? listing.seller_email_raw : null;
    delete listing.seller_phone_raw;
    delete listing.seller_email_raw;

    await pool.query('UPDATE listings SET views_count = views_count + 1 WHERE id = $1', [id]);
    return listing;
  }

  // ── CREATE ────────────────────────────────────────────
  async create(userId, data) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { title, description, price, location, region, categoryId, specs, checklist } = data;

      const r = await client.query(
        `INSERT INTO listings (user_id, category_id, title, description, price, location, region)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [userId, categoryId,
         this.sanitize(title), this.sanitize(description),
         price, this.sanitize(location), this.sanitize(region)]
      );
      const listingId = r.rows[0].id;

      if (specs) {
        await client.query(
          `INSERT INTO listing_specs (listing_id, brand, model, year, engine_hours, power_hp, weight_kg, fuel_type, transmission, extra_specs)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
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
          'INSERT INTO price_history (listing_id, brand, model, price, year) VALUES ($1,$2,$3,$4,$5)',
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

  // ── UPDATE (partial — all fields optional) ────────────
  async update(listingId, userId, isAdmin, data) {
    const row = await pool.query(
      'SELECT user_id, title, description, price, location, region, status FROM listings WHERE id = $1',
      [listingId]
    );
    if (!row.rows[0]) throw Object.assign(new Error('Не найдено'), { status: 404 });
    if (!isAdmin && row.rows[0].user_id !== userId)
      throw Object.assign(new Error('Нет прав'), { status: 403 });

    const e = row.rows[0];
    const title       = data.title       !== undefined ? this.sanitize(data.title)       : e.title;
    const description = data.description !== undefined ? this.sanitize(data.description) : e.description;
    const price       = data.price       !== undefined ? data.price                      : e.price;
    const location    = data.location    !== undefined ? this.sanitize(data.location)    : e.location;
    const region      = data.region      !== undefined ? this.sanitize(data.region)      : e.region;
    const validSt     = ['active','sold','archived','moderation'];
    const status      = (data.status && validSt.includes(data.status)) ? data.status : e.status;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'UPDATE listings SET title=$1, description=$2, price=$3, location=$4, region=$5, status=$6 WHERE id=$7',
        [title, description, price, location, region, status, listingId]
      );

      if (data.specs) {
        await client.query(
          `INSERT INTO listing_specs (listing_id, brand, model, year, engine_hours, power_hp, weight_kg, fuel_type, transmission, extra_specs)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           ON CONFLICT (listing_id) DO UPDATE SET
           brand=$2, model=$3, year=$4, engine_hours=$5, power_hp=$6,
           weight_kg=$7, fuel_type=$8, transmission=$9, extra_specs=$10`,
          [listingId, data.specs.brand, data.specs.model, data.specs.year,
           data.specs.engineHours, data.specs.powerHp, data.specs.weightKg,
           data.specs.fuelType, data.specs.transmission,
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
           data.checklist.hasServiceHistory, data.checklist.serviceNotes,
           data.checklist.tiresCondition, data.checklist.bodyCondition,
           data.checklist.electricsCondition]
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

  // ── DELETE ────────────────────────────────────────────
  async delete(listingId, userId, isAdmin) {
    const row = await pool.query(
      'SELECT user_id, video_filename FROM listings WHERE id = $1', [listingId]
    );
    if (!row.rows[0]) throw Object.assign(new Error('Не найдено'), { status: 404 });
    if (!isAdmin && row.rows[0].user_id !== userId)
      throw Object.assign(new Error('Нет прав'), { status: 403 });

    const UPLOAD_DIR = process.env.UPLOAD_DIR || '/uploads';

    // Delete video from disk
    if (row.rows[0].video_filename) {
      const vp = path.join(UPLOAD_DIR, row.rows[0].video_filename);
      if (fs.existsSync(vp)) try { fs.unlinkSync(vp); } catch {}
    }

    // Delete all photos from disk
    const imgs = await pool.query('SELECT filename FROM listing_images WHERE listing_id = $1', [listingId]);
    imgs.rows.forEach(img => {
      if (img.filename) {
        const ip = path.join(UPLOAD_DIR, img.filename);
        if (fs.existsSync(ip)) try { fs.unlinkSync(ip); } catch {}
      }
    });

    await pool.query('DELETE FROM listings WHERE id = $1', [listingId]);
  }

  // ── IMAGES ────────────────────────────────────────────
  async addImages(listingId, userId, isAdmin, files) {
    const row = await pool.query('SELECT user_id FROM listings WHERE id = $1', [listingId]);
    if (!row.rows[0]) throw Object.assign(new Error('Не найдено'), { status: 404 });
    if (!isAdmin && row.rows[0].user_id !== userId)
      throw Object.assign(new Error('Нет прав'), { status: 403 });

    const cnt = await pool.query('SELECT COUNT(*) FROM listing_images WHERE listing_id = $1', [listingId]);
    if (parseInt(cnt.rows[0].count) + files.length > 10)
      throw Object.assign(new Error('Максимум 10 фото'), { status: 400 });

    const hasMain = await pool.query(
      'SELECT id FROM listing_images WHERE listing_id = $1 AND is_main = TRUE', [listingId]
    );

    const UPLOAD_DIR = process.env.UPLOAD_DIR || '/uploads';
    const results = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      let filename = file.filename;

      // Convert HEIF/HEIC → JPEG
      const isHeif = /\.(heif|heic)$/i.test(file.originalname) ||
                     /image\/(heic|heif)/.test(file.mimetype || '');
      if (isHeif) {
        try {
          const sharp = require('sharp');
          const src  = path.join(UPLOAD_DIR, file.filename);
          const dest = path.join(UPLOAD_DIR, file.filename.replace(/\.(heic|heif)$/i, '.jpg'));
          await sharp(src).jpeg({ quality: 88 }).toFile(dest);
          fs.unlinkSync(src);
          filename = path.basename(dest);
        } catch { /* keep original on failure */ }
      }

      const isMain = hasMain.rows.length === 0 && i === 0;
      const r = await pool.query(
        `INSERT INTO listing_images (listing_id, url, filename, is_main, sort_order)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [listingId, `/uploads/${filename}`, filename, isMain, parseInt(cnt.rows[0].count) + i]
      );
      results.push(r.rows[0]);
    }
    return results;
  }

  // Fix #5: deleteImage — use subquery, not ORDER BY LIMIT on UPDATE (invalid in PostgreSQL)
  async deleteImage(imageId, userId, isAdmin) {
    const img = await pool.query(
      `SELECT li.*, l.user_id FROM listing_images li
       JOIN listings l ON l.id = li.listing_id WHERE li.id = $1`, [imageId]
    );
    if (!img.rows[0]) throw Object.assign(new Error('Не найдено'), { status: 404 });
    if (!isAdmin && img.rows[0].user_id !== userId)
      throw Object.assign(new Error('Нет прав'), { status: 403 });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM listing_images WHERE id = $1', [imageId]);

      // Fix: subquery instead of ORDER BY LIMIT on UPDATE
      if (img.rows[0].is_main) {
        await client.query(
          `UPDATE listing_images SET is_main = TRUE
           WHERE id = (
             SELECT id FROM listing_images
             WHERE listing_id = $1
             ORDER BY sort_order ASC LIMIT 1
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

    // Delete file from disk
    const UPLOAD_DIR = process.env.UPLOAD_DIR || '/uploads';
    if (img.rows[0].filename) {
      const fp = path.join(UPLOAD_DIR, img.rows[0].filename);
      if (fs.existsSync(fp)) try { fs.unlinkSync(fp); } catch {}
    }
    return img.rows[0].filename;
  }

  // ── REORDER IMAGES ────────────────────────────────────
  async reorderImages(listingId, userId, isAdmin, orderedIds) {
    const row = await pool.query('SELECT user_id FROM listings WHERE id = $1', [listingId]);
    if (!row.rows[0]) throw Object.assign(new Error('Не найдено'), { status: 404 });
    if (!isAdmin && row.rows[0].user_id !== userId)
      throw Object.assign(new Error('Нет прав'), { status: 403 });

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (let i = 0; i < orderedIds.length; i++) {
        await client.query(
          'UPDATE listing_images SET sort_order=$1, is_main=$2 WHERE id=$3 AND listing_id=$4',
          [i, i === 0, orderedIds[i], listingId]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    const updated = await pool.query(
      'SELECT * FROM listing_images WHERE listing_id = $1 ORDER BY sort_order ASC', [listingId]
    );
    return updated.rows;
  }

  // ── VIDEO ─────────────────────────────────────────────
  async uploadVideo(listingId, userId, isAdmin, file) {
    const row = await pool.query(
      'SELECT user_id, video_filename FROM listings WHERE id = $1', [listingId]
    );
    if (!row.rows[0]) throw Object.assign(new Error('Не найдено'), { status: 404 });
    if (!isAdmin && row.rows[0].user_id !== userId)
      throw Object.assign(new Error('Нет прав'), { status: 403 });

    const UPLOAD_DIR = process.env.UPLOAD_DIR || '/uploads';
    const old = row.rows[0].video_filename;
    if (old) {
      const op = path.join(UPLOAD_DIR, old);
      if (fs.existsSync(op)) try { fs.unlinkSync(op); } catch {}
    }

    await pool.query('UPDATE listings SET video_filename=$1 WHERE id=$2', [file.filename, listingId]);
    return { filename: file.filename, url: `/uploads/${file.filename}` };
  }

  async deleteVideo(listingId, userId, isAdmin) {
    const row = await pool.query(
      'SELECT user_id, video_filename FROM listings WHERE id = $1', [listingId]
    );
    if (!row.rows[0]) throw Object.assign(new Error('Не найдено'), { status: 404 });
    if (!isAdmin && row.rows[0].user_id !== userId)
      throw Object.assign(new Error('Нет прав'), { status: 403 });
    if (!row.rows[0].video_filename)
      throw Object.assign(new Error('Видео не найдено'), { status: 404 });

    const UPLOAD_DIR = process.env.UPLOAD_DIR || '/uploads';
    const fp = path.join(UPLOAD_DIR, row.rows[0].video_filename);
    if (fs.existsSync(fp)) try { fs.unlinkSync(fp); } catch {}

    await pool.query('UPDATE listings SET video_filename = NULL WHERE id = $1', [listingId]);
  }

  // ── MY LISTINGS (paginated) ───────────────────────────
  async getUserListings(userId, page = 1, limit = 20) {
    page  = Math.max(1, parseInt(page)  || 1);
    limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(limit) || 20));
    const offset = (page - 1) * limit;

    const [rows, cnt] = await Promise.all([
      pool.query(
        `SELECT l.*, c.name as category_name, c.slug as category_slug,
                (SELECT url FROM listing_images WHERE listing_id = l.id AND is_main = TRUE LIMIT 1) as main_image
         FROM listings l
         JOIN categories c ON l.category_id = c.id
         WHERE l.user_id = $1
         ORDER BY l.created_at DESC LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      ),
      pool.query('SELECT COUNT(*) FROM listings WHERE user_id = $1', [userId])
    ]);

    const total = parseInt(cnt.rows[0].count);
    return { listings: rows.rows, total, page, limit, pages: Math.ceil(total / limit) };
  }
}

module.exports = new ListingService();
