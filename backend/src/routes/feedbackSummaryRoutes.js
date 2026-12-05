const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/feedbackSummaryController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many summaries. Please try again later.' } });

router.get('/event/:eventId', authenticate, requireRole('ORGANIZER', 'ADMIN'), limiter, c.summary);

module.exports = router;
