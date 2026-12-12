/*
 * Load test: N simultaneous registration requests at one small course.
 *   API_URL (default http://localhost:5000), COURSE (default CSC366), N (default 50)
 * Resets the course to its seeded state first, so it is repeatable.
 */
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const { pool } = require('../src/db');

const API = (process.env.API_URL || 'http://localhost:5000').replace(/\/$/, '');
const COURSE = (process.env.COURSE || 'CSC366').toUpperCase();
let N = parseInt(process.env.N || '50', 10);

const DEMO = ['FA24-BCS-001', 'FA24-BCS-002', 'FA24-BCS-003', 'FA24-BSE-001', 'FA24-BAI-001', 'FA24-BAI-002',
  'FA25-BCS-001', 'FA25-BCS-002', 'FA23-BCS-001', 'FA26-BCS-001'];

(async () => {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must match the server under test');
    const seeded = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'registrations.json'), 'utf8'))
      .filter((r) => r.courseCode === COURSE).map((r) => r.rollNumber);

    const { rows: [course] } = await pool.query('SELECT id, code, title, semester, total_seats FROM courses WHERE code = $1', [COURSE]);
    if (!course) throw new Error(`Course ${COURSE} not found`);

    // 1. reset course to seeded state
    await pool.query(
      `DELETE FROM registrations r USING users u
        WHERE r.student_id = u.id AND r.course_id = $1 AND NOT (u.roll_number = ANY($2) AND r.status = 'registered')`,
      [course.id, seeded]);
    await pool.query(
      `UPDATE courses SET enrolled_count = (SELECT count(*) FROM registrations WHERE course_id = $1 AND status = 'registered') WHERE id = $1`,
      [course.id]);
    // 2. make sure the window is open
    await pool.query('UPDATE registration_windows SET is_open = true WHERE semester = $1', [course.semester]);

    // 3. eligible students (paid, not defaulter, not in course, credit room), excluding demo accounts
    const { rows: students } = await pool.query(
      `SELECT u.id, u.roll_number FROM users u
         JOIN challans ch ON ch.student_id = u.id AND ch.status = 'paid'
        WHERE u.role = 'student' AND u.semester = $1 AND NOT u.fee_defaulter AND NOT (u.roll_number = ANY($3))
          AND NOT EXISTS (SELECT 1 FROM registrations r WHERE r.student_id = u.id AND r.course_id = $2 AND r.status IN ('registered','waitlisted'))
          AND (SELECT COALESCE(SUM(c.credit_hours), 0) FROM registrations r JOIN courses c ON c.id = r.course_id
                WHERE r.student_id = u.id AND r.status = 'registered') + (SELECT credit_hours FROM courses WHERE id = $2) <= 18
        ORDER BY u.roll_number`, [course.semester, course.id, DEMO]);
    N = Math.min(N, students.length);
    const picked = students.slice(0, N);

    const { rows: [before] } = await pool.query('SELECT enrolled_count, total_seats FROM courses WHERE id = $1', [course.id]);
    const remaining = before.total_seats - before.enrolled_count;
    console.log(`Target: ${course.code} ${course.title} (semester ${course.semester}) at ${API}`);
    console.log(`Seats before: ${before.enrolled_count}/${before.total_seats} (remaining ${remaining})`);
    console.log(`Eligible students available: ${students.length}; firing ${N} simultaneous requests...`);

    // 4. mint JWTs directly, prepare all requests, release together
    const tokens = picked.map((s) => jwt.sign({ id: s.id, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '10m' }));
    let release;
    const gate = new Promise((r) => { release = r; });
    const t0 = Date.now();
    const jobs = tokens.map(async (t) => {
      await gate;
      try {
        const res = await fetch(`${API}/api/registrations`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
          body: JSON.stringify({ courseId: course.id }),
        });
        const body = await res.json().catch(() => ({}));
        return { status: res.status, code: body.error && body.error.code };
      } catch (e) { return { status: 0, code: e.message }; }
    });
    release();
    const results = await Promise.all(jobs);
    const ms = Date.now() - t0;

    const ok = results.filter((r) => r.status === 201).length;
    const full = results.filter((r) => r.status === 409 && r.code === 'COURSE_FULL').length;
    const other = results.length - ok - full;
    const { rows: [after] } = await pool.query('SELECT enrolled_count, total_seats FROM courses WHERE id = $1', [course.id]);
    const { rows: [cnt] } = await pool.query(
      `SELECT count(*)::int AS n FROM registrations WHERE course_id = $1 AND status = 'registered'`, [course.id]);

    console.log('\n----------------- RESULT -----------------');
    console.log(`Requests sent        : ${results.length} (in ${ms} ms)`);
    console.log(`Succeeded (201)      : ${ok}`);
    console.log(`Rejected - full (409): ${full}`);
    console.log(`Other errors         : ${other}${other ? '  ' + JSON.stringify(results.filter((r) => r.status !== 201 && r.code !== 'COURSE_FULL').slice(0, 5)) : ''}`);
    console.log(`Final enrolled       : ${after.enrolled_count}/${after.total_seats} (registration rows: ${cnt.n})`);
    const pass = ok === remaining && after.enrolled_count === after.total_seats && cnt.n === after.total_seats;
    console.log(pass ? 'PASS: exactly the remaining seats were filled, zero overbooking' : 'FAIL');
    process.exitCode = pass ? 0 : 1;
  } catch (e) {
    console.error('Load test error:', e.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
})();
