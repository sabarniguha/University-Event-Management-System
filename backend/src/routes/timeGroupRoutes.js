const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/timeGroupController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many attempts. Please try again later.' } });

router.use(authenticate, requireRole('STUDENT'));
router.get('/', c.list);
router.post('/', limiter, c.create);
router.post('/join', limiter, c.join);
router.get('/:id/fits', c.fits);
router.delete('/:id/leave', c.leave);

module.exports = router;
