const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/seatTransferController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const offerLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many seat offers. Please try again later.' } });

router.use(authenticate, requireRole('STUDENT'));
router.get('/mine', c.mine);
router.post('/', offerLimiter, c.offer);
router.patch('/:id', c.respond);
router.delete('/:id', c.withdraw);

module.exports = router;
