const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/rideController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many ride actions. Please try again later.' } });

router.use(authenticate, requireRole('STUDENT'));
router.get('/event/:eventId', c.list);
router.post('/event/:eventId', limiter, c.post);
router.post('/:id/request', limiter, c.request);
router.patch('/requests/:id', c.answer);
router.delete('/requests/:id', c.withdrawRequest);
router.delete('/:id', c.cancelPost);

module.exports = router;
