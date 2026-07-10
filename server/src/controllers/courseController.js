const pool = require('../config/db');
 
async function createCourse(req, res) {
  const { title, description, priceInRupees } = req.body;
 
  if (!title || priceInRupees === undefined) {
    return res.status(400).json({ error: 'title and priceInRupees are required' });
  }
 
  const priceInPaise = Math.round(Number(priceInRupees) * 100);
 
  const { rows } = await pool.query(
    `INSERT INTO courses (title, description, price_in_paise, created_by)
     VALUES ($1, $2, $3, $4)
     RETURNING id, title, description, price_in_paise, created_at`,
    [title, description || null, priceInPaise, req.user.id]
  );
 
  res.status(201).json({ course: rows[0] });
}
 
async function listCourses(req, res) {
  const { rows } = await pool.query(
    `SELECT id, title, description, price_in_paise, created_by, created_at
     FROM courses
     ORDER BY created_at DESC`
  );
 
  // If logged in, figure out which of these courses the user is already
  // enrolled in (or created, if faculty/admin) so the frontend can show
  // "Continue" vs "Enroll now" without a second round-trip per course.
  let enrolledCourseIds = new Set();
  if (req.user) {
    const enrollments = await pool.query(
      'SELECT course_id FROM enrollments WHERE user_id = $1',
      [req.user.id]
    );
    enrolledCourseIds = new Set(enrollments.rows.map((r) => r.course_id));
  }
 
  const courses = rows.map((course) => ({
    ...course,
    isEnrolled: enrolledCourseIds.has(course.id),
    isOwner: req.user ? course.created_by === req.user.id : false,
  }));
 
  res.json({ courses });
}
 
async function getCourse(req, res) {
  const { id } = req.params;
 
  const courseResult = await pool.query(
    `SELECT id, title, description, price_in_paise, created_by, created_at
     FROM courses WHERE id = $1`,
    [id]
  );
  const course = courseResult.rows[0];
 
  if (!course) {
    return res.status(404).json({ error: 'Course not found' });
  }
 
  let isEnrolled = false;
  if (req.user) {
    const enrollmentResult = await pool.query(
      'SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2',
      [req.user.id, id]
    );
    isEnrolled = enrollmentResult.rows.length > 0;
  }
 
  const isOwner = req.user ? course.created_by === req.user.id : false;
 
  const videosResult = await pool.query(
    `SELECT id, title, order_index FROM videos WHERE course_id = $1 ORDER BY order_index ASC`,
    [id]
  );
 
  const videos = videosResult.rows.map((v) => ({ id: v.id, title: v.title, orderIndex: v.order_index }));
 
  res.json({
    course,
    isEnrolled,
    isOwner,
    videos: (isEnrolled || isOwner) ? videos : videos.map((v) => ({ title: v.title, locked: true })),
  });
}
 
async function addVideoToCourse(req, res) {
  const { id: courseId } = req.params;
  const { title, orderIndex } = req.body;
 
  if (!title) {
    return res.status(400).json({ error: 'title is required' });
  }
 
  // Video can come either as an uploaded file (req.file, from multer) or,
  // for backwards compatibility with earlier testing, a manually supplied
  // storageKey in the request body.
  const storageKey = req.file ? req.file.filename : req.body.storageKey;
 
  if (!storageKey) {
    return res.status(400).json({ error: 'A video file or storageKey is required' });
  }
 
  const courseResult = await pool.query('SELECT id FROM courses WHERE id = $1', [courseId]);
  if (courseResult.rows.length === 0) {
    return res.status(404).json({ error: 'Course not found' });
  }
 
  const { rows } = await pool.query(
    `INSERT INTO videos (course_id, title, storage_key, order_index)
     VALUES ($1, $2, $3, $4)
     RETURNING id, title, order_index, created_at`,
    [courseId, title, storageKey, orderIndex || 0]
  );
 
  res.status(201).json({ video: rows[0] });
}
 
module.exports = { createCourse, listCourses, getCourse, addVideoToCourse };
 