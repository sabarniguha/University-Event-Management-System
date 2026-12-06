const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/issueController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const sendLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 15, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'You have sent a lot of reports. Please try again in a while.' } });

router.use(authenticate);
router.post('/', sendLimiter, c.create);
router.get('/mine', c.mine);
router.get('/', requireRole('ADMIN'), c.list);
router.patch('/:id', requireRole('ADMIN'), c.update);

module.exports = router;
