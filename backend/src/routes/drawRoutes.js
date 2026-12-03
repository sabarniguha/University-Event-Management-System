const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/drawController');
const { authenticate, optionalAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const drawLimiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}` });

router.get('/mine', authenticate, requireRole('STUDENT'), c.mine);
router.get('/winners', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.winners);
router.get('/event/:eventId', optionalAuth, c.list);
router.post('/event/:eventId', authenticate, requireRole('ORGANIZER', 'ADMIN'), drawLimiter, c.draw);
router.delete('/:id', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.remove);

module.exports = router;
