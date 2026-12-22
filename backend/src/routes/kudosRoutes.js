const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/kudosController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many attempts. Please try again later.' } });

router.use(authenticate, requireRole('STUDENT'));
router.get('/me', c.mine);
router.get('/event/:eventId', c.forEvent);
router.post('/', limiter, c.give);

module.exports = router;
