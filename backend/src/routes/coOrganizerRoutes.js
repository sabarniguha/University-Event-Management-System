const router = require('express').Router();
const c = require('../controllers/coOrganizerController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate, requireRole('ORGANIZER', 'ADMIN'));
router.get('/mine', c.mine);
router.get('/event/:eventId', c.list);
router.post('/event/:eventId', c.add);
router.delete('/event/:eventId/:userId', c.remove);

module.exports = router;
