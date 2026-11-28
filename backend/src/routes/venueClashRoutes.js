const router = require('express').Router();
const c = require('../controllers/venueClashController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.get('/', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.check);

module.exports = router;
