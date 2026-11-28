const router = require('express').Router();
const c = require('../controllers/budgetController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.get('/overview', requireRole('ADMIN'), c.overview);
router.get('/event/:eventId', requireRole('ORGANIZER', 'ADMIN'), c.forEvent);
router.post('/event/:eventId', requireRole('ORGANIZER', 'ADMIN'), c.add);
router.put('/event/:eventId/:itemId', requireRole('ORGANIZER', 'ADMIN'), c.update);
router.delete('/event/:eventId/:itemId', requireRole('ORGANIZER', 'ADMIN'), c.remove);

module.exports = router;
