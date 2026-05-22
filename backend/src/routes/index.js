const express = require('express');
const router = express.Router();

const { authenticate, optionalAuth, requireAdmin, requireUser } = require('../middleware/auth');
const upload = require('../middleware/upload');

const auth     = require('../controllers/authController');
const listings = require('../controllers/listingController');
const features = require('../controllers/featureController');
const admin    = require('../controllers/adminController');

// ── Auth ──────────────────────────────────────────────
router.post('/auth/register',              auth.register);
router.post('/auth/login',                 auth.login);
router.post('/auth/refresh',               auth.refresh);
router.post('/auth/logout',                auth.logout);
router.get('/auth/me',                     authenticate, auth.me);
router.get('/auth/verify-email',           auth.verifyEmail);
router.post('/auth/resend-verification',   authenticate, auth.resendVerification);

// ── Categories ────────────────────────────────────────
router.get('/categories', listings.getCategories);

// ── Listings ──────────────────────────────────────────
// Fix #7: specific routes BEFORE parameterised :id routes
router.get('/listings/my',        authenticate, requireUser, listings.getMyListings);
router.get('/listings/favorites', authenticate, requireUser, listings.getFavorites);

router.get('/listings',           optionalAuth, listings.getAll);
router.get('/listings/:id',       optionalAuth, listings.getById);
router.post('/listings',          authenticate, requireUser, listings.create);
router.put('/listings/:id',       authenticate, requireUser, listings.update);
router.delete('/listings/:id',    authenticate, requireUser, listings.remove);

// Images
router.post('/listings/:id/images',      authenticate, requireUser, upload.array('images', 10), listings.uploadImages);
router.delete('/listings/images/:imageId', authenticate, requireUser, listings.deleteImage);

// Favorites
router.post('/listings/:id/favorite', authenticate, requireUser, listings.toggleFavorite);

// ── Price Calculator ──────────────────────────────────
router.get('/prices/fair',           features.getFairPrice);
router.get('/prices/category/:slug', features.getPricesByCategory);
router.get('/prices/dynamics',       features.getPriceDynamics);

// ── Advisor ───────────────────────────────────────────
router.get('/advisor/recommend', features.getRecommendations);
router.get('/advisor/tasks',     features.getTaskTypes);

// ── Subscriptions ─────────────────────────────────────
// Fix #5: subscriptions require auth to prevent email bombing
router.post('/subscriptions',       authenticate, requireUser, features.subscribe);
router.delete('/subscriptions/:id', authenticate, features.unsubscribe);
router.get('/subscriptions/my',     authenticate, requireUser, features.getUserSubscriptions);

// ── Admin ─────────────────────────────────────────────
router.get('/admin/stats',                     authenticate, requireAdmin, admin.getStats);
router.get('/admin/users',                     authenticate, requireAdmin, admin.getUsers);
router.patch('/admin/users/:id/toggle',        authenticate, requireAdmin, admin.toggleUserStatus);
router.get('/admin/listings',                  authenticate, requireAdmin, admin.getListings);
router.patch('/admin/listings/:id/status',     authenticate, requireAdmin, admin.moderateListing);
router.patch('/admin/listings/:id/featured',   authenticate, requireAdmin, admin.toggleFeatured);

module.exports = router;
