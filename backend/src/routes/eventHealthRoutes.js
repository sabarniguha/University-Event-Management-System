const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/eventHealthController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.post('/check', authenticate, requireRole('ORGANIZER', 'ADMIN'),
  rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many checks. Please wait a minute.' } }), c.run);

module.exports = router;
