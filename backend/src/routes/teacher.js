const router = require('express').Router();
const { query, tx } = require('../db');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { AppError, ah } = require('../middleware/errorHandler');
const { sendCsv } = require('../lib/csv');
const { ensureTeacherTables } = require('../lib/teacherCourses');

router.use(auth, requireRole('teacher', 'admin'));

const VALID_STATUSES = new Set(['present', 'absent', 'late', 'excused']);

function todayKarachi() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function parseSessionDate(raw) {
  const d = raw ? String(raw).trim() : todayKarachi();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    throw new AppError(400, 'BAD_INPUT', 'Attendance date must be in YYYY-MM-DD format.');
  }
  return d;
}

async function assertTeacherAssigned(dbOrQuery, user, courseId) {
  if (user.role !== 'teacher') return;
  const exec = typeof dbOrQuery === 'function' ? dbOrQuery : dbOrQuery.query.bind(dbOrQuery);
  const { rows } = await exec(
    'SELECT 1 FROM teacher_courses WHERE teacher_id = $1 AND course_id = $2',
    [user.id, courseId]
  );
  if (!rows.length) {
    throw new AppError(403, 'NOT_ASSIGNED_COURSE', 'You are not assigned to teach this course.');
  }
}

/* GET /api/teacher/courses — courses assigned to this teacher (or all for admin) */
router.get('/courses', ah(async (req, res) => {
  await ensureTeacherTables();
  const isTeacher = req.user.role === 'teacher';
  const { rows } = isTeacher
    ? await query(
        `SELECT c.id, c.code, c.title, c.credit_hours, c.semester, c.department,
                c.total_seats, c.enrolled_count, tc.assigned_at,
                (SELECT count(*)::int FROM registrations r WHERE r.course_id = c.id AND r.status = 'registered') AS registered_count,
                (SELECT count(DISTINCT a.session_date)::int FROM attendance a WHERE a.course_id = c.id) AS sessions_held
           FROM teacher_courses tc
           JOIN courses c ON c.id = tc.course_id
          WHERE tc.teacher_id = $1
          ORDER BY (c.enrolled_count > 0) DESC, c.semester, c.code`,
        [req.user.id]
      )
    : await query(
        `SELECT c.id, c.code, c.title, c.credit_hours, c.semester, c.department,
                c.total_seats, c.enrolled_count,
                (SELECT count(*)::int FROM registrations r WHERE r.course_id = c.id AND r.status = 'registered') AS registered_count,
                (SELECT count(DISTINCT a.session_date)::int FROM attendance a WHERE a.course_id = c.id) AS sessions_held
           FROM courses c
          ORDER BY (c.enrolled_count > 0) DESC, c.semester, c.code`
      );

  res.json({
    today: todayKarachi(),
    courses: rows.map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      creditHours: c.credit_hours,
      semester: c.semester,
      department: c.department,
      totalSeats: c.total_seats,
      enrolledCount: c.enrolled_count,
      registeredCount: c.registered_count,
      sessionsHeld: c.sessions_held,
      assignedAt: c.assigned_at || null,
    })),
  });
}));

async function loadCourseRosterAttendance(courseId, date, user) {
  await ensureTeacherTables();
  const { rows: [course] } = await query(
    `SELECT id, code, title, credit_hours, semester, department, total_seats, enrolled_count
       FROM courses WHERE id = $1`,
    [courseId]
  );
  if (!course) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
  await assertTeacherAssigned(query, user, courseId);

  const [{ rows: roster }, { rows: recent }] = await Promise.all([
    query(
      `SELECT u.id AS student_id, u.roll_number, u.name, u.email, u.program, u.semester,
              r.created_at AS registered_at,
              cur.status AS day_status,
              cur.updated_at AS marked_at,
              COALESCE(tot.total_sessions, 0)::int AS total_sessions,
              COALESCE(tot.attended_sessions, 0)::int AS attended_sessions
         FROM registrations r
         JOIN users u ON u.id = r.student_id
         LEFT JOIN attendance cur
           ON cur.course_id = r.course_id
          AND cur.student_id = u.id
          AND cur.session_date = $2::date
         LEFT JOIN (
           SELECT student_id,
                  count(*)::int AS total_sessions,
                  count(*) FILTER (WHERE status IN ('present','late','excused'))::int AS attended_sessions
             FROM attendance
            WHERE course_id = $1
            GROUP BY student_id
         ) tot ON tot.student_id = u.id
        WHERE r.course_id = $1 AND r.status = 'registered'
        ORDER BY u.roll_number`,
      [courseId, date]
    ),
    query(
      `SELECT session_date::text AS date,
              count(*)::int AS marked_count,
              count(*) FILTER (WHERE status = 'present')::int AS present_count,
              count(*) FILTER (WHERE status = 'absent')::int AS absent_count
         FROM attendance
        WHERE course_id = $1
        GROUP BY session_date
        ORDER BY session_date DESC
        LIMIT 12`,
      [courseId]
    ),
  ]);

  const students = roster.map((s) => {
    const pct = s.total_sessions > 0
      ? Math.round((s.attended_sessions / s.total_sessions) * 100)
      : null;
    return {
      studentId: s.student_id,
      rollNumber: s.roll_number,
      name: s.name,
      email: s.email,
      program: s.program || 'Computing',
      semester: s.semester,
      registeredAt: s.registered_at,
      status: s.day_status || null,
      markedAt: s.marked_at || null,
      totalSessions: s.total_sessions,
      attendedSessions: s.attended_sessions,
      attendancePercent: pct,
    };
  });

  return {
    course: {
      id: course.id,
      code: course.code,
      title: course.title,
      creditHours: course.credit_hours,
      semester: course.semester,
      department: course.department,
      totalSeats: course.total_seats,
      enrolledCount: course.enrolled_count,
    },
    date,
    recentDates: recent.map((d) => ({
      date: d.date,
      markedCount: d.marked_count,
      presentCount: d.present_count,
      absentCount: d.absent_count,
    })),
    students,
  };
}

