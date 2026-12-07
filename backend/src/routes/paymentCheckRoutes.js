const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/paymentCheckController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const limiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many checks. Please wait a few minutes.' } });

router.get('/attempted', authenticate, requireRole('STUDENT'), limiter, c.attempted);
router.get('/attempted-all', authenticate, requireRole('ORGANIZER', 'ADMIN'), limiter, c.attemptedAll);
router.post('/:id', authenticate, requireRole('STUDENT', 'ADMIN'), limiter, c.check);

module.exports = router;
