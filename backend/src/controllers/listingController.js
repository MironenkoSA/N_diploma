const { body, param, query } = require('express-validator');
const { validate } = require('../middleware/validate');
const listingService = require('../services/listingService');
const notificationService = require('../services/notificationService');
const pool = require('../config/db');
const fs = require('fs');
const path = require('path');

const listingValidation = [
  body('title').trim().isLength({ min: 5, max: 500 }).withMessage('Заголовок 5–500 символов'),
  body('description').trim().isLength({ min: 20 }).withMessage('Описание минимум 20 символов'),
  body('price').isFloat({ min: 0 }).withMessage('Цена должна быть числом >= 0'),
  body('location').trim().notEmpty().withMessage('Укажите местоположение'),
  body('categoryId').isInt({ min: 1 }).withMessage('Укажите категорию'),
  body('videoUrl').optional({ nullable: true }).isURL().withMessage('Неверный формат URL видео'),
];

const getAll = async (req, res) => {
  try {
    const userId = req.user?.id || null;
    const result = await listingService.getAll({ ...req.query, userId });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getById = async (req, res) => {
  try {
    const listing = await listingService.getById(req.params.id, req.user?.id);
    if (!listing) return res.status(404).json({ error: 'Объявление не найдено' });
    res.json(listing);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const create = [
  ...listingValidation, validate,
  async (req, res) => {
    try {
      const listingId = await listingService.create(req.user.id, req.body);
      // Fetch created listing for notifications
      const listing = await pool.query('SELECT * FROM listings WHERE id = $1', [listingId]);
      if (listing.rows[0]) {
        notificationService.notifySubscribers(listing.rows[0]).catch(() => {});
      }
      res.status(201).json({ id: listingId });
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }
];

const update = [
  ...listingValidation, validate,
  async (req, res) => {
    try {
      await listingService.update(
        req.params.id, req.user.id,
        req.user.role_name === 'admin', req.body
      );
      res.json({ message: 'Объявление обновлено' });
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }
];

const remove = async (req, res) => {
  try {
    await listingService.delete(
      req.params.id, req.user.id, req.user.role_name === 'admin'
    );
    res.json({ message: 'Объявление удалено' });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

const uploadImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'Файлы не переданы' });
    }
    const images = await listingService.addImages(
      req.params.id, req.user.id,
      req.user.role_name === 'admin', req.files
    );
    res.status(201).json(images);
  } catch (err) {
    // Cleanup uploaded files on error
    if (req.files) {
      req.files.forEach(f => {
        try { fs.unlinkSync(f.path); } catch {}
      });
    }
    res.status(err.status || 500).json({ error: err.message });
  }
};

const deleteImage = async (req, res) => {
  try {
    const filename = await listingService.deleteImage(
      req.params.imageId, req.user.id, req.user.role_name === 'admin'
    );
    // Delete file from disk
    try {
      const filePath = path.join(process.env.UPLOAD_DIR || '/uploads', filename);
      fs.unlinkSync(filePath);
    } catch {}
    res.json({ message: 'Изображение удалено' });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

const getMyListings = async (req, res) => {
  try {
    const listings = await listingService.getUserListings(req.user.id, req.query.page, req.query.limit);
    res.json(listings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const toggleFavorite = async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await pool.query(
      'SELECT id FROM favorites WHERE user_id = $1 AND listing_id = $2',
      [req.user.id, id]
    );
    if (existing.rows[0]) {
      await pool.query('DELETE FROM favorites WHERE user_id = $1 AND listing_id = $2', [req.user.id, id]);
      return res.json({ favorited: false });
    }
    await pool.query('INSERT INTO favorites (user_id, listing_id) VALUES ($1,$2)', [req.user.id, id]);
    res.json({ favorited: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getFavorites = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT l.id, l.title, l.price, l.location, l.created_at,
        c.name as category_name, c.slug as category_slug,
        ls.brand, ls.model, ls.year,
        (SELECT url FROM listing_images WHERE listing_id = l.id AND is_main = TRUE LIMIT 1) as main_image
       FROM favorites f
       JOIN listings l ON l.id = f.listing_id
       JOIN categories c ON c.id = l.category_id
       LEFT JOIN listing_specs ls ON ls.listing_id = l.id
       WHERE f.user_id = $1 ORDER BY f.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getCategories = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, COUNT(l.id) as listings_count
       FROM categories c
       LEFT JOIN listings l ON l.category_id = c.id AND l.status = 'active'
       GROUP BY c.id ORDER BY c.sort_order`
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  getAll, getById, create, update, remove,
  uploadImages, deleteImage, getMyListings,
  toggleFavorite, getFavorites, getCategories
};
