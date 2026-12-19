const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/judgingController');
const { authenticate, optionalAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

const scoreLimiter = rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => `u${req.user.id}`, message: { message: 'Slow down a little.' } });
const manage = [authenticate, requireRole('ORGANIZER', 'ADMIN')];

router.get('/event/:eventId/results', optionalAuth, c.results);
router.get('/mine', authenticate, c.mine);
router.get('/event/:eventId/sheet', authenticate, c.sheet);
router.put('/event/:eventId/score', authenticate, scoreLimiter, c.saveScore);
router.get('/event/:eventId/setup', ...manage, c.setup);
router.put('/event/:eventId/criteria', ...manage, c.saveCriteria);
router.post('/event/:eventId/judges', ...manage, c.addJudge);
router.delete('/event/:eventId/judges/:userId', ...manage, c.removeJudge);
router.patch('/event/:eventId/status', ...manage, c.setStatus);

module.exports = router;
