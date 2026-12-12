const router = require('express').Router();
const { query } = require('../db');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { ah } = require('../middleware/errorHandler');
const { computeCgpa, scale, round2 } = require('../lib/grading');

router.use(auth, requireRole('student'));

// Only published results; student id always from the token
const myRows = (id) => query(
  `SELECT id, course_code, course_title, credit_hours, semester, marks, total_marks, grade, grade_points, source, published_at
     FROM results WHERE student_id = $1 AND published_at IS NOT NULL ORDER BY semester, course_code`, [id]);

router.get('/my', ah(async (req, res) => {
  const { rows } = await myRows(req.user.id);
  const sems = {};
  for (const r of rows) {
    (sems[r.semester] = sems[r.semester] || []).push({
      id: r.id, courseCode: r.course_code, courseTitle: r.course_title, creditHours: r.credit_hours,
      marks: r.marks, totalMarks: r.total_marks, percentage: round2((r.marks / r.total_marks) * 100),
      grade: r.grade, gradePoints: r.grade_points, source: r.source, publishedAt: r.published_at,
    });
  }
  res.json({
    semesters: Object.keys(sems).map(Number).sort((a, b) => a - b).map((s) => ({ semester: s, results: sems[s] })),
    gradingScale: scale,
  });
}));

router.get('/cgpa', ah(async (req, res) => {
  const { rows } = await myRows(req.user.id);
  res.json(computeCgpa(rows));
}));

module.exports = router;
