const router = require('express').Router();
const c = require('../controllers/recognitionController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.get('/me', requireRole('ORGANIZER', 'ADMIN'), c.me);
router.get('/organisers', requireRole('ORGANIZER', 'ADMIN'), c.organisers);
router.get('/students', requireRole('STUDENT', 'ORGANIZER', 'ADMIN'), c.students);

module.exports = router;
