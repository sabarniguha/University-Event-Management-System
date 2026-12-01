const router = require('express').Router();
const messaging = require('../utils/messaging');
const { authenticate } = require('../middleware/authMiddleware');

// GET /api/messaging/status - which text channels the college has switched on, and whether my phone number is usable
router.get('/status', authenticate, (req, res) => {
  const on = messaging.configured();
  res.json({ sms: on.sms, whatsapp: on.whatsapp, phoneOk: Boolean(messaging.normalizePhone(req.user.phone)) });
});

module.exports = router;
