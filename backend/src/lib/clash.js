// Date-sheet clash detection (room clash + student clash)
const TZ_OFFSET = '+05:00'; // exam times are Pakistan local time

function range(e) {
  const t = String(e.start_time).slice(0, 5);
  const start = new Date(`${e.date}T${t}:00${TZ_OFFSET}`).getTime();
  return [start, start + Number(e.duration_minutes) * 60000];
}
const overlaps = (a, b) => a[0] < b[1] && b[0] < a[1];

// Load all date-sheet exams + pairs of courses sharing at least one registered student
async function loadContext(db) {
  const { rows: entries } = await db.query(
    `SELECT e.id, e.course_id, c.code, c.title AS course_title, c.semester, e.type, e.date, e.start_time,
            e.duration_minutes, e.room
       FROM exams e JOIN courses c ON c.id = e.course_id
      WHERE e.type IN ('midterm','final') AND e.date IS NOT NULL AND e.start_time IS NOT NULL`);
  const { rows: pairs } = await db.query(
    `SELECT a.course_id AS c1, b.course_id AS c2
       FROM registrations a JOIN registrations b
         ON a.student_id = b.student_id AND a.course_id < b.course_id
      WHERE a.status = 'registered' AND b.status = 'registered'
      GROUP BY 1, 2`);
  const shared = new Set(pairs.map((p) => `${p.c1}-${p.c2}`));
  return { entries, shared };
}

function sharesStudents(ctx, c1, c2) {
  const [a, b] = c1 < c2 ? [c1, c2] : [c2, c1];
  return ctx.shared.has(`${a}-${b}`);
}

// Conflicts between candidate and every other entry
function conflictsFor(candidate, ctx) {
  const out = [];
  const r1 = range(candidate);
  for (const o of ctx.entries) {
    if (candidate.id && o.id === candidate.id) continue;
    const r2 = range(o);
    if (!overlaps(r1, r2)) continue;
    if (candidate.room && o.room && candidate.room.trim().toLowerCase() === o.room.trim().toLowerCase()) {
      out.push({ type: 'ROOM', withExamId: o.id, withCourse: o.code,
        message: `Room clash: ${candidate.code} and ${o.code} both use ${o.room} on ${o.date} at ${String(o.start_time).slice(0, 5)}` });
    }
    if (candidate.course_id === o.course_id) {
      out.push({ type: 'STUDENT', withExamId: o.id, withCourse: o.code,
        message: `Student clash: ${candidate.code} already has an exam at an overlapping time` });
    } else if (Number(candidate.semester) === Number(o.semester) || sharesStudents(ctx, candidate.course_id, o.course_id)) {
      const why = Number(candidate.semester) === Number(o.semester) ? `both semester ${o.semester}` : 'shared registered students';
      out.push({ type: 'STUDENT', withExamId: o.id, withCourse: o.code,
        message: `Student clash: ${candidate.code} and ${o.code} overlap on ${o.date} at ${String(o.start_time).slice(0, 5)} (${why})` });
    }
  }
  return out;
}

// All clashes across the whole date sheet: { examId: [conflicts] } and a deduplicated list
function allClashes(ctx) {
  const byExam = {};
  const list = [];
  const seen = new Set();
  for (const e of ctx.entries) {
    const c = conflictsFor(e, ctx);
    if (c.length) byExam[e.id] = c;
    for (const x of c) {
      const key = [Math.min(e.id, x.withExamId), Math.max(e.id, x.withExamId), x.type].join('-');
      if (!seen.has(key)) { seen.add(key); list.push(x); }
    }
  }
  return { byExam, list };
}

module.exports = { loadContext, conflictsFor, allClashes, range };
