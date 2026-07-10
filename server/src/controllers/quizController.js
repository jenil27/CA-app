const pool = require('../config/db');
 
// ---------- Faculty/admin: create quiz ----------
 
async function createQuiz(req, res) {
  const { courseId } = req.params;
  const { title, passPercentage, maxAttempts } = req.body;
 
  if (!title) {
    return res.status(400).json({ error: 'title is required' });
  }
 
  const courseResult = await pool.query('SELECT id FROM courses WHERE id = $1', [courseId]);
  if (courseResult.rows.length === 0) {
    return res.status(404).json({ error: 'Course not found' });
  }
 
  const existingQuiz = await pool.query('SELECT id FROM quizzes WHERE course_id = $1', [courseId]);
  if (existingQuiz.rows.length > 0) {
    return res.status(400).json({ error: 'This course already has a quiz' });
  }
 
  const { rows } = await pool.query(
    `INSERT INTO quizzes (course_id, title, pass_percentage, max_attempts)
     VALUES ($1, $2, $3, $4)
     RETURNING id, title, pass_percentage, max_attempts, created_at`,
    [courseId, title, passPercentage || 50, maxAttempts || 3]
  );
 
  res.status(201).json({ quiz: rows[0] });
}
 
// ---------- Faculty/admin: add a question with options ----------
 
