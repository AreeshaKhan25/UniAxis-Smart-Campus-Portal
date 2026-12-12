const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { query, tx } = require('../db');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { AppError, ah } = require('../middleware/errorHandler');
const { parsePaging, verificationCode } = require('../lib/codes');
const { sendCsv } = require('../lib/csv');
const { gradeFor, round2 } = require('../lib/grading');
const clash = require('../lib/clash');
const X = require('../lib/examLogic');
const { ensureTeacherTables } = require('../lib/teacherCourses');
const courses = require('./courses');

const admin = requireRole('admin');
router.use(auth);

/* ---------------- Dashboard ---------------- */
router.get('/stats', admin, ah(async (req, res) => {
  const [students, teachers, ch, today, activeRegs, full] = await Promise.all([
    query(`SELECT count(*)::int AS n FROM users WHERE role = 'student'`),
    query(`SELECT count(*)::int AS n FROM users WHERE role = 'teacher'`),
    query(`SELECT status, count(*)::int AS n FROM challans GROUP BY status`),
    query(`SELECT count(*)::int AS n FROM registrations
            WHERE (created_at AT TIME ZONE 'Asia/Karachi')::date = (now() AT TIME ZONE 'Asia/Karachi')::date
              AND status IN ('registered','waitlisted')`),
    query(`SELECT count(*)::int AS n FROM registrations WHERE status = 'registered'`),
    query(`SELECT c.id, c.code, c.title, c.semester, c.total_seats, c.enrolled_count,
                  c.total_seats - c.enrolled_count AS remaining,
                  (SELECT count(*)::int FROM registrations r WHERE r.course_id = c.id AND r.status = 'waitlisted') AS waitlist_count
             FROM courses c WHERE c.total_seats - c.enrolled_count <= 2 OR c.enrolled_count >= 0.8 * c.total_seats
            ORDER BY remaining, c.code`),
  ]);
  const c = Object.fromEntries(ch.rows.map((r) => [r.status, r.n]));
  const paid = c.paid || 0, unpaid = c.generated || 0, rejected = c.rejected || 0;
  res.json({
    totalStudents: students.rows[0].n,
    totalTeachers: teachers.rows[0].n,
    challans: { paid, unpaid, generated: unpaid, rejected, total: paid + unpaid + rejected },
    registrationsToday: today.rows[0].n,
    totalRegistrations: activeRegs.rows[0].n,
    nearlyFullCourses: full.rows.map((r) => ({
      id: r.id, code: r.code, title: r.title, semester: r.semester, totalSeats: r.total_seats,
      enrolledCount: r.enrolled_count, remainingSeats: r.remaining, waitlistCount: r.waitlist_count,
    })),
  });
}));

/* ---------------- Students (List + Add + Edit + Delete) ---------------- */
router.get('/students', admin, ah(async (req, res) => {
  const { page, limit, offset } = parsePaging(req.query);
  const s = `%${String(req.query.search || '').trim()}%`;
  const { rows } = await query(
    `SELECT u.id, u.name, u.roll_number, u.email, u.semester, u.program, u.department, u.fee_defaulter,
            ch.status AS fee_status, ch.challan_number, ch.amount AS fee_amount,
            COALESCE((SELECT SUM(c.credit_hours)::int FROM registrations r JOIN courses c ON c.id = r.course_id
                       WHERE r.student_id = u.id AND r.status = 'registered'), 0) AS registered_credits,
            COALESCE((SELECT ROUND(SUM(res.grade_points * res.credit_hours) / NULLIF(SUM(res.credit_hours), 0), 2)
                       FROM results res WHERE res.student_id = u.id AND res.published_at IS NOT NULL), 0) AS cgpa,
            count(*) OVER()::int AS total
       FROM users u LEFT JOIN challans ch ON ch.student_id = u.id
      WHERE u.role = 'student' AND (u.name ILIKE $1 OR u.roll_number ILIKE $1 OR u.email ILIKE $1)
      ORDER BY u.roll_number LIMIT $2 OFFSET $3`, [s, limit, offset]);
  res.json({
    page, limit, total: rows[0] ? rows[0].total : 0,
    items: rows.map((u) => ({ id: u.id, name: u.name, rollNumber: u.roll_number, email: u.email, semester: u.semester,
      program: u.program, department: u.department, feeDefaulter: u.fee_defaulter, feeStatus: u.fee_status,
      challanNumber: u.challan_number, feeAmount: u.fee_amount,
      registeredCredits: u.registered_credits, cgpa: Number(u.cgpa || 0) })),
  });
}));

router.post('/students', admin, ah(async (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim();
  const rollNumber = String(b.rollNumber || '').trim().toUpperCase();
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '').trim();
  const semester = parseInt(b.semester, 10);
  const program = String(b.program || 'BCS').trim().toUpperCase() || 'BCS';
  const department = String(b.department || 'Computer Science').trim() || 'Computer Science';
  const feeDefaulter = !!b.feeDefaulter;
  const feeStatus = ['generated', 'paid'].includes(b.feeStatus) ? b.feeStatus : 'generated';
  const feeAmount = Math.max(1000, parseInt(b.feeAmount, 10) || 58000);

  if (!name) throw new AppError(400, 'BAD_INPUT', 'Student name is required.');
  if (!rollNumber || rollNumber.length < 4) throw new AppError(400, 'BAD_INPUT', 'Valid Roll Number is required (e.g. FA24-BCS-210).');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'BAD_INPUT', 'Valid university email is required.');
  if (password.length < 6) throw new AppError(400, 'BAD_INPUT', 'Password must be at least 6 characters.');
  if (Number.isNaN(semester) || semester < 1 || semester > 8) throw new AppError(400, 'BAD_INPUT', 'Semester must be between 1 and 8.');

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const created = await tx(async (db) => {
      const { rows: [u] } = await db.query(
        `INSERT INTO users (name, roll_number, email, password_hash, role, semester, department, program, fee_defaulter)
         VALUES ($1,$2,$3,$4,'student',$5,$6,$7,$8)
         RETURNING id, name, roll_number, email, semester, department, program, fee_defaulter`,
        [name, rollNumber, email, passwordHash, semester, department, program, feeDefaulter]
      );

      // Safe challan number in 01000..08999 range so it never collides with seeded 00001..00200 or fake 9xxxx test cases
      const challanNum = `CH-2027S-${String(1000 + u.id).padStart(5, '0')}`;
      let vCode = null;
      if (feeStatus === 'paid') {
        for (let tries = 0; tries < 8; tries++) {
          const cand = verificationCode(8);
          const { rows: dup } = await db.query('SELECT 1 FROM challans WHERE verification_code = $1', [cand]);
          if (!dup.length) { vCode = cand; break; }
        }
      }

      await db.query(
        `INSERT INTO challans (challan_number, student_id, term, amount, due_date, status, paid_at, verification_code)
         VALUES ($1,$2,'Spring 2027',$3,'2027-01-10',$4, CASE WHEN $4 = 'paid' THEN now() ELSE NULL END, $5)`,
        [challanNum, u.id, feeAmount, feeStatus, vCode]
      );

      await db.query(
        `INSERT INTO registration_slots (student_id, slot_start, slot_end)
         VALUES ($1, '2027-01-06T09:00:00+05:00', '2027-01-06T17:00:00+05:00')
         ON CONFLICT (student_id) DO NOTHING`,
        [u.id]
      );

      return { ...u, challanNumber: challanNum, feeStatus, feeAmount };
    });

    res.status(201).json({
      student: {
        id: created.id,
        name: created.name,
        rollNumber: created.roll_number,
        email: created.email,
        semester: created.semester,
        program: created.program,
        department: created.department,
        feeDefaulter: created.fee_defaulter,
        feeStatus: created.feeStatus,
        challanNumber: created.challanNumber,
        feeAmount: created.feeAmount,
        registeredCredits: 0,
        cgpa: 0,
      },
      message: `Student ${created.name} (${created.roll_number}) added with Spring 2027 challan ${created.challanNumber}.`,
    });
  } catch (e) {
    if (e.code === '23505') throw new AppError(409, 'DUPLICATE', 'A user with that Roll Number or email already exists.');
    throw e;
  }
}));

