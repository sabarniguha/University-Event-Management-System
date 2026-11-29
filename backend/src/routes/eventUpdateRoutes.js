const router = require('express').Router();
const c = require('../controllers/eventUpdateController');

router.get('/event/:eventId', c.list);

module.exports = router;
