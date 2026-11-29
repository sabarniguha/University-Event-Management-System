const router = require('express').Router();
const c = require('../controllers/recapController');
const { authenticate, optionalAuth } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.get('/recent', c.recent);
router.get('/event/:eventId', optionalAuth, c.get);
router.put('/event/:eventId', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.save);
router.delete('/event/:eventId', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.remove);

module.exports = router;
