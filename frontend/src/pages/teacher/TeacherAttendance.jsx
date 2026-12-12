import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Users,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  Download,
  Save,
  Search,
  Calendar,
  BookOpen,
  CheckCheck,
} from 'lucide-react';
import { api, downloadBackendCsv } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const STATUS_OPTIONS = [
  {
    value: 'present',
    label: 'Present',
    short: 'P',
    activeClass:
      'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    idleClass:
      'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-emerald-500/60 hover:text-emerald-700 dark:hover:text-emerald-300',
  },
  {
    value: 'absent',
    label: 'Absent',
    short: 'A',
    activeClass:
      'bg-rose-600 text-white border-rose-600 shadow-xs',
    idleClass:
      'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-rose-500/60 hover:text-rose-700 dark:hover:text-rose-300',
  },
  {
    value: 'late',
    label: 'Late',
    short: 'L',
    activeClass:
      'bg-amber-600 text-white border-amber-600 shadow-xs',
    idleClass:
      'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-amber-500/60 hover:text-amber-700 dark:hover:text-amber-300',
  },
  {
    value: 'excused',
    label: 'Excused',
    short: 'E',
    activeClass:
      'bg-[#76599C] text-white border-[#76599C] shadow-xs',
    idleClass:
      'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[#76599C] hover:text-[#76599C] dark:hover:text-[#AF9AC9]',
  },
];

