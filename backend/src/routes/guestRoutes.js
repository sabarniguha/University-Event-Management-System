const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/guestController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many attempts. Please try again later.' } });

router.use(authenticate);
router.get('/event/:eventId', requireRole('STUDENT'), c.mine);
router.post('/event/:eventId', requireRole('STUDENT'), limiter, c.issue);
router.delete('/:id', requireRole('STUDENT'), c.cancel);
router.get('/event/:eventId/manage', requireRole('ORGANIZER', 'ADMIN'), c.manage);
router.put('/event/:eventId/config', requireRole('ORGANIZER', 'ADMIN'), c.saveConfig);
router.post('/event/:eventId/checkin', requireRole('ORGANIZER', 'ADMIN'), c.checkin);

module.exports = router;
