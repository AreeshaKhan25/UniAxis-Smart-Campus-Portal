import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Receipt,
  BookOpen,
  Bell,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Lock,
  CalendarDays,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function StudentDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [challanRes, regInfo, elig, cgpaInfo, notifs, ds] = await Promise.all([
        api.get('/api/fees/my-challan'),
        api.get('/api/registrations/my'),
        api.get('/api/registrations/eligibility'),
        api.get('/api/results/cgpa'),
        api.get('/api/notifications/my'),
        api.get('/api/exams/datesheet/my'),
      ]);
      setData({
        challan: challanRes.challan || challanRes,
        regInfo,
        elig,
        cgpaInfo,
        notifs,
        ds,
      });
    } catch (err) {
      toast.error(err.message || 'Failed to load dashboard', { onRetry: loadAll });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-36 rounded-2xl bg-[var(--bg-subtle)]" />
        <div className="h-20 rounded-xl bg-[var(--bg-subtle)]" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="h-56 rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-56 rounded-xl bg-[var(--bg-subtle)]" />
          <div className="h-56 rounded-xl bg-[var(--bg-subtle)]" />
        </div>
      </div>
    );
  }

  const { challan, regInfo, elig, cgpaInfo, notifs, ds } = data;
  const registeredList = regInfo.registered || [];
  const waitlistedList = regInfo.waitlisted || [];
  const unread = notifs.unread ?? notifs.unreadCount ?? 0;
  const isPaid = challan.status === 'paid';
  const winOpen = elig.window?.isOpen;

  const formatPkt = (iso) =>
    iso
      ? new Date(iso).toLocaleString('en-PK', {
          timeZone: 'Asia/Karachi',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—';

  return (
    <div className="space-y-6">
      {/* Royal Plum Student Summary Hero Banner */}
      <section className="plum-hero-banner rounded-3xl text-white p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-[0_14px_32px_-8px_rgba(111,59,189,0.42)]">
        <div className="relative z-10 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="font-mono-num text-xs font-bold px-3 py-1 rounded-full bg-white/18 text-white border border-white/25">
              {user.rollNumber}
            </span>
            <span className="text-xs text-purple-100 font-medium">
              {user.program || user.department} · Semester {user.semester}
            </span>
            {user.feeDefaulter && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-500/35 text-white border border-red-300/40">
                Fee Defaulter Hold
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-3xl font-bold tracking-tight truncate">{user.name}</h1>
          <p className="text-xs sm:text-sm text-purple-100/85 mt-1 truncate">{user.email}</p>
        </div>

        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-white/14 backdrop-blur-xs border border-white/20 px-3.5 sm:px-4 py-3">
            <span className="text-[11px] uppercase tracking-wider text-purple-100 block">
              CGPA
            </span>
            <strong className="text-xl sm:text-2xl font-bold font-mono-num mt-0.5 block">
              {Number(cgpaInfo.cgpa || 0).toFixed(2)}
            </strong>
          </div>

          <div className="rounded-2xl bg-white/14 backdrop-blur-xs border border-white/20 px-3.5 sm:px-4 py-3">
            <span className="text-[11px] uppercase tracking-wider text-purple-100 block">
              Credits
            </span>
            <strong className="text-xl sm:text-2xl font-bold font-mono-num mt-0.5 block">
              {regInfo.totalCreditHours}{' '}
              <span className="text-sm font-normal text-purple-200">/ {regInfo.maxCreditHours}</span>
            </strong>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white/14 backdrop-blur-xs border border-white/20 px-3.5 sm:px-4 py-3">
            <span className="text-[11px] uppercase tracking-wider text-purple-100 block">
              Fee Status
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full mt-1.5 ${
                isPaid
                  ? 'bg-[#5BA642] text-white shadow-2xs'
                  : challan.status === 'rejected'
                  ? 'bg-red-500/80 text-white'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              {isPaid ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              {challan.status === 'generated' ? 'UNPAID' : challan.status.toUpperCase()}
            </span>
          </div>
        </div>
      </section>

      {/* Assigned Staggered Registration Slot & Window Banner */}
      <section
        className={`rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          winOpen
            ? 'border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/70 dark:bg-indigo-950/30'
            : 'border-amber-300 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              winOpen
                ? 'bg-indigo-600 text-white'
                : 'bg-amber-500 text-slate-950'
            }`}
          >
            {winOpen ? <Clock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold">
                Assigned Registration Slot:{' '}
                <span className="font-mono-num">
                  {elig.slot
                    ? `${formatPkt(elig.slot.start)} – ${formatPkt(elig.slot.end)} PKT`
                    : 'Standard Batch Slot'}
                </span>
              </h2>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  winOpen
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-red-500/15 text-red-700 dark:text-red-300'
                }`}
              >
                Semester {user.semester} Window: {winOpen ? 'OPEN' : 'CLOSED'}
              </span>
              {elig.enforceSlots && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
                  Strict Slot Enforcement Active
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {winOpen
                ? 'Course add and drop is currently open for your semester.'
                : `Registration for Semester ${user.semester} is closed.`}
            </p>
          </div>
        </div>

        <Link
          to="/student/register"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#5BA642] hover:bg-[#4C8F36] text-white text-xs font-bold shrink-0 shadow-sm hover:-translate-y-0.5 transition-all"
        >
          <span>Register Courses</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </section>

      {/* 3 Balanced Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card 1: Fee Challan */}
        <div className="portal-card portal-card-hover p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold">{challan.term} Challan</h3>
              </div>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                  isPaid
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : challan.status === 'rejected'
                    ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                {challan.status === 'generated' ? 'unpaid' : challan.status}
              </span>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <dt className="text-[var(--text-secondary)]">Challan Number</dt>
                <dd className="font-mono-num font-semibold">{challan.challanNumber}</dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <dt className="text-[var(--text-secondary)]">Tuition Amount</dt>
                <dd className="font-mono-num font-bold text-sm">
                  PKR {Number(challan.amount).toLocaleString()}
                </dd>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                <dt className="text-[var(--text-secondary)]">Due Date</dt>
                <dd className="font-mono-num">{challan.dueDate}</dd>
              </div>
              {challan.verificationCode && (
                <div className="flex justify-between py-1.5">
                  <dt className="text-[var(--text-secondary)]">Verification Code</dt>
                  <dd className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                    {challan.verificationCode}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <Link
            to="/student/fees"
            className="mt-5 w-full py-2.5 px-4 rounded-xl border border-[var(--border-subtle)] hover:border-indigo-400 text-center text-xs font-semibold transition-colors block"
          >
            {isPaid ? 'View Challan & Verification Code' : 'Pay Fee Challan →'}
          </Link>
        </div>

        {/* Card 2: Current Enrolled & Waitlisted Summary */}
        <div className="portal-card portal-card-hover p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold">Enrolled Courses</h3>
              </div>
              <span className="text-xs font-mono-num font-semibold text-[var(--text-secondary)]">
                {registeredList.length} Active
              </span>
            </div>

            {registeredList.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                No courses registered for this semester yet.
              </p>
            ) : (
              <div className="space-y-2">
                {registeredList.slice(0, 4).map((c) => (
                  <div
                    key={c.id}
                    className="p-2.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center justify-between text-xs"
                  >
                    <div className="min-w-0 pr-2 truncate">
                      <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400 mr-1.5">
                        {c.code}
                      </span>
                      <span className="font-medium">{c.title}</span>
                    </div>
                    <span className="font-mono-num text-[var(--text-secondary)] shrink-0">
                      {c.creditHours} Cr
                    </span>
                  </div>
                ))}
                {registeredList.length > 4 && (
                  <p className="text-[11px] text-[var(--text-secondary)] text-center pt-1">
                    +{registeredList.length - 4} more registered course(s)
                  </p>
                )}
              </div>
            )}

            {waitlistedList.length > 0 && (
              <div className="mt-3 px-3 py-2 rounded-lg bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-medium">
                Waitlisted in {waitlistedList.length} course(s) (auto-promotion active)
              </div>
            )}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2">
            <Link
              to="/student/courses"
              className="py-2.5 px-3 rounded-xl border border-[var(--border-subtle)] hover:border-indigo-400 text-center text-xs font-semibold transition-colors"
            >
              My Courses
            </Link>
            <Link
              to="/student/datesheet"
              className="py-2.5 px-3 rounded-xl border border-[var(--border-subtle)] hover:border-indigo-400 text-center text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1"
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>{ds.published ? 'My Date Sheet' : 'Date Sheet'}</span>
            </Link>
          </div>
        </div>

        {/* Card 3: Notifications & Academic Alerts */}
        <div className="portal-card portal-card-hover p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Bell className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold">Notifications</h3>
              </div>
              {unread > 0 && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                  {unread} New
                </span>
              )}
            </div>

            {(notifs.notifications || []).length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-secondary)]">
                No new alerts. Waitlist promotions and date sheet revisions appear here automatically.
              </div>
            ) : (
              <div className="space-y-2.5">
                {notifs.notifications.slice(0, 3).map((n) => (
                  <div
                    key={n.id}
                    className="p-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs"
                  >
                    <p className="leading-relaxed">{n.message}</p>
                    <span className="text-[10px] text-[var(--text-muted)] font-mono-num mt-1 block">
                      {formatPkt(n.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            to="/student/exams"
            className="mt-5 w-full py-2.5 px-4 rounded-xl bg-[var(--bg-subtle)] hover:bg-indigo-600 hover:text-white text-center text-xs font-semibold transition-colors block"
          >
            Take Exam →
          </Link>
        </div>
      </div>
    </div>
  );
}
