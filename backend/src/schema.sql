-- University Chaos schema (PostgreSQL / Supabase)

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  roll_number TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('student','admin','teacher')),
  semester INT,
  department TEXT,
  program TEXT,
  fee_defaulter BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE courses (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  credit_hours INT NOT NULL CHECK (credit_hours > 0),
  semester INT NOT NULL,
  department TEXT,
  total_seats INT NOT NULL CHECK (total_seats >= 0),
  enrolled_count INT NOT NULL DEFAULT 0,
  CONSTRAINT no_overbooking CHECK (enrolled_count >= 0 AND enrolled_count <= total_seats)
);

CREATE TABLE registrations (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES users(id),
  course_id INT NOT NULL REFERENCES courses(id),
  status TEXT NOT NULL CHECK (status IN ('registered','waitlisted','dropped')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
-- one active row per student per course (blocks double-register)
CREATE UNIQUE INDEX uniq_active_reg ON registrations(student_id, course_id)
  WHERE status IN ('registered','waitlisted');

CREATE TABLE challans (
  id SERIAL PRIMARY KEY,
  challan_number TEXT UNIQUE NOT NULL,
  student_id INT NOT NULL REFERENCES users(id),
  term TEXT,
  amount INT NOT NULL,
  due_date DATE,
  status TEXT NOT NULL CHECK (status IN ('generated','paid','rejected')),
  paid_at TIMESTAMPTZ,
  verification_code TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE registration_windows (
  id SERIAL PRIMARY KEY,
  semester INT UNIQUE NOT NULL,
  start_time TIMESTAMPTZ,
  end_time TIMESTAMPTZ,
  is_open BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE registration_slots (
  student_id INT PRIMARY KEY REFERENCES users(id),
  slot_start TIMESTAMPTZ,
  slot_end TIMESTAMPTZ
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE exams (
  id SERIAL PRIMARY KEY,
  course_id INT NOT NULL REFERENCES courses(id),
  title TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('midterm','final','quiz')),
  date DATE,
  start_time TIME,
  duration_minutes INT NOT NULL CHECK (duration_minutes > 0),
  room TEXT,
  total_marks INT NOT NULL,
  questions JSONB NOT NULL DEFAULT '[]',
  opens_at TIMESTAMPTZ,
  closes_at TIMESTAMPTZ,
  is_date_sheet_published BOOLEAN DEFAULT false,
  is_result_published BOOLEAN DEFAULT false,
  is_revised BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE exam_attempts (
  id SERIAL PRIMARY KEY,
  exam_id INT NOT NULL REFERENCES exams(id),
  student_id INT NOT NULL REFERENCES users(id),
  answers JSONB NOT NULL DEFAULT '{}',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  score NUMERIC,
  status TEXT NOT NULL CHECK (status IN ('in_progress','submitted','auto_submitted')),
  UNIQUE (exam_id, student_id)
);

CREATE TABLE results (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES users(id),
  exam_id INT NULL REFERENCES exams(id),
  course_code TEXT NOT NULL,
  course_title TEXT,
  credit_hours INT NOT NULL,
  semester INT NOT NULL,
  marks NUMERIC NOT NULL,
  total_marks NUMERIC NOT NULL,
  grade TEXT NOT NULL,
  grade_points NUMERIC NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('history','exam')),
  published_at TIMESTAMPTZ,
  UNIQUE (student_id, exam_id)
);

CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  student_id INT NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE attendance (
  id SERIAL PRIMARY KEY,
  course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present','absent','late','excused')),
  marked_by INT REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (course_id, student_id, session_date)
);

CREATE TABLE teacher_courses (
  id SERIAL PRIMARY KEY,
  teacher_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, course_id)
);

-- Indexes for registration-day load
CREATE INDEX idx_users_roll ON users(roll_number);
CREATE INDEX idx_users_email ON users(lower(email));
CREATE INDEX idx_users_roll_lower ON users(lower(roll_number));
CREATE INDEX idx_challans_number ON challans(challan_number);
CREATE INDEX idx_challans_student ON challans(student_id);
CREATE INDEX idx_courses_code ON courses(code);
CREATE INDEX idx_courses_semester ON courses(semester);
CREATE INDEX idx_reg_course_status ON registrations(course_id, status, created_at);
CREATE INDEX idx_reg_student ON registrations(student_id);
CREATE INDEX idx_results_student ON results(student_id);
CREATE INDEX idx_attempts_exam ON exam_attempts(exam_id);
CREATE INDEX idx_notifications_student ON notifications(student_id);
CREATE INDEX idx_attendance_course_date ON attendance(course_id, session_date);
CREATE INDEX idx_teacher_courses_teacher ON teacher_courses(teacher_id);
CREATE INDEX idx_teacher_courses_course ON teacher_courses(course_id);

-- Block Supabase public REST access (no policies = deny all for anon/authenticated)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE challans ENABLE ROW LEVEL SECURITY;
ALTER TABLE registration_windows ENABLE ROW LEVEL SECURITY;
ALTER TABLE registration_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE results ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_courses ENABLE ROW LEVEL SECURITY;
