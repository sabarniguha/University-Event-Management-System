const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/refundRequestController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const sendLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many refund requests. Please try again later.' } });

router.use(authenticate);
router.get('/mine', requireRole('STUDENT'), c.mine);
router.get('/event/:eventId', requireRole('STUDENT'), c.hold);
router.post('/', requireRole('STUDENT'), sendLimiter, c.create);
router.get('/', requireRole('ORGANIZER', 'ADMIN'), c.list);
router.patch('/:id', requireRole('ORGANIZER', 'ADMIN'), c.decide);

module.exports = router;
