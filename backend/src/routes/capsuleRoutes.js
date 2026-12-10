const router = require('express').Router();
const c = require('../controllers/capsuleController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.post('/test-deliver', requireRole('ADMIN'), c.testDeliver);
router.use(requireRole('STUDENT'));
router.get('/mine', c.mine);
router.get('/event/:eventId', c.forEvent);
router.put('/event/:eventId', c.save);
router.delete('/event/:eventId', c.remove);

module.exports = router;
