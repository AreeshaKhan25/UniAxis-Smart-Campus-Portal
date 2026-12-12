/*
 * Generates self-contained PostgreSQL seed scripts for the Supabase SQL Editor:
 *   1) backend/supabase_seed.sql              (all-in-one script)
 *   2) backend/sql/01_schema_and_core.sql     (schema, RLS, users, courses, registrations, challans, windows, slots, exams)
 *      backend/sql/02_results_history_1.sql   (first half of results_history)
 *      backend/sql/03_results_history_2.sql   (second half of results_history + sequence sync + count check)
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DATA = path.join(__dirname, '..', 'data');
const load = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));

const lit = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  return `'${String(v).replace(/'/g, "''")}'`;
};

function insertStmt(table, cols, rows, chunkSize = 500) {
  if (!rows.length) return '';
  const out = [];
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    const values = slice.map((r) => `  (${r.map(lit).join(', ')})`).join(',\n');
    out.push(`INSERT INTO ${table} (${cols.join(', ')}) VALUES\n${values};\n`);
  }
  return out.join('\n');
}

(async () => {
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

  const hashes = {};
  for (const pw of new Set(users.map((u) => u.password))) {
    hashes[pw] = await bcrypt.hash(pw, 10);
  }

  const uid = {};
  users.forEach((u, idx) => { uid[u.rollNumber] = idx + 1; });

  const cid = {};
  courses.forEach((c, idx) => { cid[c.code] = idx + 1; });

  const titles = Object.fromEntries(catalog.map((c) => [c.courseCode, c.title]));
  const schemaSql = fs.readFileSync(path.join(__dirname, '..', 'src', 'schema.sql'), 'utf8');

  const core = [];
  core.push('-- =====================================================================');
  core.push('-- University Chaos (CITE 2026) — Part 1: Schema, RLS & Core Tables');
  core.push('-- =====================================================================\n');
  core.push('BEGIN;\n');
  core.push('DROP TABLE IF EXISTS notifications, results, exam_attempts, exams, settings, registration_slots, registration_windows, challans, registrations, courses, users CASCADE;\n');
  core.push(schemaSql);

  core.push('\n-- Seed users (passwords hashed with bcrypt cost 10)');
  core.push(insertStmt(
    'users',
    ['id', 'name', 'roll_number', 'email', 'password_hash', 'role', 'semester', 'department', 'program', 'fee_defaulter'],
    users.map((u, i) => [
      i + 1, u.name, u.rollNumber, u.email.toLowerCase(), hashes[u.password], u.role,
      u.semester === '' || u.semester == null ? null : Number(u.semester),
      u.department || null, u.program || null, !!u.feeDefaulter,
    ])
  ));

  core.push('-- Seed courses');
  core.push(insertStmt(
    'courses',
    ['id', 'code', 'title', 'credit_hours', 'semester', 'department', 'total_seats', 'enrolled_count'],
    courses.map((c, i) => [
      i + 1, c.code, c.title, c.creditHours, c.semester, c.department, c.totalSeats, c.enrolledCount,
    ])
  ));

  core.push('-- Seed registrations');
  core.push(insertStmt(
    'registrations',
    ['student_id', 'course_id', 'status', 'created_at', 'updated_at'],
    registrations.map((r) => [uid[r.rollNumber], cid[r.courseCode], r.status, r.createdAt, r.createdAt])
  ));
  core.push(`UPDATE courses c SET enrolled_count = (SELECT count(*) FROM registrations r WHERE r.course_id = c.id AND r.status = 'registered');\n`);

  core.push('-- Seed challans');
  core.push(insertStmt(
    'challans',
    ['challan_number', 'student_id', 'term', 'amount', 'due_date', 'status', 'paid_at', 'verification_code'],
    challans.map((c) => [
      c.challanNumber, uid[c.rollNumber], c.term, c.amount, c.dueDate, c.status,
      c.paidAt || null, c.verificationCode || null,
    ])
  ));

  core.push('-- Seed registration windows & staggered slots');
  core.push(insertStmt(
    'registration_windows',
    ['semester', 'start_time', 'end_time', 'is_open'],
    windows.map((w) => [w.semester, w.opensAt, w.closesAt, !!w.isOpen])
  ));
  core.push(insertStmt(
    'registration_slots',
    ['student_id', 'slot_start', 'slot_end'],
    slots.map((s) => [uid[s.rollNumber], s.slotStart, s.slotEnd])
  ));
  core.push(`INSERT INTO settings (key, value) VALUES ('enforce_slots', 'false');\n`);

  core.push('-- Seed 24 date-sheet exams (deliberate clashes included)');
  core.push(insertStmt(
    'exams',
    ['course_id', 'title', 'type', 'date', 'start_time', 'duration_minutes', 'room', 'total_marks', 'is_date_sheet_published', 'is_result_published'],
    dsExams.map((e) => [
      cid[e.courseCode], e.title, e.type, e.date, e.startTime, e.durationMinutes, e.room,
      e.totalMarks, false, !!e.isResultPublished,
    ])
  ));

  core.push('-- Seed 3 online MCQ quizzes (windows computed relative to SQL execution time now())');
  for (const q of online) {
    core.push(
      `INSERT INTO exams (course_id, title, type, duration_minutes, total_marks, questions, opens_at, closes_at) VALUES (${cid[q.courseCode]}, ${lit(q.title)}, 'quiz', ${Number(q.durationMinutes)}, ${Number(q.totalMarks)}, ${lit(JSON.stringify(q.questions))}::jsonb, now() + (${Number(q.opensInMinutes)} * interval '1 minute'), now() + (${Number(q.closesInMinutes)} * interval '1 minute'));`
    );
  }

  const historyCols = ['student_id', 'course_code', 'course_title', 'credit_hours', 'semester', 'marks', 'total_marks', 'grade', 'grade_points', 'source', 'published_at'];
  const nowIso = new Date().toISOString();
  const historyRows = history.map((h) => [
    uid[h.rollNumber], h.courseCode, titles[h.courseCode] || h.courseCode, h.creditHours,
    h.semester, h.marks, h.totalMarks, h.grade, h.gradePoints, 'history', nowIso,
  ]);
  const mid = Math.ceil(historyRows.length / 2);

  const seqSync = ['users', 'courses', 'registrations', 'challans', 'registration_windows', 'exams', 'results']
    .map((tbl) => `SELECT setval(pg_get_serial_sequence('${tbl}', 'id'), COALESCE((SELECT max(id) FROM ${tbl}), 1), true);`)
    .join('\n');

  const countQuery = `
SELECT 'users' AS table_name, count(*) AS rows FROM users
UNION ALL SELECT 'courses', count(*) FROM courses
UNION ALL SELECT 'registrations', count(*) FROM registrations
UNION ALL SELECT 'challans', count(*) FROM challans
UNION ALL SELECT 'registration_windows', count(*) FROM registration_windows
UNION ALL SELECT 'registration_slots', count(*) FROM registration_slots
UNION ALL SELECT 'exams', count(*) FROM exams
UNION ALL SELECT 'results', count(*) FROM results;
`;

  // All-in-one file
  const allOut = path.join(__dirname, '..', 'supabase_seed.sql');
  fs.writeFileSync(
    allOut,
    [
      ...core,
      '\n-- Seed 4,220 published past results',
      insertStmt('results', historyCols, historyRows),
      '-- Sync SERIAL sequences',
      seqSync,
      '\nCOMMIT;\n',
      countQuery,
    ].join('\n'),
    'utf8'
  );

  // Split 3-part files for small browser pastes
  const sqlDir = path.join(__dirname, '..', 'sql');
  fs.mkdirSync(sqlDir, { recursive: true });
  fs.writeFileSync(
    path.join(sqlDir, '01_schema_and_core.sql'),
    [...core, seqSync, '\nCOMMIT;\n'].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(sqlDir, '02_results_history_1.sql'),
    ['BEGIN;', insertStmt('results', historyCols, historyRows.slice(0, mid)), 'COMMIT;\n'].join('\n'),
    'utf8'
  );
  fs.writeFileSync(
    path.join(sqlDir, '03_results_history_2.sql'),
    ['BEGIN;', insertStmt('results', historyCols, historyRows.slice(mid)), seqSync, 'COMMIT;\n', countQuery].join('\n'),
    'utf8'
  );

  for (const f of [
    allOut,
    path.join(sqlDir, '01_schema_and_core.sql'),
    path.join(sqlDir, '02_results_history_1.sql'),
    path.join(sqlDir, '03_results_history_2.sql'),
  ]) {
    console.log(`${path.relative(path.join(__dirname, '..'), f).padEnd(32)} ${(fs.statSync(f).size / 1024).toFixed(1)} KB`);
  }
})();
