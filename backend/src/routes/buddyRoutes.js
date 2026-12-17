const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/buddyController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many buddy requests. Please try again later.' } });

router.use(authenticate, requireRole('STUDENT'));
router.get('/event/:eventId', c.status);
router.post('/event/:eventId', limiter, c.join);
router.delete('/event/:eventId', limiter, c.leave);

module.exports = router;