router.patch('/students/:id', admin, ah(async (req, res) => {
  const id = parseInt(req.params.id, 10) || 0;
  const b = req.body || {};

  const out = await tx(async (db) => {
    const { rows: [cur] } = await db.query(
      `SELECT * FROM users WHERE id = $1 AND role = 'student' FOR UPDATE`,
      [id]
    );
    if (!cur) throw new AppError(404, 'NOT_FOUND', 'Student not found.');

    const name = b.name !== undefined ? String(b.name || '').trim() : cur.name;
    const rollNumber = b.rollNumber !== undefined ? String(b.rollNumber || '').trim().toUpperCase() : cur.roll_number;
    const email = b.email !== undefined ? String(b.email || '').trim().toLowerCase() : cur.email;
    const semester = b.semester !== undefined ? parseInt(b.semester, 10) : cur.semester;
    const program = b.program !== undefined ? (String(b.program || '').trim().toUpperCase() || cur.program) : cur.program;
    const department = b.department !== undefined ? (String(b.department || '').trim() || cur.department) : cur.department;
    const feeDefaulter = b.feeDefaulter !== undefined ? !!b.feeDefaulter : cur.fee_defaulter;

    if (!name) throw new AppError(400, 'BAD_INPUT', 'Student name is required.');
    if (!rollNumber || rollNumber.length < 4) throw new AppError(400, 'BAD_INPUT', 'Valid Roll Number is required.');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'BAD_INPUT', 'Valid email is required.');
    if (Number.isNaN(semester) || semester < 1 || semester > 8) throw new AppError(400, 'BAD_INPUT', 'Semester must be 1–8.');

    let passwordHash = cur.password_hash;
    if (b.password !== undefined && String(b.password).trim() !== '') {
      const pw = String(b.password).trim();
      if (pw.length < 6) throw new AppError(400, 'BAD_INPUT', 'New password must be at least 6 characters.');
      passwordHash = await bcrypt.hash(pw, 10);
    }

    const { rows: [u] } = await db.query(
      `UPDATE users
          SET name = $2, roll_number = $3, email = $4, password_hash = $5,
              semester = $6, program = $7, department = $8, fee_defaulter = $9
        WHERE id = $1
        RETURNING id, name, roll_number, email, semester, program, department, fee_defaulter`,
      [id, name, rollNumber, email, passwordHash, semester, program, department, feeDefaulter]
    );

    if (b.feeStatus && ['generated', 'paid', 'rejected'].includes(b.feeStatus)) {
      const { rows: [ch] } = await db.query('SELECT * FROM challans WHERE student_id = $1 FOR UPDATE', [id]);
      if (ch) {
        let code = ch.verification_code;
        if (b.feeStatus === 'paid' && !code) {
          code = verificationCode(8);
        }
        await db.query(
          `UPDATE challans
              SET status = $2::text,
                  paid_at = CASE WHEN $2::text = 'paid' THEN COALESCE(paid_at, now()) ELSE paid_at END,
                  verification_code = CASE WHEN $2::text = 'paid' THEN $3::text ELSE verification_code END
            WHERE id = $1`,
          [ch.id, b.feeStatus, code]
        );
      }
    }

    return u;
  }).catch((e) => {
    if (e.code === '23505') throw new AppError(409, 'DUPLICATE', 'Roll Number or email already belongs to another user.');
    throw e;
  });

  res.json({
    student: {
      id: out.id,
      name: out.name,
      rollNumber: out.roll_number,
      email: out.email,
      semester: out.semester,
      program: out.program,
      department: out.department,
      feeDefaulter: out.fee_defaulter,
    },
    message: `Student ${out.name} (${out.roll_number}) updated.`,
  });
}));

router.delete('/students/:id', admin, ah(async (req, res) => {
  const id = parseInt(req.params.id, 10) || 0;
  const deleted = await tx(async (db) => {
    const { rows: [cur] } = await db.query(
      `SELECT id, name, roll_number FROM users WHERE id = $1 AND role = 'student' FOR UPDATE`,
      [id]
    );
    if (!cur) throw new AppError(404, 'NOT_FOUND', 'Student not found.');

    // Release seats for any active registered courses
    const { rows: regCourses } = await db.query(
      `SELECT course_id FROM registrations WHERE student_id = $1 AND status = 'registered'`,
      [id]
    );
    for (const r of regCourses) {
      await db.query(
        `UPDATE courses SET enrolled_count = GREATEST(0, enrolled_count - 1) WHERE id = $1`,
        [r.course_id]
      );
    }

    const { rows: [attTbl] } = await db.query(`SELECT to_regclass('public.attendance') IS NOT NULL AS ok`);
    if (attTbl && attTbl.ok) {
      await db.query('DELETE FROM attendance WHERE student_id = $1', [id]);
    }
    await db.query('DELETE FROM notifications WHERE student_id = $1', [id]);
    await db.query('DELETE FROM exam_attempts WHERE student_id = $1', [id]);
    await db.query('DELETE FROM results WHERE student_id = $1', [id]);
    await db.query('DELETE FROM registrations WHERE student_id = $1', [id]);
    await db.query('DELETE FROM registration_slots WHERE student_id = $1', [id]);
    await db.query('DELETE FROM challans WHERE student_id = $1', [id]);
    await db.query('DELETE FROM users WHERE id = $1', [id]);
    return cur;
  });
  courses.invalidate();
  res.json({ message: `Student ${deleted.name} (${deleted.roll_number}) removed.` });
}));

