const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/pollController');
const { authenticate, optionalAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const voteLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many votes. Please wait a moment.' } });

router.get('/event/:eventId', optionalAuth, c.list);
router.post('/event/:eventId', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.create);
router.post('/:id/vote', authenticate, requireRole('STUDENT'), voteLimiter, c.vote);
router.patch('/:id', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.setOpen);
router.delete('/:id', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.remove);

module.exports = router;
