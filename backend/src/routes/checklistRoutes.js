const router = require('express').Router();
const c = require('../controllers/checklistController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.get('/event/:eventId', c.get);
router.put('/event/:eventId', requireRole('ORGANIZER', 'ADMIN'), c.save);
router.post('/item/:id/tick', requireRole('STUDENT'), c.tick);

module.exports = router;
