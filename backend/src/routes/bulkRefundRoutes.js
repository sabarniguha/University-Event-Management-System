const router = require('express').Router();
const c = require('../controllers/bulkRefundController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate, requireRole('ADMIN'));
router.get('/cancelled-paid', c.summary);
router.post('/event/:eventId', c.refundEvent);

module.exports = router;
