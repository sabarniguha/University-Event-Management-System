const router = require('express').Router();
const c = require('../controllers/materialController');
const { authenticate } = require('../middleware/authMiddleware');

router.use(authenticate);
router.get('/event/:eventId', c.list);
router.post('/event/:eventId', c.add);
router.delete('/:id', c.remove);

module.exports = router;