/* ---------------- Teachers (List + Add + Edit + Delete + Course Assignments) ---------------- */
async function loadAssignedCoursesMap(teacherIds) {
  await ensureTeacherTables();
  if (!teacherIds.length) return {};
  const { rows } = await query(
    `SELECT tc.teacher_id, tc.assigned_at,
            c.id, c.code, c.title, c.semester, c.credit_hours, c.enrolled_count, c.total_seats
       FROM teacher_courses tc
       JOIN courses c ON c.id = tc.course_id
      WHERE tc.teacher_id = ANY($1::int[])
      ORDER BY c.semester, c.code`,
    [teacherIds]
  );
  const map = {};
  for (const r of rows) {
    if (!map[r.teacher_id]) map[r.teacher_id] = [];
    map[r.teacher_id].push({
      id: r.id,
      code: r.code,
      title: r.title,
      semester: r.semester,
      creditHours: r.credit_hours,
      enrolledCount: r.enrolled_count,
      totalSeats: r.total_seats,
      assignedAt: r.assigned_at,
    });
  }
  return map;
}

router.get('/teachers', admin, ah(async (req, res) => {
  await ensureTeacherTables();
  const { page, limit, offset } = parsePaging(req.query);
  const s = `%${String(req.query.search || '').trim()}%`;
  const { rows } = await query(
    `SELECT u.id, u.name, u.roll_number, u.email, u.department, u.created_at,
            count(*) OVER()::int AS total
       FROM users u
      WHERE u.role = 'teacher'
        AND (u.name ILIKE $1 OR u.roll_number ILIKE $1 OR u.email ILIKE $1 OR COALESCE(u.department, '') ILIKE $1)
      ORDER BY u.roll_number LIMIT $2 OFFSET $3`,
    [s, limit, offset]
  );
  const assignedMap = await loadAssignedCoursesMap(rows.map((r) => r.id));
  res.json({
    page,
    limit,
    total: rows[0] ? rows[0].total : 0,
    items: rows.map((t) => ({
      id: t.id,
      name: t.name,
      rollNumber: t.roll_number,
      email: t.email,
      department: t.department || 'Computer Science',
      createdAt: t.created_at,
      assignedCourses: assignedMap[t.id] || [],
    })),
  });
}));

router.post('/teachers', admin, ah(async (req, res) => {
  await ensureTeacherTables();
  const b = req.body || {};
  const name = String(b.name || '').trim();
  const rollNumber = String(b.rollNumber || '').trim().toUpperCase();
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '').trim();
  const department = String(b.department || 'Computer Science').trim() || 'Computer Science';
  const courseIds = Array.isArray(b.courseIds)
    ? [...new Set(b.courseIds.map((x) => parseInt(x, 10)).filter((x) => x > 0))]
    : [];

  if (!name) throw new AppError(400, 'BAD_INPUT', 'Teacher name is required.');
  if (!rollNumber || rollNumber.length < 3) throw new AppError(400, 'BAD_INPUT', 'Faculty / Staff ID is required (e.g. TCH-002).');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'BAD_INPUT', 'Valid university email is required.');
  if (password.length < 6) throw new AppError(400, 'BAD_INPUT', 'Password must be at least 6 characters.');

  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const t = await tx(async (db) => {
      const { rows: [created] } = await db.query(
        `INSERT INTO users (name, roll_number, email, password_hash, role, department)
         VALUES ($1,$2,$3,$4,'teacher',$5)
         RETURNING id, name, roll_number, email, department, created_at`,
        [name, rollNumber, email, passwordHash, department]
      );
      if (courseIds.length) {
        await db.query(
          `INSERT INTO teacher_courses (teacher_id, course_id)
           SELECT $1, c.id FROM courses c WHERE c.id = ANY($2::int[])
           ON CONFLICT (teacher_id, course_id) DO NOTHING`,
          [created.id, courseIds]
        );
      }
      return created;
    });
    const assignedMap = await loadAssignedCoursesMap([t.id]);
    res.status(201).json({
      teacher: {
        id: t.id,
        name: t.name,
        rollNumber: t.roll_number,
        email: t.email,
        department: t.department,
        createdAt: t.created_at,
        assignedCourses: assignedMap[t.id] || [],
      },
      message: `Faculty member ${t.name} (${t.roll_number}) added.`,
    });
  } catch (e) {
    if (e.code === '23505') throw new AppError(409, 'DUPLICATE', 'A user with that Staff ID or email already exists.');
    throw e;
  }
}));

router.post('/teachers/:id/courses', admin, ah(async (req, res) => {
  await ensureTeacherTables();
  const teacherId = parseInt(req.params.id, 10) || 0;
  const courseId = parseInt(req.body && req.body.courseId, 10) || 0;
  if (!courseId) throw new AppError(400, 'BAD_INPUT', 'courseId is required.');

  const [{ rows: [teacher] }, { rows: [course] }] = await Promise.all([
    query(`SELECT id, name, roll_number FROM users WHERE id = $1 AND role = 'teacher'`, [teacherId]),
    query(`SELECT id, code, title FROM courses WHERE id = $1`, [courseId]),
  ]);
  if (!teacher) throw new AppError(404, 'NOT_FOUND', 'Teacher not found.');
  if (!course) throw new AppError(404, 'NOT_FOUND', 'Course not found.');

  try {
    await query(
      `INSERT INTO teacher_courses (teacher_id, course_id) VALUES ($1, $2)`,
      [teacherId, courseId]
    );
  } catch (e) {
    if (e.code === '23505') {
      throw new AppError(409, 'ALREADY_ASSIGNED', `${teacher.name} is already assigned to teach ${course.code}.`);
    }
    throw e;
  }

  const assignedMap = await loadAssignedCoursesMap([teacherId]);
  res.status(201).json({
    assignedCourses: assignedMap[teacherId] || [],
    message: `Assigned ${course.code} (${course.title}) to ${teacher.name}.`,
  });
}));

