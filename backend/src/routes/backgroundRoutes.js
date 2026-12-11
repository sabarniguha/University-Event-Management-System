const router = require('express').Router();
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const asyncHandler = require('../utils/asyncHandler');
const { sendSavedAlerts } = require('../utils/savedAlerts');

router.use(authenticate, requireRole('ADMIN'));
// Runs the saved-event alert check right now (same job that runs every 15 minutes).
router.post('/saved-alerts', asyncHandler(async (req, res) => { res.json(await sendSavedAlerts()); }));

module.exports = router;
