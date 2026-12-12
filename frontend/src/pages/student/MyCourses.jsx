import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Trash2,
  Hourglass,
  Plus,
  X,
  AlertTriangle,
  ClipboardCheck,
  Calendar,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const STATUS_BADGE = {
  present: {
    label: 'Present',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  absent: {
    label: 'Absent',
    cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
  },
  late: {
    label: 'Late',
    cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
  },
  excused: {
    label: 'Excused',
    cls: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  },
};

export default function MyCourses() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dropTarget, setDropTarget] = useState(null);
  const [dropping, setDropping] = useState(false);
  const [attendanceModalCourse, setAttendanceModalCourse] = useState(null);

  const loadMyCourses = async () => {
    setLoading(true);
    try {
      const [regRes, eligRes] = await Promise.all([
        api.get('/api/registrations/my'),
        api.get('/api/registrations/eligibility'),
      ]);
      setData({
        ...regRes,
        window: eligRes.window,
      });
    } catch (err) {
      toast.error(err.message || 'Unable to load courses', { onRetry: loadMyCourses });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMyCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirmDrop = async () => {
    if (!dropTarget || dropping) return;
    setDropping(true);
    try {
      const res = await api.delete(`/api/registrations/${dropTarget.id}`);
      setDropTarget(null);
      if (res.promotedWaitlistedStudent) {
        toast.success(
          `Dropped ${dropTarget.code}. The first eligible waitlisted student was automatically promoted and notified!`
        );
      } else {
        toast.success(
          res.message ||
            `${dropTarget.status === 'waitlisted' ? 'Left waitlist for' : 'Dropped'} ${dropTarget.code}.`
        );
      }
      await loadMyCourses();
    } catch (err) {
      toast.error(err.message || 'Could not drop course');
    } finally {
      setDropping(false);
    }
  };

  if (loading || !data) {
    return <div className="h-72 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const registeredList = data.registered || [];
  const waitlistedList = data.waitlisted || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">My Courses &amp; Attendance</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Review your active course load, lecture attendance records, credit hours, and waitlist queue status.
          </p>
        </div>

        <Link
          to="/student/register"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold self-start transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Register Courses</span>
        </Link>
      </div>

      {/* 3 Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="portal-card p-5">
          <span className="text-xs text-[var(--text-secondary)] font-medium block">
            Registered Courses
          </span>
          <strong className="text-2xl font-bold font-mono-num mt-1 block">
            {registeredList.length}
          </strong>
          <span className="text-xs text-[var(--text-muted)]">Active this semester</span>
        </div>

        <div className="portal-card p-5">
          <span className="text-xs text-[var(--text-secondary)] font-medium block">
            Total Credit Hours
          </span>
          <strong className="text-2xl font-bold font-mono-num mt-1 block">
            {data.totalCreditHours}{' '}
            <span className="text-sm font-normal text-[var(--text-secondary)]">
              / {data.maxCreditHours}
            </span>
          </strong>
          <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden mt-2">
            <div
              className="h-full bg-indigo-600 rounded-full"
              style={{
                width: `${Math.min(100, (data.totalCreditHours / data.maxCreditHours) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="portal-card p-5">
          <span className="text-xs text-[var(--text-secondary)] font-medium block">
            Waitlisted Courses
          </span>
          <strong className="text-2xl font-bold font-mono-num mt-1 block">
            {waitlistedList.length}
          </strong>
          <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
            FIFO auto-promotion enabled
          </span>
        </div>
      </div>

      {/* Registered Courses & Attendance Table */}
      <div className="portal-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm font-bold">Registered Courses &amp; Lecture Attendance</h2>
          </div>
          <span className="text-xs text-[var(--text-secondary)]">
            Window: {data.window?.isOpen ? 'Open for Add/Drop' : 'Closed'}
          </span>
        </div>

        {registeredList.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
            You have no registered courses for this semester.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="py-3 px-5">Course Code</th>
                  <th className="py-3 px-5">Course &amp; Instructor</th>
                  <th className="py-3 px-5">Credits</th>
                  <th className="py-3 px-5">Attendance</th>
                  <th className="py-3 px-5">Capacity</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {registeredList.map((c) => {
                  const att = c.attendance || {
                    totalSessions: 0,
                    attendedSessions: 0,
                    percentage: null,
                    sessions: [],
                  };
                  const hasSessions = att.totalSessions > 0;
                  const lowAtt = hasSessions && att.percentage < 75;

                  return (
                    <tr key={c.id} className="hover:bg-[var(--bg-subtle)]/30">
                      <td className="py-3.5 px-5 font-mono-num font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {c.code}
                      </td>
                      <td className="py-3.5 px-5 min-w-[180px]">
                        <div className="font-semibold text-[var(--text-primary)]">{c.title}</div>
                        <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {c.instructorName
                            ? `Instructor: ${c.instructorName}`
                            : c.department || 'Computing'}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 font-mono-num text-xs font-semibold whitespace-nowrap">
                        {c.creditHours}.0 Cr
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        {!hasSessions ? (
                          <button
                            type="button"
                            onClick={() => setAttendanceModalCourse(c)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] hover:border-indigo-400 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer transition-colors"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                            <span>No lectures yet</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAttendanceModalCourse(c)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold font-mono-num cursor-pointer transition-all ${
                              lowAtt
                                ? 'bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/35'
                                : 'bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                            }`}
                            title="Click to view lecture-by-lecture attendance log"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            <span>{att.percentage}%</span>
                            <span className="opacity-80 font-normal">
                              ({att.attendedSessions}/{att.totalSessions})
                            </span>
                            <span className="underline text-[10.5px] font-sans ml-0.5">Log</span>
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-5 font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                        {c.enrolledCount != null && c.totalSeats != null
                          ? `${c.enrolledCount} / ${c.totalSeats} seats`
                          : '—'}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDropTarget(c)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800/60 text-xs font-semibold cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Drop</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Waitlist Queue Section */}
      {waitlistedList.length > 0 && (
        <div className="portal-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Hourglass className="w-4 h-4 text-amber-600" />
            <h2 className="text-sm font-bold">Waitlisted Courses</h2>
          </div>
          <div className="space-y-2.5">
            {waitlistedList.map((w) => (
              <div
                key={w.id}
                className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {w.code}
                    </span>
                    <strong className="text-sm">{w.title}</strong>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-mono-num">
                      #{w.waitlistPosition} in Queue
                    </span>
                  </div>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {w.creditHours} Credit Hours · Auto-enrolls if a seat opens and total credits stay ≤ 18
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDropTarget(w)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] hover:border-red-400 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer self-start sm:self-auto"
                >
                  Leave Waitlist
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lecture Attendance Log Modal */}
      {attendanceModalCourse && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="portal-card max-w-lg w-full overflow-hidden flex flex-col max-h-[84vh]">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-indigo-500/12 text-indigo-700 dark:text-indigo-300">
                    {attendanceModalCourse.code}
                  </span>
                  <h3 className="text-base font-bold">{attendanceModalCourse.title}</h3>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {attendanceModalCourse.instructorName
                    ? `Instructor: ${attendanceModalCourse.instructorName}`
                    : 'Lecture Attendance Record'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAttendanceModalCourse(null)}
                className="p-1.5 rounded-xl hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const att = attendanceModalCourse.attendance || {
                totalSessions: 0,
                attendedSessions: 0,
                presentCount: 0,
                absentCount: 0,
                lateCount: 0,
                excusedCount: 0,
                percentage: null,
                sessions: [],
              };
              const pct = att.percentage ?? 0;
              const low = att.totalSessions > 0 && pct < 75;

              return (
                <div className="p-5 space-y-4 overflow-y-auto">
                  {/* Summary Bar */}
                  <div className="rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        Cumulative Attendance (75% Required)
                      </span>
                      <span
                        className={`text-sm font-extrabold font-mono-num ${
                          att.totalSessions === 0
                            ? 'text-[var(--text-muted)]'
                            : low
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {att.totalSessions === 0
                          ? 'No lectures recorded'
                          : `${pct}% (${att.attendedSessions}/${att.totalSessions})`}
                      </span>
                    </div>

                    {att.totalSessions > 0 && (
                      <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            low ? 'bg-rose-600' : 'bg-emerald-600'
                          }`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-4 gap-2 pt-1 text-center text-xs">
                      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] py-2">
                        <div className="font-bold font-mono-num text-emerald-600 dark:text-emerald-400">
                          {att.presentCount}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">Present</div>
                      </div>
                      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] py-2">
                        <div className="font-bold font-mono-num text-rose-600 dark:text-rose-400">
                          {att.absentCount}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">Absent</div>
                      </div>
                      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] py-2">
                        <div className="font-bold font-mono-num text-amber-600 dark:text-amber-400">
                          {att.lateCount}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">Late</div>
                      </div>
                      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] py-2">
                        <div className="font-bold font-mono-num text-indigo-600 dark:text-indigo-400">
                          {att.excusedCount}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">Excused</div>
                      </div>
                    </div>
                  </div>

                  {/* Session-by-session log */}
                  {att.sessions.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[var(--text-secondary)]">
                      Your instructor has not marked any lecture attendance sessions for{' '}
                      <strong>{attendanceModalCourse.code}</strong> yet.
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
                      {att.sessions.map((s) => {
                        const badge = STATUS_BADGE[s.status] || STATUS_BADGE.present;
                        return (
                          <div
                            key={s.date}
                            className="px-4 py-2.5 flex items-center justify-between text-xs"
                          >
                            <span className="inline-flex items-center gap-2 font-mono-num font-semibold text-[var(--text-primary)]">
                              <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                              <span>{s.date}</span>
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex justify-end">
              <button
                type="button"
                onClick={() => setAttendanceModalCourse(null)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drop Confirmation Modal */}
      {dropTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="portal-card max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <AlertTriangle className="w-5 h-5" />
                <h3 className="text-lg font-bold">
                  {dropTarget.status === 'waitlisted' ? 'Leave Waitlist?' : 'Drop Course?'}
                </h3>
              </div>
              <button
                type="button"
                disabled={dropping}
                onClick={() => setDropTarget(null)}
                className="p-1 text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              Are you sure you want to drop{' '}
              <strong className="text-[var(--text-primary)]">
                {dropTarget.code} — {dropTarget.title}
              </strong>{' '}
              ({dropTarget.creditHours} Cr)? If another eligible student is waitlisted, your seat will immediately transfer to them.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={dropping}
                onClick={() => setDropTarget(null)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={dropping}
                onClick={confirmDrop}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {dropping ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Dropping...</span>
                  </>
                ) : (
                  <span>Confirm Drop</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