router.delete('/teachers/:id/courses/:courseId', admin, ah(async (req, res) => {
  await ensureTeacherTables();
  const teacherId = parseInt(req.params.id, 10) || 0;
  const courseId = parseInt(req.params.courseId, 10) || 0;

  const [{ rows: [teacher] }, { rows: [course] }] = await Promise.all([
    query(`SELECT id, name, roll_number FROM users WHERE id = $1 AND role = 'teacher'`, [teacherId]),
    query(`SELECT id, code, title FROM courses WHERE id = $1`, [courseId]),
  ]);
  if (!teacher) throw new AppError(404, 'NOT_FOUND', 'Teacher not found.');
  if (!course) throw new AppError(404, 'NOT_FOUND', 'Course not found.');

  const { rows } = await query(
    `DELETE FROM teacher_courses WHERE teacher_id = $1 AND course_id = $2 RETURNING id`,
    [teacherId, courseId]
  );
  if (!rows.length) {
    throw new AppError(404, 'NOT_ASSIGNED', `${teacher.name} is not currently assigned to ${course.code}.`);
  }

  const assignedMap = await loadAssignedCoursesMap([teacherId]);
  res.json({
    assignedCourses: assignedMap[teacherId] || [],
    message: `Removed ${course.code} from ${teacher.name}'s teaching assignments.`,
  });
}));

