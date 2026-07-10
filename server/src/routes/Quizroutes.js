const express = require('express');
const { createQuiz, addQuestion, getQuiz, submitQuiz, getQuizByCourse } = require('../controllers/quizController');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
 
const router = express.Router();
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
 
// Faculty/admin: create quiz for a course, add questions to a quiz
router.post('/courses/:courseId/quiz', requireAuth, requireRole('faculty', 'admin'), wrap(createQuiz));
router.post('/quizzes/:quizId/questions', requireAuth, requireRole('faculty', 'admin'), wrap(addQuestion));
 
// Student: take the quiz
router.get('/courses/:courseId/quiz', requireAuth, wrap(getQuizByCourse));
router.get('/quizzes/:quizId', requireAuth, wrap(getQuiz));
router.post('/quizzes/:quizId/submit', requireAuth, wrap(submitQuiz));
 
module.exports = router;