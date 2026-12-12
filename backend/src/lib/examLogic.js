// Online exam helpers: deadline, grading, lazy auto-submit
const GRACE_MS = 10 * 1000;

function deadlineOf(exam, attempt) {
  const byDuration = new Date(attempt.started_at).getTime() + exam.duration_minutes * 60000;
  const closes = exam.closes_at ? new Date(exam.closes_at).getTime() : Infinity;
  return new Date(Math.min(byDuration, closes));
}

function grade(questions, answers) {
  let score = 0;
  (questions || []).forEach((q, i) => {
    const a = answers ? answers[i] ?? answers[String(i)] : undefined;
    if (a !== undefined && a !== null && Number(a) === Number(q.correctIndex)) score += Number(q.marks || 1);
  });
  return score;
}

const totalMarks = (exam) =>
  exam.total_marks || (exam.questions || []).reduce((s, q) => s + Number(q.marks || 1), 0);

// If the attempt is in progress but past its deadline, finalize it as auto_submitted.
async function finalizeIfExpired(db, exam, attempt) {
  if (!attempt || attempt.status !== 'in_progress') return attempt;
  const dl = deadlineOf(exam, attempt);
  if (Date.now() <= dl.getTime()) return attempt;
  const score = grade(exam.questions, attempt.answers);
  const { rows } = await db.query(
    `UPDATE exam_attempts SET status = 'auto_submitted', submitted_at = $2, score = $3
      WHERE id = $1 AND status = 'in_progress' RETURNING *`, [attempt.id, dl, score]);
  return rows[0] || attempt;
}

// Finalize every expired attempt of an exam (used before publishing results)
async function finalizeAllExpired(db, exam) {
  const { rows } = await db.query(`SELECT * FROM exam_attempts WHERE exam_id = $1 AND status = 'in_progress'`, [exam.id]);
  for (const a of rows) await finalizeIfExpired(db, exam, a);
}

// Strip answer key before sending to a student
const publicQuestions = (questions) =>
  (questions || []).map((q, i) => ({ index: i, text: q.text, options: q.options, marks: q.marks }));

module.exports = { GRACE_MS, deadlineOf, grade, totalMarks, finalizeIfExpired, finalizeAllExpired, publicQuestions };
