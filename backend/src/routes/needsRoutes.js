const router = require('express').Router();
const c = require('../controllers/needsController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.get('/event/:eventId/mine', requireRole('STUDENT'), c.mine);
router.put('/event/:eventId/mine', requireRole('STUDENT'), c.saveMine);
router.get('/event/:eventId/summary', requireRole('ORGANIZER', 'ADMIN'), c.summary);
router.get('/event/:eventId/export', requireRole('ORGANIZER', 'ADMIN'), c.exportCsv);
router.put('/event/:eventId/config', requireRole('ORGANIZER', 'ADMIN'), c.saveConfig);

module.exports = router;
