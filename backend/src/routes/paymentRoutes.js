const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/paymentController');
const { authenticate, requireVerifiedEmail } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { blockWhileRefundOpen } = require('../utils/refundHold');
const { blockParallelOrder } = require('../utils/orderGuard');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many payment attempts, please try again later' } });

// The webhook is mounted separately in app.js (it needs the raw body).
router.get('/config', c.config);
router.get('/', authenticate, requireRole('ADMIN', 'ORGANIZER'), c.list);
router.get('/mine', authenticate, requireRole('STUDENT'), c.mine);
router.post('/:id/refund', authenticate, requireRole('ADMIN'), c.refundNow);
router.patch('/:id/refunded', authenticate, requireRole('ADMIN'), c.markRefunded);
router.post('/verify', authenticate, requireRole('STUDENT'), limiter, c.verify);
router.post('/:eventId/order', authenticate, requireRole('STUDENT'), blockWhileRefundOpen, blockParallelOrder, requireVerifiedEmail, limiter, c.createOrder);

module.exports = router;
