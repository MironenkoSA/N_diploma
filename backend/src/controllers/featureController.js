const priceService = require('../services/priceService');
const advisorService = require('../services/advisorService');
const notificationService = require('../services/notificationService');
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');

// Price controller
const getFairPrice = async (req, res) => {
  try {
    const { brand, model, year } = req.query;
    if (!brand || !model) {
      return res.status(400).json({ error: 'brand и model обязательны' });
    }
    const result = await priceService.getFairPrice(brand, model, year ? parseInt(year) : null);
    if (!result) {
      return res.status(404).json({ error: 'Недостаточно данных для расчёта' });
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getPricesByCategory = async (req, res) => {
  try {
    const result = await priceService.getPricesByCategory(req.params.slug);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getPriceDynamics = async (req, res) => {
  try {
    const { brand, model } = req.query;
    if (!brand || !model) return res.status(400).json({ error: 'brand и model обязательны' });
    const result = await priceService.getPriceDynamics(brand, model);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Advisor controller
const getRecommendations = async (req, res) => {
  try {
    const { budget, areaHa, tasks } = req.query;
    const taskList = tasks ? (Array.isArray(tasks) ? tasks : tasks.split(',')) : [];
    const result = await advisorService.recommend({
      budget: budget ? parseFloat(budget) : null,
      areaHa: areaHa ? parseFloat(areaHa) : null,
      tasks: taskList
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const getTaskTypes = (req, res) => {
  res.json(advisorService.getTaskTypes());
};

// Subscription controller
const subscribeValidation = [
  body('email').isEmail().normalizeEmail().withMessage('Неверный email'),
];

const subscribe = [
  ...subscribeValidation, validate,
  async (req, res) => {
    try {
      const sub = await notificationService.subscribe({
        userId: req.user?.id || null,
        ...req.body
      });
      res.status(201).json(sub);
    } catch (err) {
      res.status(err.status || 500).json({ error: err.message });
    }
  }
];

const unsubscribe = async (req, res) => {
  try {
    await notificationService.unsubscribe(req.params.id, req.user?.id);
    res.json({ message: 'Подписка отменена' });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
};

const getUserSubscriptions = async (req, res) => {
  try {
    const subs = await notificationService.getUserSubscriptions(req.user.id);
    res.json(subs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  getFairPrice, getPricesByCategory, getPriceDynamics,
  getRecommendations, getTaskTypes,
  subscribe, unsubscribe, getUserSubscriptions
};
