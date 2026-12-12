const router = require('express').Router();
const { query, tx } = require('../db');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/requireRole');
const { AppError, ah } = require('../middleware/errorHandler');
const { feeStatus } = require('../lib/eligibility');
const X = require('../lib/examLogic');

router.use(auth, requireRole('student'));

// Personalized date sheet (registered courses only, after publish)
router.get('/datesheet/my', ah(async (req, res) => {
  const { rows: pub } = await query(
    `SELECT bool_or(is_date_sheet_published) AS published FROM exams WHERE type IN ('midterm','final')`);
  if (!pub[0] || !pub[0].published) return res.json({ published: false });
  const [{ rows }, fee] = await Promise.all([
    query(
      `SELECT e.id, c.code, c.title AS course_title, e.title, e.type, e.date, e.start_time, e.duration_minutes,
              e.room, e.total_marks, e.is_revised
         FROM exams e
         JOIN courses c ON c.id = e.course_id
         JOIN registrations r ON r.course_id = e.course_id AND r.student_id = $1 AND r.status = 'registered'
        WHERE e.type IN ('midterm','final') AND e.is_date_sheet_published
        ORDER BY e.date, e.start_time`, [req.user.id]),
    feeStatus({ query }, req.user.id),
  ]);
  res.json({
    published: true,
    entryBlocked: fee !== 'paid',
    entries: rows.map((e) => ({
      id: e.id, courseCode: e.code, courseTitle: e.course_title, title: e.title, type: e.type, date: e.date,
      startTime: String(e.start_time).slice(0, 5), durationMinutes: e.duration_minutes, room: e.room,
      totalMarks: e.total_marks, revised: e.is_revised,
    })),
  });
}));

// Quizzes for registered courses, with canStart + reason
router.get('/available', ah(async (req, res) => {
  const [{ rows }, fee] = await Promise.all([
    query(
      `SELECT e.id, e.title, e.duration_minutes, e.total_marks, e.opens_at, e.closes_at, e.is_result_published,
              c.code, c.title AS course_title, jsonb_array_length(e.questions) AS question_count,
              a.status AS attempt_status, a.score
         FROM exams e
         JOIN courses c ON c.id = e.course_id
         JOIN registrations r ON r.course_id = e.course_id AND r.student_id = $1 AND r.status = 'registered'
         LEFT JOIN exam_attempts a ON a.exam_id = e.id AND a.student_id = $1
        WHERE e.type = 'quiz'
        ORDER BY e.opens_at`, [req.user.id]),
    feeStatus({ query }, req.user.id),
  ]);
  const now = Date.now();
  res.json({
    exams: rows.map((e) => {
      let canStart = true, reason = null;
      const done = e.attempt_status === 'submitted' || e.attempt_status === 'auto_submitted';
      if (fee !== 'paid') { canStart = false; reason = 'Exam entry blocked: fee unpaid'; }
      else if (done) { canStart = false; reason = 'Already attempted'; }
      else if (e.opens_at && now < new Date(e.opens_at).getTime()) { canStart = false; reason = 'Not open yet'; }
      else if (e.closes_at && now >= new Date(e.closes_at).getTime()) { canStart = false; reason = 'Closed'; }
      return {
        id: e.id, title: e.title, courseCode: e.code, courseTitle: e.course_title, durationMinutes: e.duration_minutes,
        totalMarks: e.total_marks, questionCount: e.question_count, opensAt: e.opens_at, closesAt: e.closes_at,
        attemptStatus: e.attempt_status || null, inProgress: e.attempt_status === 'in_progress',
        score: done ? e.score : null, canStart, reason,
      };
    }),
  });
}));

async function loadExamForStudent(db, examId, studentId) {
  const { rows: [exam] } = await db.query(
    `SELECT e.*, c.code, c.title AS course_title FROM exams e JOIN courses c ON c.id = e.course_id
      WHERE e.id = $1 AND e.type = 'quiz'`, [examId]);
  if (!exam) throw new AppError(404, 'NOT_FOUND', 'Exam not found.');
  const { rows: reg } = await db.query(
    `SELECT 1 FROM registrations WHERE student_id = $1 AND course_id = $2 AND status = 'registered'`, [studentId, exam.course_id]);
  if (!reg[0]) throw new AppError(403, 'NOT_REGISTERED', `You are not registered in ${exam.code}, so you cannot take this exam.`);
  return exam;
}

const attemptPayload = (exam, attempt) => ({
  exam: { id: exam.id, title: exam.title, courseCode: exam.code, courseTitle: exam.course_title,
    durationMinutes: exam.duration_minutes, totalMarks: X.totalMarks(exam) },
  questions: X.publicQuestions(exam.questions),
  answers: attempt.answers || {},
  startedAt: attempt.started_at,
  deadline: X.deadlineOf(exam, attempt),
  serverNow: new Date(),
  status: attempt.status,
});

