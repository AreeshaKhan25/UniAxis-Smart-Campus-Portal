/* Computes CGPA from published history in the DB (same formula as /api/results/cgpa) and compares with expected_cgpa.json */
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');
const { computeCgpa } = require('../src/lib/grading');

const expected = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'expected_cgpa.json'), 'utf8'));

(async () => {
  try {
    const { rows } = await pool.query(
      `SELECT u.roll_number, r.semester, r.credit_hours, r.grade_points
         FROM results r JOIN users u ON u.id = r.student_id
        WHERE r.source = 'history' AND r.published_at IS NOT NULL`);
    const by = {};
    for (const r of rows) (by[r.roll_number] = by[r.roll_number] || []).push(r);
    let match = 0;
    const misses = [];
    for (const e of expected) {
      const got = computeCgpa(by[e.rollNumber] || []);
      if (Math.abs(got.cgpa - e.expectedCGPA) <= 0.01 && got.totalCreditHours === e.totalCreditHours) match++;
      else misses.push(`${e.rollNumber}: expected ${e.expectedCGPA} (${e.totalCreditHours} cr), got ${got.cgpa} (${got.totalCreditHours} cr)`);
    }
    misses.slice(0, 20).forEach((m) => console.log('MISMATCH', m));
    console.log(`\n${match}/${expected.length} students match expected CGPA (tolerance 0.01)`);
    process.exitCode = match === expected.length ? 0 : 1;
  } finally {
    await pool.end();
  }
})();
