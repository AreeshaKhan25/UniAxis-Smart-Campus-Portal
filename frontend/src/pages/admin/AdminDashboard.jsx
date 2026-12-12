import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Receipt,
  TrendingUp,
  AlertTriangle,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function AdminDashboard() {
  const { toast } = useToast();
  const [stats, setStats] = useState(null);
  const [studentsData, setStudentsData] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadStats = async () => {
    setLoading(true);
    try {
      const [sRes, stuRes] = await Promise.all([
        api.get('/api/admin/stats'),
        api.get(`/api/admin/students?search=${encodeURIComponent(search)}&page=${page}&limit=8`),
      ]);
      setStats(sRes);
      setStudentsData(stuRes);
    } catch (err) {
      toast.error(err.message || 'Failed to load admin dashboard', { onRetry: loadStats });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const handleSearch = async (e) => {
    e.preventDefault();
    setPage(1);
    try {
      const stuRes = await api.get(
        `/api/admin/students?search=${encodeURIComponent(search)}&page=1&limit=8`
      );
      setStudentsData(stuRes);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading || !stats || !studentsData) {
    return <div className="h-96 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const paid = stats.challans?.paid || 0;
  const unpaid = stats.challans?.unpaid ?? stats.challans?.generated ?? 0;
  const rejected = stats.challans?.rejected || 0;
  const totalChallans = stats.challans?.total ?? paid + unpaid + rejected;
  const paidPct = totalChallans > 0 ? Math.round((paid / totalChallans) * 100) : 0;

  const studentRows = studentsData.items || studentsData.students || [];
  const totalPages =
    studentsData.totalPages || Math.max(1, Math.ceil((studentsData.total || 0) / (studentsData.limit || 8)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Campus-wide enrollment metrics, challan collections, bottleneck seats, and student directory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/registration"
            className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold hover:border-indigo-400"
          >
            Registration Windows &amp; Reports
          </Link>
          <Link
            to="/admin/exams"
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            Exams &amp; Date Sheet →
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="portal-card portal-card-hover p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              {stats.totalTeachers != null ? `${stats.totalTeachers} Faculty` : 'Active Directory'}
            </span>
          </div>
          <span className="text-xs text-[var(--text-secondary)] block">Total Students</span>
          <strong className="text-2xl font-bold font-mono-num mt-0.5 block">
            {stats.totalStudents}
          </strong>
        </div>

        <div className="portal-card portal-card-hover p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-mono-num">
              {paidPct}% Paid
            </span>
          </div>
          <span className="text-xs text-[var(--text-secondary)] block">
            Challans (Paid / Unpaid / Rej.)
          </span>
          <strong className="text-xl font-bold font-mono-num mt-0.5 block">
            {paid}
            <span className="text-sm font-normal text-[var(--text-secondary)]">
              {' '}
              / {unpaid} / {rejected}
            </span>
          </strong>
        </div>

        <div className="portal-card portal-card-hover p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            {stats.totalRegistrations != null && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                {stats.totalRegistrations} Total Active
              </span>
            )}
          </div>
          <span className="text-xs text-[var(--text-secondary)] block">Registrations Today</span>
          <strong className="text-2xl font-bold font-mono-num mt-0.5 block">
            {stats.registrationsToday}
          </strong>
        </div>

        <div className="portal-card portal-card-hover p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-500/15 text-red-600 dark:text-red-400">
              Capacity Watch
            </span>
          </div>
          <span className="text-xs text-[var(--text-secondary)] block">
            Courses Nearly Full (≤2 Seats)
          </span>
          <strong className="text-2xl font-bold font-mono-num text-red-600 dark:text-red-400 mt-0.5 block">
            {(stats.nearlyFullCourses || []).length}
          </strong>
        </div>
      </div>

      {/* Two-Column Content: Student Directory Search + Nearly Full Courses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Student Search Directory */}
        <div className="lg:col-span-8 portal-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Student Lookup Directory</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  to="/admin/users?tab=students&add=1"
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                >
                  + Add Student
                </Link>
                <Link
                  to="/admin/users?tab=teachers"
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-indigo-400 text-xs font-bold"
                >
                  Manage Teachers ({stats.totalTeachers ?? 1})
                </Link>
              </div>
            </div>

            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by student name or roll number..."
                  className="w-full h-10 pl-10 pr-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 h-10 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Search
              </button>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="py-3 px-4">Roll No.</th>
                  <th className="py-3 px-4">Student Name</th>
                  <th className="py-3 px-4">Sem</th>
                  <th className="py-3 px-4">Fee Status</th>
                  <th className="py-3 px-4">Credits</th>
                  <th className="py-3 px-4 text-right">CGPA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm">
                {studentRows.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--bg-subtle)]/30">
                    <td className="py-3 px-4 font-mono-num font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                      {s.rollNumber}
                    </td>
                    <td className="py-3 px-4 font-medium min-w-[140px]">
                      {s.name}
                      {s.feeDefaulter && (
                        <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-400">
                          Defaulter
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-num whitespace-nowrap">{s.semester}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          s.feeStatus === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : s.feeStatus === 'rejected'
                            ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {s.feeStatus === 'generated' ? 'unpaid' : s.feeStatus || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono-num whitespace-nowrap">
                      {s.registeredCredits ?? 0} / 18
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold whitespace-nowrap">
                      {Number(s.cgpa ?? 0).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              Page {studentsData.page} of {totalPages} ({studentsData.total} students)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
                aria-label="Next page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Courses Near Capacity */}
        <div className="lg:col-span-4 portal-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold">Courses Nearly Full</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                ≤ 2 seats remaining or ≥ 80% full
              </p>
            </div>
            <Link
              to="/admin/courses"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
            >
              <span>Manage Courses</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {(stats.nearlyFullCourses || []).length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
              All courses currently have comfortable seat buffers.
            </p>
          ) : (
            <div className="space-y-2.5">
              {stats.nearlyFullCourses.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        {c.code}
                      </span>
                      <span className="text-xs text-[var(--text-secondary)]">
                        Sem {c.semester}
                      </span>
                    </div>
                    <div className="text-xs font-semibold truncate mt-0.5">{c.title}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block font-mono-num text-xs font-bold px-2 py-0.5 rounded-full ${
                        c.remainingSeats === 0
                          ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {c.enrolledCount} / {c.totalSeats}
                    </span>
                    {c.waitlistCount > 0 && (
                      <span className="block text-[10px] text-amber-600 font-mono-num mt-0.5">
                        +{c.waitlistCount} waitlisted
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