router.post('/:id/start', ah(async (req, res) => {
  const examId = parseInt(req.params.id, 10);
  const out = await tx(async (db) => {
    const exam = await loadExamForStudent(db, examId, req.user.id);
    if ((await feeStatus(db, req.user.id)) !== 'paid') throw new AppError(403, 'FEE_UNPAID', 'Exam entry blocked: fee unpaid.');
    let { rows: [attempt] } = await db.query(
      'SELECT * FROM exam_attempts WHERE exam_id = $1 AND student_id = $2 FOR UPDATE', [examId, req.user.id]);
    attempt = await X.finalizeIfExpired(db, exam, attempt);
    if (attempt && attempt.status !== 'in_progress') {
      return { __err: new AppError(409, 'ALREADY_ATTEMPTED', `You have already attempted this exam (score ${attempt.score}/${X.totalMarks(exam)}).`) };
    }
    if (attempt) return attemptPayload(exam, attempt); // resume
    const now = Date.now();
    if (exam.opens_at && now < new Date(exam.opens_at).getTime()) throw new AppError(403, 'EXAM_NOT_OPEN', 'This exam is not open yet.');
    if (exam.closes_at && now >= new Date(exam.closes_at).getTime()) throw new AppError(403, 'EXAM_CLOSED', 'This exam window has closed.');
    const { rows: [created] } = await db.query(
      `INSERT INTO exam_attempts (exam_id, student_id, status) VALUES ($1, $2, 'in_progress')
       ON CONFLICT (exam_id, student_id) DO NOTHING RETURNING *`, [examId, req.user.id]);
    if (!created) throw new AppError(409, 'RETRY', 'Please try again.');
    return attemptPayload(exam, created);
  });
  if (out.__err) throw out.__err;
  res.json(out);
}));

function cleanAnswers(raw, n) {
  const out = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) {
      const i = parseInt(k, 10), a = parseInt(v, 10);
      if (i >= 0 && i < n && a >= 0 && a < 10) out[i] = a;
    }
  }
  return out;
}

router.patch('/:id/answers', ah(async (req, res) => {
  const examId = parseInt(req.params.id, 10);
  const out = await tx(async (db) => {
    const exam = await loadExamForStudent(db, examId, req.user.id);
    let { rows: [attempt] } = await db.query(
      'SELECT * FROM exam_attempts WHERE exam_id = $1 AND student_id = $2 FOR UPDATE', [examId, req.user.id]);
    if (!attempt) throw new AppError(404, 'NO_ATTEMPT', 'Start the exam first.');
    attempt = await X.finalizeIfExpired(db, exam, attempt);
    if (attempt.status !== 'in_progress') return { __err: new AppError(403, 'DEADLINE_PASSED', 'Time is up. Your exam has been submitted.') };
    const answers = cleanAnswers(req.body && req.body.answers, (exam.questions || []).length);
    await db.query('UPDATE exam_attempts SET answers = $2 WHERE id = $1', [attempt.id, JSON.stringify(answers)]);
    return { saved: true, savedAt: new Date() };
  });
  if (out.__err) throw out.__err;
  res.json(out);
}));

router.post('/:id/submit', ah(async (req, res) => {
  const examId = parseInt(req.params.id, 10);
  const out = await tx(async (db) => {
    const exam = await loadExamForStudent(db, examId, req.user.id);
    const { rows: [attempt] } = await db.query(
      'SELECT * FROM exam_attempts WHERE exam_id = $1 AND student_id = $2 FOR UPDATE', [examId, req.user.id]);
    if (!attempt) throw new AppError(404, 'NO_ATTEMPT', 'Start the exam first.');
    const total = X.totalMarks(exam);
    if (attempt.status !== 'in_progress') {
      return { status: attempt.status, score: attempt.score, totalMarks: total, alreadySubmitted: true };
    }
    const dl = X.deadlineOf(exam, attempt).getTime();
    if (Date.now() > dl + X.GRACE_MS) {
      await X.finalizeIfExpired(db, exam, attempt); // grade from last autosave
      return { __err: new AppError(403, 'DEADLINE_PASSED', 'Submission rejected: the deadline has passed. Your last saved answers were auto-submitted.') };
    }
    const answers = req.body && req.body.answers
      ? cleanAnswers(req.body.answers, (exam.questions || []).length) : attempt.answers;
    const score = X.grade(exam.questions, answers);
    await db.query(
      `UPDATE exam_attempts SET answers = $2, score = $3, status = 'submitted', submitted_at = now() WHERE id = $1`,
      [attempt.id, JSON.stringify(answers), score]);
    return { status: 'submitted', score, totalMarks: total };
  });
  if (out.__err) throw out.__err;
  res.json(out);
}));

module.exports = router;
