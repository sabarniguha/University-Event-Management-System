const router = require('express').Router();
const c = require('../controllers/scheduleChangeController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.get('/event/:eventId', c.forEvent);
router.post('/event/:eventId/free-cancel', requireRole('STUDENT'), c.freeCancel);

module.exports = router;
