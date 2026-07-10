const express = require('express');
const { createCourse, listCourses, getCourse, addVideoToCourse } = require('../controllers/courseController');
const { requireAuth, requireRole, optionalAuth } = require('../middleware/authMiddleware');
const upload = require('../middleware/upload');
 
const router = express.Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
 
// Public browsing — optionalAuth attaches req.user if logged in, but
// never blocks anonymous visitors.
router.get('/', optionalAuth, wrap(listCourses));
router.get('/:id', optionalAuth, wrap(getCourse));
 
// Faculty/admin only
router.post('/', requireAuth, requireRole('faculty', 'admin'), wrap(createCourse));
router.post(
  '/:id/videos',
  requireAuth,
  requireRole('faculty', 'admin'),
  upload.single('video'),
  wrap(addVideoToCourse)
);
 
module.exports = router;