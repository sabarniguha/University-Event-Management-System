const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/lostFoundController');
const { authenticate } = require('../middleware/authMiddleware');

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many actions. Please try again later.' } });

router.use(authenticate);
router.get('/event/:eventId', c.list);
router.post('/event/:eventId', limiter, c.post);
router.post('/:id/respond', limiter, c.respond);
router.patch('/:id/resolve', c.resolve);
router.delete('/:id', c.remove);

module.exports = router;
