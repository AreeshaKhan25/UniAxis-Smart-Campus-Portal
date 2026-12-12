import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Lock,
  Hourglass,
  Plus,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function CourseRegistration() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingCourseId, setPendingCourseId] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [waitlistPromptCourse, setWaitlistPromptCourse] = useState(null);

  const loadCourses = async () => {
    setLoading(true);
    try {
      const [coursesRes, eligRes] = await Promise.all([
        api.get('/api/courses'),
        api.get('/api/registrations/eligibility'),
      ]);
      setData({
        ...eligRes,
        semester: coursesRes.semester ?? eligRes.semester,
        courses: coursesRes.courses || [],
      });
    } catch (err) {
      toast.error(err.message || 'Unable to fetch semester courses', {
        onRetry: loadCourses,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRegister = async (course, joinWaitlist = false) => {
    if (pendingCourseId) return;
    setPendingCourseId(course.id);
    try {
      const res = await api.post('/api/registrations', {
        courseId: course.id,
        joinWaitlist,
      });
      setWaitlistPromptCourse(null);
      if (res.status === 'waitlisted') {
        toast.info(
          res.message || `Joined waitlist (#${res.position}) for ${course.code} — ${course.title}.`
        );
      } else {
        toast.success(res.message || `Registered in ${course.code} — ${course.title}!`);
      }
      await loadCourses();
    } catch (err) {
      if (err.code === 'COURSE_FULL' && err.details?.waitlistAvailable && !joinWaitlist) {
        setWaitlistPromptCourse(course);
        await loadCourses();
      } else {
        toast.error(err.message || 'Registration failed');
      }
    } finally {
      setPendingCourseId(null);
    }
  };

  if (loading || !data) {
    return <div className="h-80 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const slotStartIso = data.slot?.start || data.slot?.slotStart;
  const slotBlocked = Boolean(data.slotNotStarted);

  const filtered = data.courses.filter((c) => {
    const qMatch =
      !search.trim() ||
      c.code.toLowerCase().includes(search.toLowerCase()) ||
      c.title.toLowerCase().includes(search.toLowerCase());
    if (!qMatch) return false;
    if (filter === 'available') return c.remainingSeats > 0;
    if (filter === 'full') return c.remainingSeats === 0;
    if (filter === 'mine') return c.myStatus !== 'none';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Course Registration — Semester {user.semester}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Atomic seat allocation with real-time remaining capacity and automatic waitlist queue.
          </p>
        </div>

        <Link
          to="/student/courses"
          className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold hover:border-indigo-400 self-start"
        >
          My Courses ({data.registeredCredits}/{data.maxCredits} Cr) →
        </Link>
      </div>

      {/* Eligibility & Credit Cap KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="portal-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-[var(--text-secondary)] font-medium">
              Registration Window
            </span>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                data.window?.isOpen
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-500/15 text-red-700 dark:text-red-300'
              }`}
            >
              {data.window?.isOpen ? 'OPEN' : 'CLOSED'}
            </span>
          </div>
          <div className="text-sm font-bold">Semester {user.semester} Batch</div>
          {slotStartIso && (
            <div className="text-[11px] text-[var(--text-secondary)] font-mono-num mt-1">
              Slot:{' '}
              {new Date(slotStartIso).toLocaleString('en-PK', {
                timeZone: 'Asia/Karachi',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              PKT
            </div>
          )}
        </div>

        <div className="portal-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-[var(--text-secondary)] font-medium">
              Credit Hour Load
            </span>
            <span className="font-mono-num text-xs font-bold">
              {data.registeredCredits} / {data.maxCredits} Cr
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden my-2">
            <div
              className={`h-full rounded-full transition-all ${
                data.registeredCredits >= 16 ? 'bg-amber-500' : 'bg-indigo-600'
              }`}
              style={{
                width: `${Math.min(100, (data.registeredCredits / data.maxCredits) * 100)}%`,
              }}
            />
          </div>
          <span className="text-[11px] text-[var(--text-secondary)]">
            {Math.max(0, data.maxCredits - data.registeredCredits)} credit hours remaining before 18-Cr cap
          </span>
        </div>

        <div className="portal-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-[var(--text-secondary)] font-medium">
              Fee Eligibility
            </span>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                data.feeStatus === 'paid' && !data.feeDefaulter
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-500/15 text-red-700 dark:text-red-300'
              }`}
            >
              {data.feeDefaulter
                ? 'DEFAULTER'
                : data.feeStatus === 'generated'
                ? 'UNPAID'
                : data.feeStatus}
            </span>
          </div>
          <div className="text-sm font-bold">
            {data.feeStatus === 'paid' && !data.feeDefaulter
              ? 'Cleared for Enrollment'
              : 'Registration Blocked'}
          </div>
          {data.feeStatus !== 'paid' && (
            <Link
              to="/student/fees"
              className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold hover:underline mt-1 inline-block"
            >
              Pay Fee Challan →
            </Link>
          )}
        </div>
      </div>

      {/* Explicit Eligibility Warning Banner if Blocked */}
      {(!data.window?.isOpen ||
        data.feeStatus !== 'paid' ||
        data.feeDefaulter ||
        slotBlocked) && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/45 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-200 flex items-start gap-3 text-xs sm:text-sm">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <strong className="font-bold block">Eligibility Notice</strong>
            {!data.window?.isOpen && (
              <p>Registration window for Semester {user.semester} is closed.</p>
            )}
            {data.feeDefaulter && (
              <p>You are marked as a fee defaulter. Contact the accounts office.</p>
            )}
            {data.feeStatus !== 'paid' && (
              <p>Pay your fee challan before registering.</p>
            )}
            {slotBlocked && slotStartIso && (
              <p>
                Your registration slot starts at{' '}
                {new Date(slotStartIso).toLocaleString('en-PK', {
                  timeZone: 'Asia/Karachi',
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}{' '}
                PKT.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="portal-card p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by course code or course title..."
            className="w-full h-10 pl-10 pr-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
          {[
            { id: 'all', label: 'All Courses' },
            { id: 'available', label: 'Open Seats' },
            { id: 'full', label: 'Full / Waitlist' },
            { id: 'mine', label: 'My Selections' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Courses Table */}
      <div className="portal-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/60 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                <th className="py-3.5 px-4">Code</th>
                <th className="py-3.5 px-4">Course Title</th>
                <th className="py-3.5 px-4">Department</th>
                <th className="py-3.5 px-4">Credits</th>
                <th className="py-3.5 px-4 min-w-[180px]">Remaining Seats</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
              {filtered.map((c) => {
                const pctFull =
                  c.totalSeats > 0 ? Math.min(100, (c.enrolledCount / c.totalSeats) * 100) : 100;
                const isFull = c.remainingSeats === 0;
                const isLow = !isFull && c.remainingSeats <= 2;
                const isPending = pendingCourseId === c.id;

                return (
                  <tr
                    key={c.id}
                    className="hover:bg-[var(--bg-subtle)]/35 transition-colors"
                  >
                    <td className="py-4 px-4 whitespace-nowrap">
                      <span className="font-mono-num text-xs font-bold px-2.5 py-1 rounded-md bg-[var(--bg-subtle)] text-indigo-600 dark:text-indigo-300">
                        {c.code}
                      </span>
                    </td>
                    <td className="py-4 px-4 font-semibold min-w-[160px]">{c.title}</td>
                    <td className="py-4 px-4 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      {c.department || 'Computing'}
                    </td>
                    <td className="py-4 px-4 font-mono-num text-xs font-semibold whitespace-nowrap">
                      {c.creditHours} Cr
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center justify-between text-xs font-mono-num mb-1.5">
                        <span
                          className={`font-semibold ${
                            isFull
                              ? 'text-red-600 dark:text-red-400'
                              : isLow
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {isFull
                            ? '0 seats left (Full)'
                            : `${c.remainingSeats} / ${c.totalSeats} free`}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {c.enrolledCount} enrolled
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isFull
                              ? 'bg-red-500'
                              : isLow
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${pctFull}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      {c.myStatus === 'registered' ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Registered
                        </span>
                      ) : c.myStatus === 'waitlisted' ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-bold font-mono-num">
                          <Hourglass className="w-3.5 h-3.5" />
                          Waitlisted #{c.waitlistPosition}
                        </span>
                      ) : isFull ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleRegister(c, true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-800 dark:text-amber-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {isPending ? (
                            <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          <span>Join Waitlist</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleRegister(c, false)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          {isPending ? (
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : !data.window?.isOpen ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>Register</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Race Condition / Full Course Waitlist Offer Modal */}
      {waitlistPromptCourse && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="portal-card max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-1.5">
              Course Full — Join Waitlist?
            </h3>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              All seats in{' '}
              <strong className="text-[var(--text-primary)]">
                {waitlistPromptCourse.code} ({waitlistPromptCourse.title})
              </strong>{' '}
              were claimed. Join the waitlist to be registered automatically if a seat opens.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setWaitlistPromptCourse(null)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pendingCourseId === waitlistPromptCourse.id}
                onClick={() => handleRegister(waitlistPromptCourse, true)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Join Waitlist
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
