// Shared student eligibility helpers
const MAX_CREDITS = 18;

async function feeStatus(db, studentId) {
  const { rows } = await db.query(
    `SELECT status FROM challans WHERE student_id = $1 ORDER BY (term = 'Spring 2027') DESC, created_at DESC LIMIT 1`, [studentId]);
  return rows[0] ? rows[0].status : 'none';
}

async function registeredCredits(db, studentId) {
  const { rows } = await db.query(
    `SELECT COALESCE(SUM(c.credit_hours), 0)::int AS ch
       FROM registrations r JOIN courses c ON c.id = r.course_id
      WHERE r.student_id = $1 AND r.status = 'registered'`, [studentId]);
  return rows[0].ch;
}

async function getSetting(db, key, def = null) {
  const { rows } = await db.query('SELECT value FROM settings WHERE key = $1', [key]);
  return rows[0] ? rows[0].value : def;
}

module.exports = { MAX_CREDITS, feeStatus, registeredCredits, getSetting };
