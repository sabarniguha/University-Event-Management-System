const router = require('express').Router();
const c = require('../controllers/progressController');
const { authenticate } = require('../middleware/authMiddleware');

router.get('/', authenticate, c.progress);

module.exports = router;
