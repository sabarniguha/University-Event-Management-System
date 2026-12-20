const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/referralController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const claimLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many attempts. Please try again later.' } });

router.use(authenticate, requireRole('STUDENT'));
router.get('/me', c.me);
router.get('/leaderboard', c.leaderboard);
router.post('/claim', claimLimiter, c.claim);

module.exports = router;
