const { query } = require('../db');

let initPromise = null;

function ensureTeacherTables() {
  if (!initPromise) {
    initPromise = (async () => {
      await query(`
        CREATE TABLE IF NOT EXISTS attendance (
          id SERIAL PRIMARY KEY,
          course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          session_date DATE NOT NULL,
          status TEXT NOT NULL CHECK (status IN ('present','absent','late','excused')),
          marked_by INT REFERENCES users(id) ON DELETE SET NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (course_id, student_id, session_date)
        )
      `);
      await query(`CREATE INDEX IF NOT EXISTS idx_attendance_course_date ON attendance(course_id, session_date)`);
      await query(`ALTER TABLE attendance ENABLE ROW LEVEL SECURITY`);

      await query(`
        CREATE TABLE IF NOT EXISTS teacher_courses (
          id SERIAL PRIMARY KEY,
          teacher_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
          assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (teacher_id, course_id)
        )
      `);
      await query(`CREATE INDEX IF NOT EXISTS idx_teacher_courses_teacher ON teacher_courses(teacher_id)`);
      await query(`CREATE INDEX IF NOT EXISTS idx_teacher_courses_course ON teacher_courses(course_id)`);
      await query(`ALTER TABLE teacher_courses ENABLE ROW LEVEL SECURITY`);

      // One-time bootstrap for default demo teacher TCH-001 so existing demo quizzes/courses are assigned initially
      const { rows: flag } = await query(`SELECT value FROM settings WHERE key = 'teacher_courses_bootstrapped'`);
      if (!flag.length) {
        await query(`
          INSERT INTO teacher_courses (teacher_id, course_id)
          SELECT u.id, c.id
            FROM users u
            JOIN courses c ON c.code IN ('CSC241', 'CSC361', 'CSC362')
           WHERE u.roll_number = 'TCH-001' AND u.role = 'teacher'
          ON CONFLICT (teacher_id, course_id) DO NOTHING
        `);
        await query(`
          INSERT INTO settings (key, value)
          VALUES ('teacher_courses_bootstrapped', 'true')
          ON CONFLICT (key) DO NOTHING
        `);
      }
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

module.exports = { ensureTeacherTables };
