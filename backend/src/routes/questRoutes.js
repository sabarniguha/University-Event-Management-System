const router = require('express').Router();
const c = require('../controllers/questController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.get('/', authenticate, requireRole('STUDENT'), c.mine);

module.exports = router;