async function addQuestion(req, res) {
  const { quizId } = req.params;
  const { questionText, questionType, orderIndex, options } = req.body;
 
  if (!questionText || !options || !Array.isArray(options) || options.length < 2) {
    return res.status(400).json({ error: 'questionText and at least 2 options are required' });
  }
 
  const hasCorrectOption = options.some((o) => o.isCorrect === true);
  if (!hasCorrectOption) {
    return res.status(400).json({ error: 'At least one option must be marked isCorrect' });
  }
 
  const quizResult = await pool.query('SELECT id FROM quizzes WHERE id = $1', [quizId]);
  if (quizResult.rows.length === 0) {
    return res.status(404).json({ error: 'Quiz not found' });
  }
 
  const questionResult = await pool.query(
    `INSERT INTO quiz_questions (quiz_id, question_text, question_type, order_index)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [quizId, questionText, questionType || 'mcq', orderIndex || 0]
  );
  const questionId = questionResult.rows[0].id;
 
  const insertedOptions = [];
  for (const option of options) {
    const { rows } = await pool.query(
      `INSERT INTO quiz_options (question_id, option_text, is_correct)
       VALUES ($1, $2, $3)
       RETURNING id, option_text, is_correct`,
      [questionId, option.text, option.isCorrect === true]
    );
    insertedOptions.push(rows[0]);
  }
 
  res.status(201).json({ question: { id: questionId, questionText, options: insertedOptions } });
}
 
// ---------- Student: fetch quiz to take it ----------
 
async function getQuiz(req, res) {
  const { quizId } = req.params;
 
  const quizResult = await pool.query(
    'SELECT id, course_id, title, pass_percentage, max_attempts FROM quizzes WHERE id = $1',
    [quizId]
  );
  const quiz = quizResult.rows[0];
  if (!quiz) {
    return res.status(404).json({ error: 'Quiz not found' });
  }
 
  // Must be enrolled in the course to take its quiz.
  const enrollmentResult = await pool.query(
    'SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2',
    [req.user.id, quiz.course_id]
  );
  if (enrollmentResult.rows.length === 0) {
    return res.status(403).json({ error: 'You must be enrolled in this course to take its quiz' });
  }
 
  const attemptsResult = await pool.query(
    'SELECT COUNT(*)::int AS attempt_count FROM quiz_attempts WHERE user_id = $1 AND quiz_id = $2',
    [req.user.id, quizId]
  );
  const attemptsUsed = attemptsResult.rows[0].attempt_count;
 
  if (attemptsUsed >= quiz.max_attempts) {
    return res.status(403).json({ error: 'You have used all your attempts for this quiz' });
  }
 
  const questionsResult = await pool.query(
    `SELECT id, question_text, question_type, order_index
     FROM quiz_questions WHERE quiz_id = $1 ORDER BY order_index ASC`,
    [quizId]
  );
 
  const questions = [];
  for (const q of questionsResult.rows) {
    const optionsResult = await pool.query(
      // is_correct deliberately NOT selected — students should never see
      // the answer key before submitting.
      'SELECT id, option_text FROM quiz_options WHERE question_id = $1',
      [q.id]
    );
    questions.push({
      id: q.id,
      questionText: q.question_text,
      questionType: q.question_type,
      options: optionsResult.rows,
    });
  }
 
  res.json({
    quiz: { id: quiz.id, title: quiz.title, passPercentage: quiz.pass_percentage },
    attemptsUsed,
    attemptsRemaining: quiz.max_attempts - attemptsUsed,
    questions,
  });
}
 
// ---------- Student: submit answers, get scored ----------
 
async function submitQuiz(req, res) {
  const { quizId } = req.params;
  const { answers } = req.body; // [{ questionId, selectedOptionId }]
 
  if (!answers || !Array.isArray(answers) || answers.length === 0) {
    return res.status(400).json({ error: 'answers array is required' });
  }
 
  const quizResult = await pool.query(
    'SELECT id, course_id, pass_percentage, max_attempts FROM quizzes WHERE id = $1',
    [quizId]
  );
  const quiz = quizResult.rows[0];
  if (!quiz) {
    return res.status(404).json({ error: 'Quiz not found' });
  }
 
  const enrollmentResult = await pool.query(
    'SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2',
    [req.user.id, quiz.course_id]
  );
  if (enrollmentResult.rows.length === 0) {
    return res.status(403).json({ error: 'You must be enrolled in this course to take its quiz' });
  }
 
  const attemptsResult = await pool.query(
    'SELECT COUNT(*)::int AS attempt_count FROM quiz_attempts WHERE user_id = $1 AND quiz_id = $2',
    [req.user.id, quizId]
  );
  const attemptsUsed = attemptsResult.rows[0].attempt_count;
 
  if (attemptsUsed >= quiz.max_attempts) {
    return res.status(403).json({ error: 'You have used all your attempts for this quiz' });
  }
 
  const totalQuestionsResult = await pool.query(
    'SELECT COUNT(*)::int AS total FROM quiz_questions WHERE quiz_id = $1',
    [quizId]
  );
  const totalQuestions = totalQuestionsResult.rows[0].total;
 
  // Score each submitted answer against the real answer key.
  let correctCount = 0;
  const gradedAnswers = [];
  for (const answer of answers) {
    const optionResult = await pool.query(
      'SELECT id, is_correct FROM quiz_options WHERE id = $1 AND question_id = $2',
      [answer.selectedOptionId, answer.questionId]
    );
    const selectedOption = optionResult.rows[0];
    const isCorrect = selectedOption ? selectedOption.is_correct : false;
    if (isCorrect) correctCount += 1;
 
    gradedAnswers.push({
      questionId: answer.questionId,
      selectedOptionId: answer.selectedOptionId,
      isCorrect,
    });
  }
 
  const scorePercentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const passed = scorePercentage >= quiz.pass_percentage;
 
  const attemptResult = await pool.query(
    `INSERT INTO quiz_attempts (user_id, quiz_id, attempt_number, score_percentage, passed)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, attempt_number, score_percentage, passed, submitted_at`,
    [req.user.id, quizId, attemptsUsed + 1, scorePercentage, passed]
  );
  const attempt = attemptResult.rows[0];
 
  for (const graded of gradedAnswers) {
    await pool.query(
      `INSERT INTO quiz_answers (attempt_id, question_id, selected_option_id, is_correct)
       VALUES ($1, $2, $3, $4)`,
      [attempt.id, graded.questionId, graded.selectedOptionId, graded.isCorrect]
    );
  }
 
  res.status(201).json({
    attempt: {
      attemptNumber: attempt.attempt_number,
      scorePercentage: attempt.score_percentage,
      passed: attempt.passed,
      submittedAt: attempt.submitted_at,
    },
    attemptsRemaining: quiz.max_attempts - (attemptsUsed + 1),
  });
}

async function getQuizByCourse(req, res) {
  const { courseId } = req.params;

  const { rows } = await pool.query(
    'SELECT id, title, pass_percentage, max_attempts FROM quizzes WHERE course_id = $1',
    [courseId]
  );

  if (rows.length === 0) {
    return res.status(404).json({ error: 'This course does not have a quiz yet' });
  }

  res.json({ quiz: rows[0] });
}
 
module.exports = { createQuiz, addQuestion, getQuiz, submitQuiz, getQuizByCourse };