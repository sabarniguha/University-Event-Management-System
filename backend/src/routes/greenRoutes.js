const router = require('express').Router();
const c = require('../controllers/greenController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.get('/public/:eventId', c.publicView);
router.get('/campus', c.campus);
router.get('/event/:eventId', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.get);
router.put('/event/:eventId', authenticate, requireRole('ORGANIZER', 'ADMIN'), c.save);

module.exports = router;
