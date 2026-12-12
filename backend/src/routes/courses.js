const router = require('express').Router();
const { query } = require('../db');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { ah } = require('../middleware/errorHandler');
const cache = require('../lib/cache');

const TTL = 5000;

async function coursesForSemester(semester) {
  const key = `courses:${semester}`;
  let list = cache.get(key);
  if (!list) {
    const { rows } = await query(
      `SELECT id, code, title, credit_hours, department, total_seats, enrolled_count
         FROM courses WHERE semester = $1 ORDER BY code`, [semester]);
    list = rows.map((c) => ({
      id: c.id, code: c.code, title: c.title, creditHours: c.credit_hours,
      department: c.department,
      totalSeats: c.total_seats, enrolledCount: c.enrolled_count,
      remainingSeats: Math.max(0, c.total_seats - c.enrolled_count),
    }));
    cache.set(key, list, TTL);
  }
  return list;
}

router.get('/', auth, requireRole('student'), ah(async (req, res) => {
  const { rows: [me] } = await query('SELECT semester FROM users WHERE id = $1', [req.user.id]);
  const list = await coursesForSemester(me.semester);
  // per-student status merged after the shared cache
  const { rows: mine } = await query(
    `SELECT r.id, r.course_id, r.status,
            CASE WHEN r.status = 'waitlisted' THEN (
              SELECT count(*) FROM registrations w
               WHERE w.course_id = r.course_id AND w.status = 'waitlisted' AND (w.created_at, w.id) <= (r.created_at, r.id))
            END AS position
       FROM registrations r WHERE r.student_id = $1 AND r.status IN ('registered','waitlisted')`, [req.user.id]);
  const byCourse = Object.fromEntries(mine.map((m) => [m.course_id, m]));
  res.json({
    semester: me.semester,
    courses: list.map((c) => {
      const m = byCourse[c.id];
      return { ...c, myStatus: m ? m.status : 'none', registrationId: m ? m.id : null, waitlistPosition: m && m.position ? Number(m.position) : null };
    }),
  });
}));

module.exports = router;
module.exports.invalidate = () => cache.delPrefix('courses:');