router.patch('/teachers/:id', admin, ah(async (req, res) => {
  const id = parseInt(req.params.id, 10) || 0;
  const b = req.body || {};
  const { rows: [cur] } = await query(`SELECT * FROM users WHERE id = $1 AND role = 'teacher'`, [id]);
  if (!cur) throw new AppError(404, 'NOT_FOUND', 'Teacher not found.');

  const name = b.name !== undefined ? String(b.name || '').trim() : cur.name;
  const rollNumber = b.rollNumber !== undefined ? String(b.rollNumber || '').trim().toUpperCase() : cur.roll_number;
  const email = b.email !== undefined ? String(b.email || '').trim().toLowerCase() : cur.email;
  const department = b.department !== undefined ? (String(b.department || '').trim() || cur.department) : cur.department;

  if (!name) throw new AppError(400, 'BAD_INPUT', 'Teacher name is required.');
  if (!rollNumber || rollNumber.length < 3) throw new AppError(400, 'BAD_INPUT', 'Valid Staff ID is required.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'BAD_INPUT', 'Valid email is required.');

  let passwordHash = cur.password_hash;
  if (b.password !== undefined && String(b.password).trim() !== '') {
    const pw = String(b.password).trim();
    if (pw.length < 6) throw new AppError(400, 'BAD_INPUT', 'New password must be at least 6 characters.');
    passwordHash = await bcrypt.hash(pw, 10);
  }

  try {
    const { rows: [t] } = await query(
      `UPDATE users
          SET name = $2, roll_number = $3, email = $4, password_hash = $5, department = $6
        WHERE id = $1 AND role = 'teacher'
        RETURNING id, name, roll_number, email, department, created_at`,
      [id, name, rollNumber, email, passwordHash, department]
    );
    res.json({
      teacher: {
        id: t.id,
        name: t.name,
        rollNumber: t.roll_number,
        email: t.email,
        department: t.department,
        createdAt: t.created_at,
      },
      message: `Faculty member ${t.name} (${t.roll_number}) updated.`,
    });
  } catch (e) {
    if (e.code === '23505') throw new AppError(409, 'DUPLICATE', 'Staff ID or email already belongs to another user.');
    throw e;
  }
}));

router.delete('/teachers/:id', admin, ah(async (req, res) => {
  const id = parseInt(req.params.id, 10) || 0;
  const deleted = await tx(async (db) => {
    const { rows: [cur] } = await db.query(
      `SELECT id, name, roll_number FROM users WHERE id = $1 AND role = 'teacher' FOR UPDATE`,
      [id]
    );
    if (!cur) throw new AppError(404, 'NOT_FOUND', 'Teacher not found.');
    const { rows: [attTbl] } = await db.query(`SELECT to_regclass('public.attendance') IS NOT NULL AS ok`);
    if (attTbl && attTbl.ok) {
      await db.query('UPDATE attendance SET marked_by = NULL WHERE marked_by = $1', [id]);
    }
    await db.query('DELETE FROM users WHERE id = $1', [id]);
    return cur;
  });
  res.json({ message: `Faculty member ${deleted.name} (${deleted.roll_number}) removed.` });
}));

/* ---------------- Courses ---------------- */
const courseShape = (c) => ({
  id: c.id, code: c.code, title: c.title, creditHours: c.credit_hours, semester: c.semester, department: c.department,
  totalSeats: c.total_seats, enrolledCount: c.enrolled_count, remainingSeats: c.total_seats - c.enrolled_count,
  waitlisted: c.waitlisted != null ? Number(c.waitlisted) : undefined,
});

// lightweight list for dropdowns (admin sees all courses; teacher sees only assigned courses)
router.get('/course-options', requireRole('admin', 'teacher'), ah(async (req, res) => {
  await ensureTeacherTables();
  const { rows } = req.user.role === 'teacher'
    ? await query(
        `SELECT c.id, c.code, c.title, c.semester, c.credit_hours AS "creditHours",
                c.enrolled_count AS "enrolledCount", c.total_seats AS "totalSeats"
           FROM teacher_courses tc
           JOIN courses c ON c.id = tc.course_id
          WHERE tc.teacher_id = $1
          ORDER BY c.semester, c.code`,
        [req.user.id]
      )
    : await query(
        `SELECT id, code, title, semester, credit_hours AS "creditHours",
                enrolled_count AS "enrolledCount", total_seats AS "totalSeats"
           FROM courses ORDER BY semester, code`
      );
  res.json({ courses: rows });
}));

router.get('/courses', admin, ah(async (req, res) => {
  const { page, limit, offset } = parsePaging(req.query);
  const s = `%${String(req.query.search || '').trim()}%`;
  const sem = parseInt(req.query.semester, 10) || null;
  const { rows } = await query(
    `SELECT c.*, (SELECT count(*) FROM registrations r WHERE r.course_id = c.id AND r.status = 'waitlisted') AS waitlisted,
            count(*) OVER()::int AS total
       FROM courses c WHERE (c.code ILIKE $1 OR c.title ILIKE $1) AND ($4::int IS NULL OR c.semester = $4)
      ORDER BY c.semester, c.code LIMIT $2 OFFSET $3`, [s, limit, offset, sem]);
  res.json({ page, limit, total: rows[0] ? rows[0].total : 0, items: rows.map(courseShape) });
}));

function courseInput(b, partial) {
  const out = {};
  if (!partial || b.code !== undefined) {
    out.code = String(b.code || '').trim().toUpperCase();
    if (!/^[A-Z]{2,5}\d{3}$/.test(out.code)) throw new AppError(400, 'BAD_INPUT', 'Course code must look like CSC123.');
  }
  if (!partial || b.title !== undefined) {
    out.title = String(b.title || '').trim();
    if (!out.title) throw new AppError(400, 'BAD_INPUT', 'Title is required.');
  }
  for (const [k, col, min, max] of [['creditHours', 'credit_hours', 1, 6], ['semester', 'semester', 1, 8], ['totalSeats', 'total_seats', 0, 1000]]) {
    if (!partial || b[k] !== undefined) {
      const v = parseInt(b[k], 10);
      if (Number.isNaN(v) || v < min || v > max) throw new AppError(400, 'BAD_INPUT', `${k} must be between ${min} and ${max}.`);
      out[col] = v;
    }
  }
  if (b.department !== undefined) out.department = String(b.department || '').trim() || null;
  return out;
}

router.post('/courses', admin, ah(async (req, res) => {
  const c = courseInput(req.body || {}, false);
  try {
    const { rows } = await query(
      `INSERT INTO courses (code, title, credit_hours, semester, department, total_seats)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [c.code, c.title, c.credit_hours, c.semester, c.department || 'Computing', c.total_seats]);
    courses.invalidate();
    res.status(201).json({ course: courseShape(rows[0]) });
  } catch (e) {
    if (e.code === '23505') throw new AppError(409, 'DUPLICATE', `Course ${c.code} already exists.`);
    throw e;
  }
}));

router.patch('/courses/:id', admin, ah(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const c = courseInput(req.body || {}, true);
  delete c.code; delete c.semester; // code and semester are fixed once registrations exist
  const keys = Object.keys(c);
  if (!keys.length) throw new AppError(400, 'BAD_INPUT', 'Nothing to update.');
  const course = await tx(async (db) => {
    const { rows: [cur] } = await db.query('SELECT * FROM courses WHERE id = $1 FOR UPDATE', [id]);
    if (!cur) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
    if (c.total_seats !== undefined && c.total_seats < cur.enrolled_count) {
      throw new AppError(422, 'SEATS_BELOW_ENROLLED', `Seats cannot be lower than the ${cur.enrolled_count} students already enrolled.`);
    }
    const sets = keys.map((k, i) => `${k} = $${i + 2}`).join(', ');
    const { rows } = await db.query(`UPDATE courses SET ${sets} WHERE id = $1 RETURNING *`, [id, ...keys.map((k) => c[k])]);
    return rows[0];
  });
  courses.invalidate();
  res.json({ course: courseShape(course) });
}));

async function courseRegs(id) {
  const { rows: [course] } = await query('SELECT id, code, title, total_seats, enrolled_count FROM courses WHERE id = $1', [id]);
  if (!course) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
  const { rows } = await query(
    `SELECT r.id, r.status, r.created_at, u.roll_number, u.name, u.email, u.program, u.semester
       FROM registrations r JOIN users u ON u.id = r.student_id
      WHERE r.course_id = $1 AND r.status IN ('registered','waitlisted')
      ORDER BY r.status, r.created_at`, [id]);
  return { course, rows };
}

router.get('/courses/:id/registrations', admin, ah(async (req, res) => {
  const { course, rows } = await courseRegs(parseInt(req.params.id, 10) || 0);
  res.json({
    course: { id: course.id, code: course.code, title: course.title, totalSeats: course.total_seats, enrolledCount: course.enrolled_count },
    items: rows.map((r) => ({ id: r.id, status: r.status, createdAt: r.created_at, rollNumber: r.roll_number,
      name: r.name, email: r.email, semester: r.semester, program: r.program })),
  });
}));

router.get('/courses/:id/registrations.csv', admin, ah(async (req, res) => {
  const { course, rows } = await courseRegs(parseInt(req.params.id, 10) || 0);
  sendCsv(res, `${course.code}_registrations.csv`, [
    { label: 'Roll Number', key: 'roll_number' }, { label: 'Name', key: 'name' }, { label: 'Email', key: 'email' },
    { label: 'Program', key: 'program' }, { label: 'Status', key: 'status' }, { label: 'Registered At', key: 'created_at' },
  ], rows);
}));

/* ---------------- Challans ---------------- */
router.get('/challans', admin, ah(async (req, res) => {
  const { page, limit, offset } = parsePaging(req.query);
  const s = `%${String(req.query.search || '').trim()}%`;
  const status = ['generated', 'paid', 'rejected'].includes(req.query.status) ? req.query.status : null;
  const { rows } = await query(
    `SELECT ch.id, ch.challan_number, ch.term, ch.amount, ch.due_date, ch.status, ch.paid_at, ch.verification_code,
            u.roll_number, u.name, u.semester, count(*) OVER()::int AS total
       FROM challans ch JOIN users u ON u.id = ch.student_id
      WHERE ($1::text IS NULL OR ch.status = $1) AND (ch.challan_number ILIKE $2 OR u.roll_number ILIKE $2 OR u.name ILIKE $2)
      ORDER BY ch.challan_number LIMIT $3 OFFSET $4`, [status, s, limit, offset]);
  res.json({
    page, limit, total: rows[0] ? rows[0].total : 0,
    items: rows.map((c) => ({ id: c.id, challanNumber: c.challan_number, term: c.term, amount: c.amount, dueDate: c.due_date,
      status: c.status, paidAt: c.paid_at, verificationCode: c.status === 'paid' ? c.verification_code : null,
      rollNumber: c.roll_number, name: c.name, semester: c.semester })),
  });
}));

router.get('/challans.csv', admin, ah(async (req, res) => {
  const s = `%${String(req.query.search || '').trim()}%`;
  const status = ['generated', 'paid', 'rejected'].includes(req.query.status) ? req.query.status : null;
  const { rows } = await query(
    `SELECT ch.challan_number, ch.term, ch.amount, ch.due_date, ch.status, ch.paid_at, u.roll_number, u.name, u.semester
       FROM challans ch JOIN users u ON u.id = ch.student_id
      WHERE ($1::text IS NULL OR ch.status = $1) AND (ch.challan_number ILIKE $2 OR u.roll_number ILIKE $2 OR u.name ILIKE $2)
      ORDER BY ch.challan_number`, [status, s]);
  sendCsv(res, `challans_${status || 'all'}.csv`, [
    { label: 'Challan Number', key: 'challan_number' }, { label: 'Roll Number', key: 'roll_number' },
    { label: 'Student Name', key: 'name' }, { label: 'Semester', key: 'semester' }, { label: 'Term', key: 'term' },
    { label: 'Amount PKR', key: 'amount' }, { label: 'Due Date', key: 'due_date' }, { label: 'Status', key: 'status' },
    { label: 'Paid At', key: 'paid_at' },
  ], rows);
}));

router.patch('/challans/:id/reject', admin, ah(async (req, res) => {
  const { rows } = await query(
    `UPDATE challans SET status = 'rejected' WHERE id = $1 AND status <> 'rejected' RETURNING id, challan_number, status`,
    [parseInt(req.params.id, 10) || 0]);
  if (!rows[0]) throw new AppError(404, 'NOT_FOUND', 'Challan not found or already rejected.');
  res.json({ challan: { id: rows[0].id, challanNumber: rows[0].challan_number, status: rows[0].status } });
}));

/* ---------------- Registration windows + slots ---------------- */
router.get('/windows', admin, ah(async (req, res) => {
  const [{ rows }, { rows: s }] = await Promise.all([
    query('SELECT semester, start_time, end_time, is_open FROM registration_windows ORDER BY semester'),
    query(`SELECT value FROM settings WHERE key = 'enforce_slots'`),
  ]);
  res.json({
    windows: rows.map((w) => ({ semester: w.semester, opensAt: w.start_time, closesAt: w.end_time, isOpen: w.is_open })),
    enforceSlots: s[0] ? s[0].value === 'true' : false,
  });
}));

router.patch('/window', admin, ah(async (req, res) => {
  const semester = parseInt(req.body && req.body.semester, 10);
  const isOpen = !!(req.body && req.body.isOpen);
  const { rows } = await query(
    'UPDATE registration_windows SET is_open = $2 WHERE semester = $1 RETURNING semester, is_open', [semester, isOpen]);
  if (!rows[0]) throw new AppError(404, 'NOT_FOUND', `No registration window for semester ${semester}.`);
  res.json({ semester: rows[0].semester, isOpen: rows[0].is_open, message: `Semester ${semester} window ${isOpen ? 'opened' : 'closed'}.` });
}));

router.patch('/settings/enforce-slots', admin, ah(async (req, res) => {
  const v = req.body && (req.body.value === true || req.body.value === 'true') ? 'true' : 'false';
  await query(`INSERT INTO settings (key, value) VALUES ('enforce_slots', $1) ON CONFLICT (key) DO UPDATE SET value = $1`, [v]);
  res.json({ enforceSlots: v === 'true' });
}));

/* ---------------- Exams + date sheet ---------------- */
router.get('/exams', requireRole('admin', 'teacher'), ah(async (req, res) => {
  const ctx = await clash.loadContext({ query });
  const { byExam } = clash.allClashes(ctx);
  const { rows } = await query(
    `SELECT e.id, e.course_id, c.code, c.title AS course_title, c.semester, e.title, e.type, e.date, e.start_time,
            e.duration_minutes, e.room, e.total_marks, e.opens_at, e.closes_at, e.is_date_sheet_published,
            e.is_result_published, e.is_revised, jsonb_array_length(e.questions) AS question_count,
            (SELECT count(*) FROM exam_attempts a WHERE a.exam_id = e.id)::int AS attempts,
            (SELECT count(*) FROM exam_attempts a WHERE a.exam_id = e.id AND a.status <> 'in_progress')::int AS graded
       FROM exams e JOIN courses c ON c.id = e.course_id
      ORDER BY e.type = 'quiz', e.date, e.start_time, e.opens_at, c.code`);
  const items = rows.map((e) => ({
    id: e.id, courseId: e.course_id, courseCode: e.code, courseTitle: e.course_title, semester: e.semester, title: e.title,
    type: e.type, date: e.date, startTime: e.start_time ? String(e.start_time).slice(0, 5) : null,
    durationMinutes: e.duration_minutes, room: e.room, totalMarks: e.total_marks, opensAt: e.opens_at, closesAt: e.closes_at,
    isDateSheetPublished: e.is_date_sheet_published, isResultPublished: e.is_result_published, isRevised: e.is_revised,
    questionCount: e.question_count, attempts: e.attempts, graded: e.graded, clashes: byExam[e.id] || [],
  }));
  res.json({
    dateSheet: items.filter((i) => i.type !== 'quiz'),
    quizzes: items.filter((i) => i.type === 'quiz'),
    dateSheetPublished: items.some((i) => i.type !== 'quiz' && i.isDateSheetPublished),
  });
}));

function dateSheetInput(b, partial) {
  const o = {};
  if (!partial || b.courseId !== undefined) { o.course_id = parseInt(b.courseId, 10); if (!o.course_id) throw new AppError(400, 'BAD_INPUT', 'Course is required.'); }
  if (!partial || b.type !== undefined) { o.type = b.type; if (!['midterm', 'final'].includes(o.type)) throw new AppError(400, 'BAD_INPUT', 'Type must be midterm or final.'); }
  if (!partial || b.date !== undefined) { o.date = String(b.date || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(o.date)) throw new AppError(400, 'BAD_INPUT', 'Date must be YYYY-MM-DD.'); }
  if (!partial || b.startTime !== undefined) { o.start_time = String(b.startTime || '').slice(0, 5); if (!/^\d{2}:\d{2}$/.test(o.start_time)) throw new AppError(400, 'BAD_INPUT', 'Start time must be HH:MM.'); }
  if (!partial || b.durationMinutes !== undefined) { o.duration_minutes = parseInt(b.durationMinutes, 10); if (!(o.duration_minutes > 0 && o.duration_minutes <= 600)) throw new AppError(400, 'BAD_INPUT', 'Duration must be 1–600 minutes.'); }
  if (!partial || b.room !== undefined) { o.room = String(b.room || '').trim(); if (!o.room) throw new AppError(400, 'BAD_INPUT', 'Room is required.'); }
  if (!partial || b.totalMarks !== undefined) { o.total_marks = parseInt(b.totalMarks, 10); if (!(o.total_marks > 0)) throw new AppError(400, 'BAD_INPUT', 'Total marks must be positive.'); }
  if (b.title !== undefined) o.title = String(b.title || '').trim();
  return o;
}

function quizInput(b) {
  const courseId = parseInt(b.courseId, 10);
  const title = String(b.title || '').trim();
  const duration = parseInt(b.durationMinutes, 10);
  const opensAt = new Date(b.opensAt), closesAt = new Date(b.closesAt);
  if (!courseId) throw new AppError(400, 'BAD_INPUT', 'Course is required.');
  if (!title) throw new AppError(400, 'BAD_INPUT', 'Title is required.');
  if (!(duration > 0 && duration <= 300)) throw new AppError(400, 'BAD_INPUT', 'Duration must be 1–300 minutes.');
  if (Number.isNaN(opensAt.getTime()) || Number.isNaN(closesAt.getTime()) || closesAt <= opensAt) {
    throw new AppError(400, 'BAD_INPUT', 'Provide a valid open time and a close time after it.');
  }
  const qs = Array.isArray(b.questions) ? b.questions : [];
  if (qs.length < 10) throw new AppError(400, 'BAD_INPUT', `An online exam needs at least 10 questions (got ${qs.length}).`);
  const questions = qs.map((q, i) => {
    const text = String(q.text || '').trim();
    const options = Array.isArray(q.options) ? q.options.map((o) => String(o || '').trim()) : [];
    const correctIndex = parseInt(q.correctIndex, 10);
    const marks = Number(q.marks || 1);
    if (!text || options.length !== 4 || options.some((o) => !o)) throw new AppError(400, 'BAD_INPUT', `Question ${i + 1} needs text and 4 options.`);
    if (!(correctIndex >= 0 && correctIndex < 4)) throw new AppError(400, 'BAD_INPUT', `Question ${i + 1} needs a correct option.`);
    if (!(marks > 0)) throw new AppError(400, 'BAD_INPUT', `Question ${i + 1} marks must be positive.`);
    return { text, options, correctIndex, marks };
  });
  return { courseId, title, duration, opensAt, closesAt, questions, total: questions.reduce((s, q) => s + q.marks, 0) };
}

// Create date-sheet entry (admin) or online quiz (admin/teacher)
router.post('/exams', requireRole('admin', 'teacher'), ah(async (req, res) => {
  const b = req.body || {};
  if (b.type === 'quiz') {
    await ensureTeacherTables();
    const q = quizInput(b);
    const { rows: [c] } = await query('SELECT id, code FROM courses WHERE id = $1', [q.courseId]);
    if (!c) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
    if (req.user.role === 'teacher') {
      const { rows: assigned } = await query(
        'SELECT 1 FROM teacher_courses WHERE teacher_id = $1 AND course_id = $2',
        [req.user.id, q.courseId]
      );
      if (!assigned.length) {
        throw new AppError(403, 'NOT_ASSIGNED_COURSE', `You are not assigned to teach ${c.code}.`);
      }
    }
    const { rows } = await query(
      `INSERT INTO exams (course_id, title, type, duration_minutes, total_marks, questions, opens_at, closes_at)
       VALUES ($1,$2,'quiz',$3,$4,$5,$6,$7) RETURNING id`,
      [q.courseId, q.title, q.duration, q.total, JSON.stringify(q.questions), q.opensAt, q.closesAt]);
    return res.status(201).json({ id: rows[0].id, message: `Online exam "${q.title}" created with ${q.questions.length} questions.` });
  }
  if (req.user.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'Only the admin can edit the date sheet.');
  const o = dateSheetInput(b, false);
  const out = await tx(async (db) => {
    await db.query('LOCK TABLE exams IN SHARE ROW EXCLUSIVE MODE'); // serialize date-sheet edits
    const { rows: [course] } = await db.query('SELECT id, code, title, semester FROM courses WHERE id = $1', [o.course_id]);
    if (!course) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
    const ctx = await clash.loadContext(db);
    const conflicts = clash.conflictsFor({ ...o, code: course.code, semester: course.semester }, ctx);
    if (conflicts.length) throw new AppError(409, 'CLASH', 'This entry clashes with the date sheet.', { conflicts });
    const published = ctx.entries.length > 0 && (await db.query(
      `SELECT bool_or(is_date_sheet_published) AS p FROM exams WHERE type IN ('midterm','final')`)).rows[0].p;
    const title = o.title || `${o.type === 'final' ? 'Final' : 'Midterm'} Exam - ${course.title}`;
    const { rows: [e] } = await db.query(
      `INSERT INTO exams (course_id, title, type, date, start_time, duration_minutes, room, total_marks, is_date_sheet_published, is_revised)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9) RETURNING id`,
      [o.course_id, title, o.type, o.date, o.start_time, o.duration_minutes, o.room, o.total_marks, !!published]);
    if (published) await notifyCourse(db, o.course_id, `Date sheet revised: ${course.code} ${o.type} added on ${o.date} at ${o.start_time} in ${o.room}.`);
    return { id: e.id };
  });
  res.status(201).json({ ...out, message: 'Date sheet entry created.' });
}));

async function notifyCourse(db, courseId, message) {
  await db.query(
    `INSERT INTO notifications (student_id, message)
     SELECT student_id, $2 FROM registrations WHERE course_id = $1 AND status = 'registered'`, [courseId, message]);
}

router.patch('/exams/:id', admin, ah(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const o = dateSheetInput(req.body || {}, true);
  const out = await tx(async (db) => {
    await db.query('LOCK TABLE exams IN SHARE ROW EXCLUSIVE MODE');
    const { rows: [cur] } = await db.query(
      `SELECT e.*, c.code, c.semester FROM exams e JOIN courses c ON c.id = e.course_id WHERE e.id = $1`, [id]);
    if (!cur) throw new AppError(404, 'NOT_FOUND', 'Exam not found.');
    if (cur.type === 'quiz') throw new AppError(400, 'BAD_INPUT', 'Online exams cannot be edited here.');
    const next = { ...cur, ...o };
    let course = { code: cur.code, semester: cur.semester };
    if (o.course_id && o.course_id !== cur.course_id) {
      const { rows: [c] } = await db.query('SELECT code, semester FROM courses WHERE id = $1', [o.course_id]);
      if (!c) throw new AppError(404, 'NOT_FOUND', 'Course not found.');
      course = c;
    }
    const ctx = await clash.loadContext(db);
    const conflicts = clash.conflictsFor({ ...next, id, code: course.code, semester: course.semester }, ctx);
    if (conflicts.length) throw new AppError(409, 'CLASH', 'This change clashes with the date sheet.', { conflicts });
    const revised = !!cur.is_date_sheet_published;
    const { rows: [e] } = await db.query(
      `UPDATE exams SET course_id = $2, title = $3, type = $4, date = $5, start_time = $6, duration_minutes = $7,
              room = $8, total_marks = $9, is_revised = is_revised OR $10 WHERE id = $1 RETURNING *`,
      [id, next.course_id, next.title, next.type, next.date, next.start_time, next.duration_minutes, next.room, next.total_marks, revised]);
    if (revised) {
      await notifyCourse(db, e.course_id,
        `Date sheet revised: ${course.code} ${e.type} moved to ${e.date} at ${String(e.start_time).slice(0, 5)} in ${e.room}.`);
    }
    return { id: e.id, revised };
  });
  res.json({ ...out, message: out.revised ? 'Entry updated, marked Revised and students notified.' : 'Entry updated.' });
}));

router.patch('/datesheet/publish', admin, ah(async (req, res) => {
  const out = await tx(async (db) => {
    await db.query('LOCK TABLE exams IN SHARE ROW EXCLUSIVE MODE');
    const ctx = await clash.loadContext(db);
    const { list } = clash.allClashes(ctx);
    if (list.length) {
      throw new AppError(409, 'CLASH', `Cannot publish: ${list.length} clash(es) found. Fix them and publish again.`, { conflicts: list });
    }
    const { rowCount } = await db.query(
      `UPDATE exams SET is_date_sheet_published = true WHERE type IN ('midterm','final')`);
    return { published: rowCount };
  });
  res.json({ ...out, message: `Date sheet published (${out.published} entries).` });
}));

/* ---------------- Results ---------------- */
router.patch('/results/publish', admin, ah(async (req, res) => {
  const examId = parseInt(req.body && req.body.examId, 10);
  const out = await tx(async (db) => {
    const { rows: [exam] } = await db.query(
      `SELECT e.*, c.code, c.title AS course_title, c.credit_hours, c.semester
         FROM exams e JOIN courses c ON c.id = e.course_id WHERE e.id = $1 FOR UPDATE OF e`, [examId]);
    if (!exam) throw new AppError(404, 'NOT_FOUND', 'Exam not found.');
    await X.finalizeAllExpired(db, exam);
    const { rows: attempts } = await db.query(
      `SELECT student_id, score FROM exam_attempts WHERE exam_id = $1 AND status <> 'in_progress'`, [examId]);
    const total = X.totalMarks(exam);
    for (const a of attempts) {
      const g = gradeFor(a.score, total);
      await db.query(
        `INSERT INTO results (student_id, exam_id, course_code, course_title, credit_hours, semester, marks, total_marks,
                              grade, grade_points, source, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'exam',now())
         ON CONFLICT (student_id, exam_id) DO UPDATE SET marks = EXCLUDED.marks, total_marks = EXCLUDED.total_marks,
              grade = EXCLUDED.grade, grade_points = EXCLUDED.grade_points, published_at = now()`,
        [a.student_id, examId, exam.code, exam.course_title, exam.credit_hours, exam.semester, a.score, total, g.grade, g.gradePoints]);
    }
    await db.query('UPDATE exams SET is_result_published = true WHERE id = $1', [examId]);
    return { published: attempts.length, examTitle: exam.title };
  });
  res.json({ ...out, message: `Results published for ${out.examTitle} (${out.published} students).` });
}));

function resultFilter(q) {
  const examId = parseInt(q.examId, 10) || null;
  const courseCode = q.courseCode ? String(q.courseCode).trim().toUpperCase() : null;
  if (!examId && !courseCode) throw new AppError(400, 'BAD_INPUT', 'Provide examId or courseCode.');
  return { examId, courseCode };
}

async function resultRows({ examId, courseCode }) {
  const { rows } = await query(
    `SELECT r.id, r.course_code, r.course_title, r.semester, r.marks, r.total_marks, r.grade, r.grade_points, r.source,
            r.published_at, u.roll_number, u.name
       FROM results r JOIN users u ON u.id = r.student_id
      WHERE ($1::int IS NULL OR r.exam_id = $1) AND ($2::text IS NULL OR r.course_code = $2)
      ORDER BY u.roll_number`, [examId, courseCode]);
  return rows;
}

router.get('/results', admin, ah(async (req, res) => {
  const rows = await resultRows(resultFilter(req.query));
  res.json({ items: rows.map((r) => ({ id: r.id, rollNumber: r.roll_number, name: r.name, courseCode: r.course_code,
    semester: r.semester, marks: r.marks, totalMarks: r.total_marks, percentage: round2((r.marks / r.total_marks) * 100),
    grade: r.grade, gradePoints: r.grade_points, source: r.source })) });
}));

router.get('/results/courses', admin, ah(async (req, res) => {
  const { rows } = await query(
    `SELECT DISTINCT course_code FROM results WHERE published_at IS NOT NULL ORDER BY course_code`);
  res.json({ courses: rows.map((r) => r.course_code) });
}));

router.get('/results/stats', admin, ah(async (req, res) => {
  const rows = await resultRows(resultFilter(req.query));
  const pct = rows.map((r) => (r.marks / r.total_marks) * 100);
  const marks = rows.map((r) => r.marks);
  const passed = rows.filter((r) => r.grade !== 'F').length;
  res.json({
    count: rows.length,
    averageMarks: rows.length ? round2(marks.reduce((a, b) => a + b, 0) / rows.length) : null,
    highestMarks: rows.length ? Math.max(...marks) : null,
    lowestMarks: rows.length ? Math.min(...marks) : null,
    averagePercentage: rows.length ? round2(pct.reduce((a, b) => a + b, 0) / rows.length) : null,
    highestPercentage: rows.length ? round2(Math.max(...pct)) : null,
    lowestPercentage: rows.length ? round2(Math.min(...pct)) : null,
    passRate: rows.length ? round2((passed / rows.length) * 100) : null,
  });
}));

router.get('/results/export.csv', admin, ah(async (req, res) => {
  const f = resultFilter(req.query);
  const rows = await resultRows(f);
  sendCsv(res, `results_${f.courseCode || 'exam' + f.examId}.csv`, [
    { label: 'Roll Number', key: 'roll_number' }, { label: 'Name', key: 'name' }, { label: 'Course', key: 'course_code' },
    { label: 'Semester', key: 'semester' }, { label: 'Marks', key: 'marks' }, { label: 'Total', key: 'total_marks' },
    { label: 'Percentage', get: (r) => round2((r.marks / r.total_marks) * 100) }, { label: 'Grade', key: 'grade' },
    { label: 'Grade Points', key: 'grade_points' }, { label: 'Source', key: 'source' },
  ], rows);
}));

router.patch('/results/:id', admin, ah(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const marks = Number(req.body && req.body.marks);
  const { rows: [r] } = await query('SELECT id, total_marks FROM results WHERE id = $1', [id]);
  if (!r) throw new AppError(404, 'NOT_FOUND', 'Result not found.');
  if (!(marks >= 0 && marks <= r.total_marks)) throw new AppError(400, 'BAD_INPUT', `Marks must be between 0 and ${r.total_marks}.`);
  const g = gradeFor(marks, r.total_marks);
  const { rows } = await query(
    'UPDATE results SET marks = $2, grade = $3, grade_points = $4 WHERE id = $1 RETURNING id, marks, grade, grade_points',
    [id, marks, g.grade, g.gradePoints]);
  res.json({ result: { id: rows[0].id, marks: rows[0].marks, grade: rows[0].grade, gradePoints: rows[0].grade_points },
    message: 'Mark corrected. GPA and CGPA update automatically.' });
}));

module.exports = router;
