const router = require('express').Router();
const c = require('../controllers/plannerController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.get('/best-time', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.bestTime);

module.exports = router;
