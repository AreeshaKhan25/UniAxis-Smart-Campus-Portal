import { useEffect, useState } from 'react';
import {
  Download,
  Clock,
  Users,
} from 'lucide-react';
import { api, downloadBackendCsv } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function RegistrationControl() {
  const { toast } = useToast();
  const [windowsData, setWindowsData] = useState(null);
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [roster, setRoster] = useState(null);
  const [loading, setLoading] = useState(true);
  const [togglingSem, setTogglingSem] = useState(null);
  const [togglingSlots, setTogglingSlots] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadInitial = async () => {
    setLoading(true);
    try {
      const [wRes, cRes] = await Promise.all([
        api.get('/api/admin/windows'),
        api.get('/api/admin/courses?page=1&limit=50'),
      ]);
      setWindowsData(wRes);
      const list = cRes.items || cRes.courses || [];
      setCourses(list);
      if (!selectedCourseId && list.length) {
        const defaultCourse = list.find((c) => c.code === 'CSC363') || list[0];
        setSelectedCourseId(String(defaultCourse.id));
      }
    } catch (err) {
      toast.error(err.message || 'Unable to load controls', { onRetry: loadInitial });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedCourseId) return;
    api
      .get(`/api/admin/courses/${selectedCourseId}/registrations`)
      .then(setRoster)
      .catch(() => {});
  }, [selectedCourseId]);

  const toggleWindow = async (sem, currentOpen) => {
    setTogglingSem(sem);
    try {
      await api.patch('/api/admin/window', { semester: sem, isOpen: !currentOpen });
      toast.success(`Semester ${sem} registration window ${!currentOpen ? 'opened' : 'closed'}.`);
      loadInitial();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingSem(null);
    }
  };

  const toggleEnforceSlots = async () => {
    if (!windowsData) return;
    setTogglingSlots(true);
    try {
      const next = !windowsData.enforceSlots;
      await api.patch('/api/admin/settings/enforce-slots', { value: next });
      toast.info(
        next
          ? 'Strict staggered slot enforcement enabled (blocks early registration).'
          : 'Strict staggered slot enforcement disabled.'
      );
      loadInitial();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingSlots(false);
    }
  };

  const handleExportRoster = async () => {
    if (!selectedCourseId) return;
    setExporting(true);
    try {
      await downloadBackendCsv(
        `/api/admin/courses/${selectedCourseId}/registrations.csv`,
        `${roster?.course?.code || 'course'}_registrations.csv`
      );
      toast.success('Registrations CSV downloaded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  };

  if (loading || !windowsData) {
    return <div className="h-80 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const rosterRows = roster?.items || roster?.registrations || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold">Registration Windows &amp; Reports</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Control per-semester registration windows, toggle staggered slot enforcement, and export course rosters.
        </p>
      </div>

      {/* Semester Window Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {(windowsData.windows || []).map((w) => {
          const openIso = w.opensAt || w.startTime;
          const closeIso = w.closesAt || w.endTime;
          return (
            <div key={w.semester} className="portal-card p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-bold">Semester {w.semester}</span>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      w.isOpen
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-red-500/15 text-red-600 dark:text-red-400'
                    }`}
                  >
                    {w.isOpen ? 'OPEN' : 'CLOSED'}
                  </span>
                </div>
                {openIso && closeIso && (
                  <p className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                    Scheduled:{' '}
                    {new Date(openIso).toLocaleDateString('en-PK', { timeZone: 'Asia/Karachi' })} –{' '}
                    {new Date(closeIso).toLocaleDateString('en-PK', { timeZone: 'Asia/Karachi' })}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={togglingSem === w.semester}
                onClick={() => toggleWindow(w.semester, w.isOpen)}
                className={`mt-4 w-full py-2 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60 transition-colors ${
                  w.isOpen
                    ? 'border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 text-red-600 dark:text-red-300 hover:bg-red-100'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                }`}
              >
                {togglingSem === w.semester
                  ? 'Updating...'
                  : w.isOpen
                  ? 'Close Window'
                  : 'Open Window'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Staggered Slot Enforcement */}
      <div className="portal-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-bold">Staggered Slot Enforcement</h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-2xl">
            Every student is assigned a staggered registration time slot to distribute peak traffic. Enable strict enforcement to block registration requests submitted before a student&apos;s assigned slot start time (<code className="font-mono-num">SLOT_NOT_STARTED</code>).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-xs font-semibold">
            Status:{' '}
            <strong
              className={
                windowsData.enforceSlots
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[var(--text-secondary)]'
              }
            >
              {windowsData.enforceSlots ? 'ENFORCING SLOTS' : 'INFORMATIONAL ONLY'}
            </strong>
          </span>
          <button
            type="button"
            disabled={togglingSlots}
            onClick={toggleEnforceSlots}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            {windowsData.enforceSlots ? 'Disable Slot Enforcement' : 'Enable Slot Enforcement'}
          </button>
        </div>
      </div>

      {/* Per-Course Registration Roster & CSV Export */}
      <div className="portal-card overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-base font-bold">Course Enrollment &amp; Waitlist Roster</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="h-9 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-semibold max-w-full"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title} ({c.enrolledCount}/{c.totalSeats})
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={exporting || !selectedCourseId}
              onClick={handleExportRoster}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
            </button>
          </div>
        </div>

        {roster && (
          <div className="overflow-x-auto">
            {rosterRows.length === 0 ? (
              <p className="p-8 text-center text-xs text-[var(--text-secondary)]">
                No active registrations or waitlisted students for {roster.course.code}.
              </p>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Roll Number</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Email / Program</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm">
                  {rosterRows.map((r, idx) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-mono-num text-xs text-[var(--text-secondary)]">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-mono-num font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {r.rollNumber}
                      </td>
                      <td className="py-3 px-4 font-medium whitespace-nowrap">
                        {r.name || r.studentName}
                      </td>
                      <td className="py-3 px-4 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                        {r.email || r.program || '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                            r.status === 'registered'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleString('en-PK', {
                          timeZone: 'Asia/Karachi',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
