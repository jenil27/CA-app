const express = require('express');
const { requestAccess, streamVideo } = require('../controllers/videoController');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

router.get('/:videoId/request-access', requireAuth, wrap(requestAccess));
router.get('/:videoId/stream', wrap(streamVideo)); // intentionally not requireAuth — see comment in controller

module.exports = router;