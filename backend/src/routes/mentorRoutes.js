const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/mentorController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const limiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Too many attempts. Please try again later.' } });

router.use(authenticate);
router.get('/', c.directory);
router.get('/me', c.me);
router.put('/me', requireRole('STUDENT', 'ORGANIZER'), c.saveProfile);
router.post('/requests/:id/respond', requireRole('STUDENT', 'ORGANIZER'), c.respond);
router.post('/:userId/request', requireRole('STUDENT'), limiter, c.request);

module.exports = router;
