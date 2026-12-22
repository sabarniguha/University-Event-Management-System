const router = require('express').Router();
const c = require('../controllers/timetableController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate, requireRole('STUDENT'));
router.get('/', c.list);
router.post('/', c.add);
router.get('/clash/:eventId', c.clash);
router.get('/fits', c.fits);
router.delete('/:id', c.remove);

module.exports = router;
