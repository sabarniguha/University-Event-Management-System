const router = require('express').Router();
const c = require('../controllers/journalController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate, requireRole('STUDENT'));
router.get('/', c.all);
router.get('/event/:eventId', c.forEvent);
router.put('/event/:eventId', c.save);
router.delete('/event/:eventId', c.remove);

module.exports = router;
