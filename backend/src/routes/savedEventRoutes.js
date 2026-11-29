const router = require('express').Router();
const c = require('../controllers/savedEventController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.get('/calendar', c.calendar);
router.get('/', requireRole('STUDENT'), c.list);
router.get('/event/:eventId', requireRole('STUDENT'), c.status);
router.put('/event/:eventId', requireRole('STUDENT'), c.save);
router.delete('/event/:eventId', requireRole('STUDENT'), c.unsave);

module.exports = router;
