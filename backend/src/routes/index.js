const express = require('express');
const router  = express.Router();

const { authenticate, optionalAuth, requireAdmin, requireUser } = require('../middleware/auth');
const { upload, uploadVideo } = require('../middleware/upload');  // Fix 1: destructure both

const auth         = require('../controllers/authController');
const listings     = require('../controllers/listingController');
const features     = require('../controllers/featureController');
const admin        = require('../controllers/adminController');
const transactions = require('../controllers/transactionController');  // Fix 1
const ratings      = require('../controllers/ratingController');
const profile      = require('../controllers/profileController');       // Fix 1

// ── Auth ──────────────────────────────────────────────
router.post('/auth/register',            auth.register);
router.post('/auth/login',               auth.login);
router.post('/auth/refresh',             auth.refresh);
router.post('/auth/logout',              auth.logout);
router.get('/auth/me',                   authenticate, auth.me);
router.post('/auth/resend-verification', authenticate, auth.resendVerification);

// ── Categories ────────────────────────────────────────
router.get('/categories', listings.getCategories);

// ── Listings — specific routes BEFORE :id ─────────────
router.get('/listings/my',        authenticate, requireUser, listings.getMyListings);
router.get('/listings/favorites', authenticate, requireUser, listings.getFavorites);

router.get('/listings',        optionalAuth, listings.getAll);
router.get('/listings/:id',    optionalAuth, listings.getById);
router.post('/listings',       authenticate, requireUser, listings.create);
router.put('/listings/:id',    authenticate, requireUser, listings.update);
router.delete('/listings/:id', authenticate, requireUser, listings.remove);

// Images
router.post('/listings/:id/images',          authenticate, requireUser, upload.array('images', 10), listings.uploadImages);
router.delete('/listings/images/:imageId',   authenticate, requireUser, listings.deleteImage);
router.put('/listings/:id/images/reorder',   authenticate, requireUser, listings.reorderImages);

// Video
router.post('/listings/:id/video',   authenticate, requireUser, uploadVideo.single('video'), listings.uploadVideo);
router.delete('/listings/:id/video', authenticate, requireUser, listings.deleteVideo);

// Favorites
router.post('/listings/:id/favorite', authenticate, requireUser, listings.toggleFavorite);

// ── Prices ────────────────────────────────────────────
router.get('/prices/fair',           features.getFairPrice);
router.get('/prices/category/:slug', features.getPricesByCategory);
router.get('/prices/dynamics',       features.getPriceDynamics);

// ── Advisor ───────────────────────────────────────────
router.get('/advisor/recommend', features.getRecommendations);
router.get('/advisor/tasks',     features.getTaskTypes);

// ── Subscriptions ─────────────────────────────────────
router.post('/subscriptions',       authenticate, requireUser, features.subscribe);
router.delete('/subscriptions/:id', authenticate,              features.unsubscribe);
router.get('/subscriptions/my',     authenticate, requireUser, features.getUserSubscriptions);

// ── Profile
router.put('/profile',          authenticate, requireUser, profile.updateProfile);
router.post('/profile/password', authenticate, requireUser, profile.changePassword);

// ── Profile contact settings ──────────────────────────
router.put('/profile/contact-settings', authenticate, requireUser, async (req, res) => {
  try {
    const { showPhone, showEmail } = req.body;
    await require('../config/db').query(
      'UPDATE users SET show_phone=$1, show_email=$2 WHERE id=$3',
      [showPhone ?? true, showEmail ?? false, req.user.id]
    );
    res.json({ showPhone: showPhone ?? true, showEmail: showEmail ?? false });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ── Transactions ──────────────────────────────────────
router.post('/transactions/mark-sold', authenticate, requireUser, transactions.markSold);
router.get('/transactions/my-sales',   authenticate, requireUser, transactions.getMySales);

// ── Ratings ───────────────────────────────────────────
router.post('/ratings',                 authenticate, requireUser, ratings.submitRating);
router.get('/ratings/seller/:sellerId', ratings.getSellerRating);

// ── Admin ─────────────────────────────────────────────
router.get('/admin/stats',                   authenticate, requireAdmin, admin.getStats);
router.get('/admin/users',                   authenticate, requireAdmin, admin.getUsers);
router.patch('/admin/users/:id/toggle',      authenticate, requireAdmin, admin.toggleUserStatus);
router.get('/admin/listings',                authenticate, requireAdmin, admin.getListings);
router.patch('/admin/listings/:id/status',   authenticate, requireAdmin, admin.moderateListing);
router.patch('/admin/listings/:id/featured', authenticate, requireAdmin, admin.toggleFeatured);

module.exports = router;
