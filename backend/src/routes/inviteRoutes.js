const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/inviteController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const inviteLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'You have sent a lot of invites. Please try again later.' } });

router.use(authenticate, requireRole('STUDENT'));
router.get('/event/:eventId', c.forEvent);
router.post('/event/:eventId', inviteLimiter, c.invite);

module.exports = router;
