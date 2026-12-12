/* Repeatable seed: drops all tables, recreates schema, imports the organizer dataset. */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');

const DATA = path.join(__dirname, '..', 'data');
const load = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));

const TABLES = [
  'teacher_courses', 'attendance', 'notifications', 'results', 'exam_attempts', 'exams', 'settings', 'registration_slots',
  'registration_windows', 'challans', 'registrations', 'courses', 'users',
];

// Batched multi-row INSERT
async function bulkInsert(client, table, columns, rows, batch = 500) {
  for (let i = 0; i < rows.length; i += batch) {
    const chunk = rows.slice(i, i + batch);
    const params = [];
    const values = chunk.map((row) => {
      const ph = row.map((v) => { params.push(v); return `$${params.length}`; });
      return `(${ph.join(',')})`;
    });
    await client.query(`INSERT INTO ${table} (${columns.join(',')}) VALUES ${values.join(',')}`, params);
  }
}

async function main() {
  const t0 = Date.now();
  const users = load('users.json');
  const courses = load('courses.json');
  const registrations = load('registrations.json');
  const challans = load('challans.json');
  const windows = load('registration_windows.json');
  const slots = load('registration_slots.json');
  const dsExams = load('date_sheet_exams.json');
  const online = load('online_exams.json');
  const history = load('results_history.json');
  const catalog = load('course_catalog.json');

  const client = await pool.connect();
  try {
    console.log('Dropping tables...');
    await client.query(`DROP TABLE IF EXISTS ${TABLES.join(', ')} CASCADE`);
    console.log('Creating schema...');
    await client.query(fs.readFileSync(path.join(__dirname, '..', 'src', 'schema.sql'), 'utf8'));

    await client.query('BEGIN');

    // Users: hash each distinct password once (cost 10)
    const hashes = {};
    for (const pw of new Set(users.map((u) => u.password))) hashes[pw] = await bcrypt.hash(pw, 10);
    await bulkInsert(client, 'users',
      ['name', 'roll_number', 'email', 'password_hash', 'role', 'semester', 'department', 'program', 'fee_defaulter'],
      users.map((u) => [u.name, u.rollNumber, u.email.toLowerCase(), hashes[u.password], u.role,
        u.semester === '' || u.semester == null ? null : Number(u.semester),
        u.department || null, u.program || null, !!u.feeDefaulter]));
    const uid = Object.fromEntries((await client.query('SELECT id, roll_number FROM users')).rows.map((r) => [r.roll_number, r.id]));

    await bulkInsert(client, 'courses',
      ['code', 'title', 'credit_hours', 'semester', 'department', 'total_seats', 'enrolled_count'],
      courses.map((c) => [c.code, c.title, c.creditHours, c.semester, c.department, c.totalSeats, c.enrolledCount]));
    const cid = Object.fromEntries((await client.query('SELECT id, code FROM courses')).rows.map((r) => [r.code, r.id]));

    await bulkInsert(client, 'registrations', ['student_id', 'course_id', 'status', 'created_at', 'updated_at'],
      registrations.map((r) => [uid[r.rollNumber], cid[r.courseCode], r.status, r.createdAt, r.createdAt]));
    // keep enrolled_count consistent with registrations
    await client.query(`UPDATE courses c SET enrolled_count =
      (SELECT count(*) FROM registrations r WHERE r.course_id = c.id AND r.status = 'registered')`);

    await bulkInsert(client, 'challans',
      ['challan_number', 'student_id', 'term', 'amount', 'due_date', 'status', 'paid_at', 'verification_code'],
      challans.map((c) => [c.challanNumber, uid[c.rollNumber], c.term, c.amount, c.dueDate, c.status,
        c.paidAt || null, c.verificationCode || null]));

    await bulkInsert(client, 'registration_windows', ['semester', 'start_time', 'end_time', 'is_open'],
      windows.map((w) => [w.semester, w.opensAt, w.closesAt, !!w.isOpen]));

    await bulkInsert(client, 'registration_slots', ['student_id', 'slot_start', 'slot_end'],
      slots.map((s) => [uid[s.rollNumber], s.slotStart, s.slotEnd]));

    await client.query(`INSERT INTO settings (key, value) VALUES ('enforce_slots', 'false')`);

    // Date sheet entries inserted as-is (clashes included, by design)
    await bulkInsert(client, 'exams',
      ['course_id', 'title', 'type', 'date', 'start_time', 'duration_minutes', 'room', 'total_marks',
        'is_date_sheet_published', 'is_result_published'],
      dsExams.map((e) => [cid[e.courseCode], e.title, e.type, e.date, e.startTime, e.durationMinutes, e.room,
        e.totalMarks, false, !!e.isResultPublished]));

    // Online quizzes: windows relative to seed time
    const now = Date.now();
    for (const q of online) {
      await client.query(
        `INSERT INTO exams (course_id, title, type, duration_minutes, total_marks, questions, opens_at, closes_at)
         VALUES ($1,$2,'quiz',$3,$4,$5,$6,$7)`,
        [cid[q.courseCode], q.title, q.durationMinutes, q.totalMarks, JSON.stringify(q.questions),
          new Date(now + q.opensInMinutes * 60000), new Date(now + q.closesInMinutes * 60000)]);
    }

    const titles = Object.fromEntries(catalog.map((c) => [c.courseCode, c.title]));
    await bulkInsert(client, 'results',
      ['student_id', 'course_code', 'course_title', 'credit_hours', 'semester', 'marks', 'total_marks',
        'grade', 'grade_points', 'source', 'published_at'],
      history.map((h) => [uid[h.rollNumber], h.courseCode, titles[h.courseCode] || h.courseCode, h.creditHours,
        h.semester, h.marks, h.totalMarks, h.grade, h.gradePoints, 'history', new Date()]));

    await client.query('COMMIT');

    console.log('\nSeed complete. Row counts:');
    for (const t of [...TABLES].reverse()) {
      const { rows } = await client.query(`SELECT count(*)::int AS n FROM ${t}`);
      console.log(`  ${t.padEnd(22)} ${rows[0].n}`);
    }
    console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
