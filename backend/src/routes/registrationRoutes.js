const router = require('express').Router();
const c = require('../controllers/registrationController');
const { authenticate, requireVerifiedEmail } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { blockWhileRefundOpen } = require('../utils/refundHold');

router.use(authenticate);

router.get('/me', requireRole('STUDENT'), c.myRegistrations);
router.get('/my', requireRole('STUDENT'), c.myRegistrations); // alias
router.get('/event/:eventId', requireRole('ORGANIZER', 'ADMIN'), c.eventParticipants);
router.get('/event/:eventId/export', requireRole('ORGANIZER', 'ADMIN'), c.exportParticipantsCsv);
router.patch('/:id/decision', requireRole('ORGANIZER', 'ADMIN'), c.decide);

router.post('/:eventId', requireRole('STUDENT'), blockWhileRefundOpen, requireVerifiedEmail, c.register);
router.delete('/:eventId', requireRole('STUDENT'), c.cancel);

module.exports = router;
