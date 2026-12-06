const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/calendarFeedController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

// Calendar apps poll this link every few hours; generous, but it stops guessing.
const feedLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false });

router.get('/link', authenticate, requireRole('STUDENT'), c.link);
router.get('/:token', feedLimiter, c.feed);

module.exports = router;
