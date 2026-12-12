const path = require('path');
const scale = require(path.join(__dirname, '..', '..', 'data', 'grading_scale.json'))
  .slice()
  .sort((a, b) => b.minMarks - a.minMarks);

// percentage (0-100) -> { grade, gradePoints }
function gradeFor(marks, totalMarks) {
  const pct = totalMarks > 0 ? (Number(marks) / Number(totalMarks)) * 100 : 0;
  for (const s of scale) {
    if (pct >= s.minMarks) return { grade: s.grade, gradePoints: s.gradePoints };
  }
  const last = scale[scale.length - 1];
  return { grade: last.grade, gradePoints: last.gradePoints };
}

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// rows: [{semester, credit_hours, grade_points}] -> semesters with GPA + running CGPA
function computeCgpa(rows) {
  const bySem = new Map();
  for (const r of rows) {
    const s = Number(r.semester);
    if (!bySem.has(s)) bySem.set(s, { qp: 0, ch: 0 });
    const b = bySem.get(s);
    b.qp += Number(r.grade_points) * Number(r.credit_hours);
    b.ch += Number(r.credit_hours);
  }
  const sems = [...bySem.keys()].sort((a, b) => a - b);
  let totQp = 0, totCh = 0;
  const semesters = sems.map((s) => {
    const b = bySem.get(s);
    totQp += b.qp; totCh += b.ch;
    return {
      semester: s,
      creditHours: b.ch,
      gpa: b.ch ? round2(b.qp / b.ch) : 0,
      cgpa: totCh ? round2(totQp / totCh) : 0,
    };
  });
  return { semesters, totalCreditHours: totCh, cgpa: totCh ? round2(totQp / totCh) : 0 };
}

module.exports = { scale, gradeFor, computeCgpa, round2 };
