const router = require('express').Router();
const c = require('../controllers/homeSpotlightController');

router.get('/top-rated', c.topRated);

module.exports = router;
