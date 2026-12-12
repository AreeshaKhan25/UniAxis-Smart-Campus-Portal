const router = require('express').Router();
const { query, tx } = require('../db');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { registrationLimiter } = require('../middleware/rateLimit');
const { AppError, ah } = require('../middleware/errorHandler');
const { MAX_CREDITS, feeStatus, registeredCredits, getSetting } = require('../lib/eligibility');
const { ensureTeacherTables } = require('../lib/teacherCourses');
const courses = require('./courses');

const fmtPk = (d) => new Date(d).toLocaleString('en-GB', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' });

router.use(auth, requireRole('student'));

async function waitlistPosition(db, regId) {
  const { rows } = await db.query(
    `SELECT count(*)::int AS pos FROM registrations w, registrations r
      WHERE r.id = $1 AND w.course_id = r.course_id AND w.status = 'waitlisted'
        AND (w.created_at, w.id) <= (r.created_at, r.id)`, [regId]);
  return rows[0].pos;
}

// Register (or join waitlist) — every rule enforced inside ONE transaction
router.post('/', registrationLimiter, ah(async (req, res) => {
  const courseId = parseInt(req.body && req.body.courseId, 10);
  const joinWaitlist = !!(req.body && req.body.joinWaitlist);
  if (!courseId) throw new AppError(400, 'BAD_INPUT', 'courseId is required.');

  let result;
  try {
    result = await tx(async (db) => {
      // 1. Serialize this student's own concurrent requests
      const { rows: [me] } = await db.query(
        'SELECT id, semester, fee_defaulter FROM users WHERE id = $1 FOR UPDATE', [req.user.id]);
      // 2. Course + semester
      const { rows: [course] } = await db.query(
        'SELECT id, code, title, credit_hours, semester FROM courses WHERE id = $1', [courseId]);
      if (!course) throw new AppError(404, 'COURSE_NOT_FOUND', 'Course not found.');
      if (course.semester !== me.semester) {
        throw new AppError(403, 'NOT_YOUR_SEMESTER', `${course.code} is offered to semester ${course.semester}; you are in semester ${me.semester}.`);
      }
      // 3. Window (is_open flag, toggled by admin)
      const { rows: [win] } = await db.query('SELECT is_open FROM registration_windows WHERE semester = $1', [me.semester]);
      if (!win || !win.is_open) {
        throw new AppError(403, 'WINDOW_CLOSED', `Registration window for semester ${me.semester} is closed.`);
      }
      // 4. Staggered slot (when enforcement is on)
      if ((await getSetting(db, 'enforce_slots', 'false')) === 'true') {
        const { rows: [slot] } = await db.query(
          'SELECT slot_start, slot_start > now() AS early FROM registration_slots WHERE student_id = $1', [me.id]);
        if (slot && slot.early) {
          throw new AppError(403, 'SLOT_NOT_STARTED', `Your registration slot starts at ${fmtPk(slot.slot_start)} (PKT). Please come back then.`, { slotStart: slot.slot_start });
        }
      }
      // 5. Fee
      if ((await feeStatus(db, me.id)) !== 'paid') {
        throw new AppError(402, 'FEE_UNPAID', 'Pay your fee challan before registering.');
      }
      if (me.fee_defaulter) throw new AppError(403, 'FEE_DEFAULTER', 'You are marked as a fee defaulter. Contact the accounts office.');
      // 6. Duplicate
      const { rows: dup } = await db.query(
        `SELECT status FROM registrations WHERE student_id = $1 AND course_id = $2 AND status IN ('registered','waitlisted')`,
        [me.id, courseId]);
      if (dup[0]) {
        throw new AppError(409, 'ALREADY_REGISTERED', dup[0].status === 'waitlisted'
          ? `You are already on the waitlist for ${course.code}.` : `You are already registered in ${course.code}.`);
      }
      // 7. Credit limit
      const have = await registeredCredits(db, me.id);
      if (have + course.credit_hours > MAX_CREDITS) {
        throw new AppError(422, 'CREDIT_LIMIT_EXCEEDED',
          `You have ${have} credit hours; adding ${course.credit_hours} exceeds the ${MAX_CREDITS}-hour limit.`);
      }
      // 8. Atomic seat claim (no read-then-write)
      const { rows: claimed } = await db.query(
        `UPDATE courses SET enrolled_count = enrolled_count + 1
          WHERE id = $1 AND enrolled_count < total_seats RETURNING enrolled_count, total_seats`, [courseId]);
      if (claimed[0]) {
        const { rows: [reg] } = await db.query(
          `INSERT INTO registrations (student_id, course_id, status) VALUES ($1, $2, 'registered') RETURNING id`, [me.id, courseId]);
        return { status: 201, body: { status: 'registered', registrationId: reg.id, message: `Registered in ${course.code} ${course.title}.` } };
      }
      if (!joinWaitlist) {
        throw new AppError(409, 'COURSE_FULL', `Course full: ${course.code} has no seats left. Join the waitlist?`, { waitlistAvailable: true });
      }
      const { rows: [wl] } = await db.query(
        `INSERT INTO registrations (student_id, course_id, status) VALUES ($1, $2, 'waitlisted') RETURNING id`, [me.id, courseId]);
      const position = await waitlistPosition(db, wl.id);
      return { status: 201, body: { status: 'waitlisted', registrationId: wl.id, position, message: `Added to the ${course.code} waitlist at position ${position}.` } };
    });
  } catch (e) {
    if (e.code === '23505') throw new AppError(409, 'ALREADY_REGISTERED', 'You are already registered in this course.');
    if (e.code === '23514') throw new AppError(409, 'COURSE_FULL', 'Course full: no seats left. Join the waitlist?', { waitlistAvailable: true });
    throw e;
  } finally {
    courses.invalidate();
  }
  res.status(result.status).json(result.body);
}));

// Drop a course (+ auto-promote first eligible waitlisted student)
router.delete('/:id', registrationLimiter, ah(async (req, res) => {
  const regId = parseInt(req.params.id, 10);
  if (!regId) throw new AppError(404, 'NOT_FOUND', 'Registration not found.');
  const out = await tx(async (db) => {
    const { rows: [reg] } = await db.query(
      `SELECT r.id, r.course_id, r.status, u.semester FROM registrations r JOIN users u ON u.id = r.student_id
        WHERE r.id = $1 AND r.student_id = $2`, [regId, req.user.id]);
    if (!reg || reg.status === 'dropped') throw new AppError(404, 'NOT_FOUND', 'Registration not found.');
    const { rows: [win] } = await db.query('SELECT is_open FROM registration_windows WHERE semester = $1', [reg.semester]);
    if (!win || !win.is_open) throw new AppError(403, 'WINDOW_CLOSED', `Registration window for semester ${reg.semester} is closed. Courses cannot be dropped now.`);

    const { rows: [course] } = await db.query(
      'SELECT id, code, title, credit_hours FROM courses WHERE id = $1 FOR UPDATE', [reg.course_id]);
    const { rows: upd } = await db.query(
      `UPDATE registrations SET status = 'dropped', updated_at = now()
        WHERE id = $1 AND status IN ('registered','waitlisted') RETURNING status`, [regId]);
    if (!upd[0]) throw new AppError(404, 'NOT_FOUND', 'Registration not found.');

    let promoted = null;
    if (reg.status === 'registered') {
      await db.query('UPDATE courses SET enrolled_count = enrolled_count - 1 WHERE id = $1', [course.id]);
      const { rows: queue } = await db.query(
        `SELECT r.id, r.student_id, u.fee_defaulter FROM registrations r JOIN users u ON u.id = r.student_id
          WHERE r.course_id = $1 AND r.status = 'waitlisted'
          ORDER BY r.created_at, r.id FOR UPDATE OF r SKIP LOCKED`, [course.id]);
      for (const w of queue) {
        if (w.fee_defaulter) continue;
        if ((await feeStatus(db, w.student_id)) !== 'paid') continue;
        if ((await registeredCredits(db, w.student_id)) + course.credit_hours > MAX_CREDITS) continue;
        const { rows: seat } = await db.query(
          `UPDATE courses SET enrolled_count = enrolled_count + 1 WHERE id = $1 AND enrolled_count < total_seats RETURNING id`, [course.id]);
        if (!seat[0]) break;
        await db.query(`UPDATE registrations SET status = 'registered', updated_at = now() WHERE id = $1`, [w.id]);
        await db.query(`INSERT INTO notifications (student_id, message) VALUES ($1, $2)`,
          [w.student_id, `A seat opened in ${course.code} ${course.title}: you are now registered.`]);
        promoted = w.student_id;
        break;
      }
    }
    return { message: `Dropped ${course.code} ${course.title}.`, promotedWaitlistedStudent: !!promoted };
  });
  courses.invalidate();
  res.json(out);
}));

router.get('/my', ah(async (req, res) => {
  await ensureTeacherTables();
  const [{ rows }, { rows: attRows }] = await Promise.all([
    query(
      `SELECT r.id, r.status, r.created_at, c.id AS course_id, c.code, c.title, c.credit_hours,
              c.department, c.total_seats, c.enrolled_count,
              (SELECT string_agg(u.name, ', ' ORDER BY u.name)
                 FROM teacher_courses tc JOIN users u ON u.id = tc.teacher_id
                WHERE tc.course_id = c.id) AS instructor_name,
              CASE WHEN r.status = 'waitlisted' THEN (
                SELECT count(*) FROM registrations w WHERE w.course_id = r.course_id AND w.status = 'waitlisted'
                   AND (w.created_at, w.id) <= (r.created_at, r.id)) END AS position
         FROM registrations r JOIN courses c ON c.id = r.course_id
        WHERE r.student_id = $1 AND r.status IN ('registered','waitlisted')
        ORDER BY r.status, c.code`, [req.user.id]),
    query(
      `SELECT course_id, session_date::text AS date, status, updated_at
         FROM attendance
        WHERE student_id = $1
        ORDER BY session_date DESC`, [req.user.id]),
  ]);

  const attByCourse = {};
  for (const a of attRows) {
    if (!attByCourse[a.course_id]) {
      attByCourse[a.course_id] = {
        totalSessions: 0,
        attendedSessions: 0,
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
        excusedCount: 0,
        percentage: null,
        sessions: [],
      };
    }
    const bucket = attByCourse[a.course_id];
    bucket.totalSessions += 1;
    if (a.status === 'present') { bucket.presentCount += 1; bucket.attendedSessions += 1; }
    else if (a.status === 'late') { bucket.lateCount += 1; bucket.attendedSessions += 1; }
    else if (a.status === 'excused') { bucket.excusedCount += 1; bucket.attendedSessions += 1; }
    else if (a.status === 'absent') { bucket.absentCount += 1; }
    bucket.sessions.push({ date: a.date, status: a.status, markedAt: a.updated_at });
  }
  for (const bucket of Object.values(attByCourse)) {
    bucket.percentage = bucket.totalSessions > 0
      ? Math.round((bucket.attendedSessions / bucket.totalSessions) * 100)
      : null;
  }

  const emptyAttendance = () => ({
    totalSessions: 0,
    attendedSessions: 0,
    presentCount: 0,
    absentCount: 0,
    lateCount: 0,
    excusedCount: 0,
    percentage: null,
    sessions: [],
  });

  const items = rows.map((r) => ({
    id: r.id, status: r.status, createdAt: r.created_at, courseId: r.course_id, code: r.code, title: r.title,
    creditHours: r.credit_hours, department: r.department, totalSeats: r.total_seats, enrolledCount: r.enrolled_count,
    instructorName: r.instructor_name || null,
    attendance: attByCourse[r.course_id] || emptyAttendance(),
    waitlistPosition: r.position ? Number(r.position) : null,
  }));
  res.json({
    registered: items.filter((i) => i.status === 'registered'),
    waitlisted: items.filter((i) => i.status === 'waitlisted'),
    totalCreditHours: items.filter((i) => i.status === 'registered').reduce((s, i) => s + i.creditHours, 0),
    maxCreditHours: MAX_CREDITS,
  });
}));

// Eligibility summary for the dashboard / registration banner
router.get('/eligibility', ah(async (req, res) => {
  const { rows: [me] } = await query('SELECT id, semester, fee_defaulter FROM users WHERE id = $1', [req.user.id]);
  const [{ rows: [win] }, { rows: [slot] }, fee, credits, enforce] = await Promise.all([
    query('SELECT semester, start_time, end_time, is_open FROM registration_windows WHERE semester = $1', [me.semester]),
    query('SELECT slot_start, slot_end, slot_start > now() AS early FROM registration_slots WHERE student_id = $1', [me.id]),
    feeStatus({ query }, me.id),
    registeredCredits({ query }, me.id),
    getSetting({ query }, 'enforce_slots', 'false'),
  ]);
  res.json({
    semester: me.semester,
    window: win ? { isOpen: win.is_open, opensAt: win.start_time, closesAt: win.end_time } : { isOpen: false },
    slot: slot ? { start: slot.slot_start, end: slot.slot_end } : null,
    enforceSlots: enforce === 'true',
    slotNotStarted: enforce === 'true' && !!(slot && slot.early),
    feeStatus: fee,
    feeDefaulter: me.fee_defaulter,
    registeredCredits: credits,
    maxCredits: MAX_CREDITS,
  });
}));

module.exports = router;
