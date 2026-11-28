const router = require('express').Router();
const c = require('../controllers/eventSeriesController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate, requireRole('ORGANIZER', 'ADMIN'));
router.get('/preview', c.preview);
router.get('/for-event/:eventId', c.forEvent);
router.post('/', c.create);
router.post('/:id/publish', c.publishAll);
router.delete('/:id/drafts', c.discardDrafts);

module.exports = router;
