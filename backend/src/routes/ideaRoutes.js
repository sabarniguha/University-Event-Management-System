const router = require('express').Router();
const c = require('../controllers/ideaController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');

router.use(authenticate);
router.get('/', c.list);
router.post('/', requireRole('STUDENT'), c.create);
router.post('/:id/vote', requireRole('STUDENT'), c.vote);
router.patch('/:id', requireRole('ORGANIZER', 'ADMIN'), c.respond);
router.delete('/:id', c.remove);

module.exports = router;
