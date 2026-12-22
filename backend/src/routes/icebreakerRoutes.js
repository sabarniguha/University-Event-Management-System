const router = require('express').Router();
const c = require('../controllers/icebreakerController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate, requireRole('STUDENT'));
router.get('/event/:eventId', c.forEvent);

module.exports = router;