/* GET /api/teacher/courses/:courseId/attendance?date=YYYY-MM-DD */
router.get('/courses/:courseId/attendance', ah(async (req, res) => {
  const courseId = parseInt(req.params.courseId, 10) || 0;
  const date = parseSessionDate(req.query.date);
  const payload = await loadCourseRosterAttendance(courseId, date, req.user);
  res.json(payload);
}));

/* GET /api/teacher/courses/:courseId/attendance.csv?date=YYYY-MM-DD */
router.get('/courses/:courseId/attendance.csv', ah(async (req, res) => {
  const courseId = parseInt(req.params.courseId, 10) || 0;
  const date = parseSessionDate(req.query.date);
  const payload = await loadCourseRosterAttendance(courseId, date, req.user);
  const rows = payload.students.map((s) => ({
    roll_number: s.rollNumber,
    name: s.name,
    program: s.program,
    semester: s.semester,
    session_date: date,
    status: s.status ? s.status.toUpperCase() : 'UNMARKED',
    attended_sessions: s.attendedSessions,
    total_sessions: s.totalSessions,
    attendance_percent: s.attendancePercent != null ? `${s.attendancePercent}%` : 'N/A',
  }));
  sendCsv(
    res,
    `${payload.course.code}_attendance_${date}.csv`,
    [
      { label: 'Roll Number', key: 'roll_number' },
      { label: 'Student Name', key: 'name' },
      { label: 'Program', key: 'program' },
      { label: 'Semester', key: 'semester' },
      { label: 'Lecture Date', key: 'session_date' },
      { label: 'Attendance Status', key: 'status' },
      { label: 'Attended Lectures', key: 'attended_sessions' },
      { label: 'Total Lectures', key: 'total_sessions' },
      { label: 'Cumulative Attendance', key: 'attendance_percent' },
    ],
    rows
  );
}));

/* POST /api/teacher/courses/:courseId/attendance { date, records: [{ studentId, status }] } */
router.post('/courses/:courseId/attendance', ah(async (req, res) => {
  await ensureTeacherTables();
  const courseId = parseInt(req.params.courseId, 10) || 0;
  const body = req.body || {};
  const date = parseSessionDate(body.date);
  const rawRecords = Array.isArray(body.records) ? body.records : [];
  if (!rawRecords.length) {
    throw new AppError(400, 'BAD_INPUT', 'Provide at least one student attendance record to save.');
  }

  const byStudent = new Map();
  for (const item of rawRecords) {
    const sid = parseInt(item && item.studentId, 10);
    const status = String((item && item.status) || '').trim().toLowerCase();
    if (!sid || !VALID_STATUSES.has(status)) {
      throw new AppError(400, 'BAD_INPUT', 'Each record requires a valid studentId and status (present, absent, late, excused).');
    }
    byStudent.set(sid, status);
  }

  const out = await tx(async (db) => {
    const { rows: [course] } = await db.query('SELECT id, code, title FROM courses WHERE id = $1', [courseId]);
    if (!course) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
    await assertTeacherAssigned(db, req.user, courseId);

    const { rows: regRows } = await db.query(
      `SELECT student_id FROM registrations WHERE course_id = $1 AND status = 'registered'`,
      [courseId]
    );
    const registeredSet = new Set(regRows.map((r) => r.student_id));

    const validEntries = [];
    for (const [sid, status] of byStudent.entries()) {
      if (!registeredSet.has(sid)) {
        throw new AppError(422, 'NOT_REGISTERED_IN_COURSE', `Student #${sid} is not registered in ${course.code}.`);
      }
      validEntries.push([courseId, sid, date, status, req.user.id]);
    }

    const params = [];
    const valuesSql = validEntries.map((row) => {
      const ph = row.map((v) => {
        params.push(v);
        return `$${params.length}`;
      });
      return `(${ph.join(',')}, now())`;
    });

    await db.query(
      `INSERT INTO attendance (course_id, student_id, session_date, status, marked_by, updated_at)
       VALUES ${valuesSql.join(',')}
       ON CONFLICT (course_id, student_id, session_date)
       DO UPDATE SET status = EXCLUDED.status, marked_by = EXCLUDED.marked_by, updated_at = now()`,
      params
    );

    const summary = { present: 0, absent: 0, late: 0, excused: 0 };
    for (const [, , , st] of validEntries) summary[st] += 1;

    return { course, saved: validEntries.length, summary };
  });

  res.json({
    saved: out.saved,
    date,
    summary: out.summary,
    message: `Saved attendance for ${out.saved} student${out.saved === 1 ? '' : 's'} in ${out.course.code} (${date}).`,
  });
}));

module.exports = router;
