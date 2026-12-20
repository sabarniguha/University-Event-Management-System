const router = require('express').Router();
const c = require('../controllers/equipmentController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.get('/', requireRole('ORGANIZER', 'ADMIN'), c.catalogue);
router.post('/', requireRole('ADMIN'), c.create);
router.get('/requests', requireRole('ADMIN'), c.requests);
router.get('/event/:eventId', requireRole('ORGANIZER', 'ADMIN'), c.forEvent);
router.post('/event/:eventId', requireRole('ORGANIZER', 'ADMIN'), c.request);
router.delete('/bookings/:id', requireRole('ORGANIZER', 'ADMIN'), c.cancel);
router.patch('/bookings/:id/decide', requireRole('ADMIN'), c.decide);
router.patch('/:id', requireRole('ADMIN'), c.update);

module.exports = router;