function todayIsoFallback() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export default function TeacherAttendance() {
  const { toast } = useToast();

  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [sessionDate, setSessionDate] = useState(todayIsoFallback);
  const [loadingCourses, setLoadingCourses] = useState(true);

  const [rosterData, setRosterData] = useState(null);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [draftStatuses, setDraftStatuses] = useState({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [search, setSearch] = useState('');

  const loadCourses = useCallback(async () => {
    setLoadingCourses(true);
    try {
      const res = await api.get('/api/teacher/courses');
      const list = res.courses || [];
      setCourses(list);
      if (res.today) setSessionDate((prev) => prev || res.today);
      if (list.length > 0) {
        setSelectedCourseId((prev) => {
          if (prev && list.some((c) => String(c.id) === String(prev))) return prev;
          const withStudents = list.find((c) => c.registeredCount > 0) || list[0];
          return String(withStudents.id);
        });
      } else {
        setSelectedCourseId('');
        setRosterData(null);
        setDraftStatuses({});
      }
    } catch (err) {
      toast.error(err.message || 'Could not load courses', { onRetry: loadCourses });
    } finally {
      setLoadingCourses(false);
    }
  }, [toast]);

  const loadRoster = useCallback(
    async (courseId, dateVal) => {
      if (!courseId || !dateVal) return;
      setLoadingRoster(true);
      try {
        const res = await api.get(
          `/api/teacher/courses/${courseId}/attendance?date=${encodeURIComponent(dateVal)}`
        );
        setRosterData(res);
        const map = {};
        for (const st of res.students || []) {
          if (st.status) map[st.studentId] = st.status;
        }
        setDraftStatuses(map);
        setDirty(false);
      } catch (err) {
        toast.error(err.message || 'Could not load registered students', {
          onRetry: () => loadRoster(courseId, dateVal),
        });
      } finally {
        setLoadingRoster(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    if (selectedCourseId && sessionDate) {
      loadRoster(selectedCourseId, sessionDate);
    }
  }, [selectedCourseId, sessionDate, loadRoster]);

  const students = rosterData?.students || [];

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.rollNumber.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        (s.program || '').toLowerCase().includes(q)
    );
  }, [students, search]);

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let lateOrExcused = 0;
    let unmarked = 0;
    for (const s of students) {
      const st = draftStatuses[s.studentId];
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else if (st === 'late' || st === 'excused') lateOrExcused += 1;
      else unmarked += 1;
    }
    return { total: students.length, present, absent, lateOrExcused, unmarked };
  }, [students, draftStatuses]);

  const setStudentStatus = (studentId, status) => {
    setDraftStatuses((prev) => ({ ...prev, [studentId]: status }));
    setDirty(true);
  };

  const markAll = (status) => {
    if (!students.length) return;
    const next = {};
    for (const s of students) next[s.studentId] = status;
    setDraftStatuses(next);
    setDirty(true);
  };

  const handleSave = async () => {
    if (!selectedCourseId || !students.length) return;
    const records = students
      .filter((s) => draftStatuses[s.studentId])
      .map((s) => ({
        studentId: s.studentId,
        status: draftStatuses[s.studentId],
      }));

    if (!records.length) {
      toast.error('Mark at least one student (or click "Mark All Present") before saving.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post(`/api/teacher/courses/${selectedCourseId}/attendance`, {
        date: sessionDate,
        records,
      });
      toast.success(res.message || 'Attendance saved');
      await Promise.all([loadRoster(selectedCourseId, sessionDate), loadCourses()]);
    } catch (err) {
      toast.error(err.message || 'Failed to save attendance');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = async () => {
    if (!selectedCourseId) return;
    setExporting(true);
    try {
      await downloadBackendCsv(
        `/api/teacher/courses/${selectedCourseId}/attendance.csv?date=${encodeURIComponent(sessionDate)}`,
        `attendance_${sessionDate}.csv`
      );
      toast.success('Attendance CSV downloaded');
    } catch (err) {
      toast.error(err.message || 'CSV export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-[#3D3249] via-[#534267] to-[#65527C] text-white p-6 sm:p-7 shadow-lg border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E3C49B]/20 border border-[#E3C49B]/40 text-[#E3C49B] text-xs font-bold mb-2">
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>Faculty Portal · Spring 2027</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Course Roster &amp; Attendance
            </h1>
            <p className="text-xs sm:text-sm text-white/80 mt-1">
              View students officially registered in each course, mark lecture attendance by date, and monitor cumulative 75% eligibility.
            </p>
          </div>

          {rosterData?.course && (
            <div className="rounded-2xl bg-black/22 border border-white/15 px-4 py-3 shrink-0">
              <div className="text-[11px] uppercase tracking-wider text-[#E3C49B] font-bold">
                Selected Course
              </div>
              <div className="text-sm sm:text-base font-bold mt-0.5">
                {rosterData.course.code} — {rosterData.course.title}
              </div>
              <div className="text-xs text-white/75 mt-0.5">
                Semester {rosterData.course.semester} · {rosterData.course.creditHours} Cr ·{' '}
                {rosterData.course.enrolledCount}/{rosterData.course.totalSeats} Enrolled
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Course & Lecture Date Controls */}
      <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 sm:p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-7">
            <label
              htmlFor="teacher-course-select"
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#76599C]" />
              <span>Assigned Course</span>
            </label>
            {loadingCourses ? (
              <div className="h-11 rounded-xl bg-[var(--bg-subtle)] animate-pulse" />
            ) : courses.length === 0 ? (
              <div className="h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center text-xs text-[var(--text-secondary)]">
                No courses assigned yet — ask Admin to assign courses under Students &amp; Teachers.
              </div>
            ) : (
              <select
                id="teacher-course-select"
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] focus:outline-none focus:border-[#76599C]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title} (Sem {c.semester} · {c.registeredCount} registered
                    {c.sessionsHeld > 0 ? ` · ${c.sessionsHeld} lectures marked` : ''})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="md:col-span-5">
            <label
              htmlFor="teacher-session-date"
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5"
            >
              <Calendar className="w-3.5 h-3.5 text-[#76599C]" />
              <span>Lecture Date</span>
            </label>
            <input
              id="teacher-session-date"
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-primary)] tabular-nums focus:outline-none focus:border-[#76599C]"
            />
          </div>
        </div>

        {/* Previously Marked Lecture Dates (Quick Jump) */}
        {rosterData?.recentDates?.length > 0 && (
          <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Recorded Lectures:
            </span>
            {rosterData.recentDates.map((d) => {
              const active = d.date === sessionDate;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setSessionDate(d.date)}
                  className={`px-2.5 py-1 rounded-xl text-xs font-semibold tabular-nums border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#76599C] text-white border-[#76599C]'
                      : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[#A5937B]'
                  }`}
                >
                  {d.date} ({d.presentCount}/{d.markedCount} P)
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Attendance Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
            <span>Registered</span>
            <Users className="w-4 h-4 text-[#76599C]" />
          </div>
          <div className="text-2xl font-extrabold mt-1 tabular-nums">{counts.total}</div>
        </div>

        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <span>Present</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-1 tabular-nums text-emerald-700 dark:text-emerald-400">
            {counts.present}
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-700 dark:text-rose-400">
            <span>Absent</span>
            <XCircle className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-1 tabular-nums text-rose-700 dark:text-rose-400">
            {counts.absent}
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700 dark:text-amber-400">
            <span>Late / Excused</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-extrabold mt-1 tabular-nums text-amber-700 dark:text-amber-400">
            {counts.lateOrExcused}
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
            <span>Unmarked</span>
            <ShieldAlert className="w-4 h-4 text-[#A5937B]" />
          </div>
          <div className="text-2xl font-extrabold mt-1 tabular-nums">{counts.unmarked}</div>
        </div>
      </div>

      {/* Roster Card with Search, Bulk Actions & Save */}
      <div className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Search Input */}
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search roll number or name..."
              className="w-full h-10 pl-9 pr-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#76599C]"
            />
          </div>

          {/* Bulk Mark + CSV + Save Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!students.length || saving}
              onClick={() => markAll('present')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-bold disabled:opacity-50 cursor-pointer transition-all"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Present</span>
            </button>

            <button
              type="button"
              disabled={!students.length || saving}
              onClick={() => markAll('absent')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/12 hover:bg-rose-500/22 border border-rose-500/30 text-rose-800 dark:text-rose-300 text-xs font-bold disabled:opacity-50 cursor-pointer transition-all"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Mark All Absent</span>
            </button>

            <button
              type="button"
              disabled={!students.length || exporting}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-canvas)] hover:bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-bold disabled:opacity-50 cursor-pointer transition-all"
            >
              <Download className="w-3.5 h-3.5 text-[#76599C]" />
              <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
            </button>

            <button
              type="button"
              disabled={!students.length || saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#8D73B4] to-[#6E5394] hover:from-[#7C62A5] hover:to-[#5C4380] text-white text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer transition-all"
            >
              {saving ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>{dirty ? 'Save Attendance *' : 'Save Attendance'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Student Roster Table */}
        {loadingRoster ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
            ))}
          </div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-10 h-10 mx-auto text-[var(--text-muted)]" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              No Registered Students in This Course
            </h3>
            <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
              Select another course from the dropdown above to view its enrolled students and record lecture attendance.
            </p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
            No registered students match &ldquo;{search}&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-subtle)]/70 border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="py-3 px-4">#</th>
                  <th className="py-3 px-4">Roll Number</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Cumulative</th>
                  <th className="py-3 px-4 text-right">Mark Status ({sessionDate})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                {filteredStudents.map((student, idx) => {
                  const curStatus = draftStatuses[student.studentId] || null;
                  const lowAttendance =
                    student.attendancePercent !== null && student.attendancePercent < 75;
                  return (
                    <tr
                      key={student.studentId}
                      className="hover:bg-[var(--bg-canvas)]/60 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-semibold text-[var(--text-muted)] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-bold font-mono text-[var(--text-primary)] whitespace-nowrap">
                        {student.rollNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[var(--text-primary)]">{student.name}</div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {student.program} · Sem {student.semester} · {student.email}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {student.attendancePercent === null ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)]">
                            No prior sessions
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold tabular-nums border ${
                              lowAttendance
                                ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            }`}
                          >
                            <span>{student.attendancePercent}%</span>
                            <span className="opacity-75">
                              ({student.attendedSessions}/{student.totalSessions})
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {STATUS_OPTIONS.map((opt) => {
                            const active = curStatus === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => setStudentStatus(student.studentId, opt.value)}
                                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                                  active ? opt.activeClass : opt.idleClass
                                }`}
                              >
                                <span className="sm:hidden">{opt.short}</span>
                                <span className="hidden sm:inline">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
