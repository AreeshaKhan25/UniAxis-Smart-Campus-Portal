import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Printer, Lock, Clock, MapPin, RotateCw } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function MyDateSheet() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDateSheet = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/exams/datesheet/my');
      setData(res);
    } catch (err) {
      toast.error(err.message || 'Unable to load date sheet', { onRetry: loadDateSheet });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDateSheet();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading || !data) {
    return <div className="h-64 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const entries = data.entries || [];

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">My Date Sheet</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Official examination schedule filtered to your registered courses ({user.rollNumber}).
          </p>
        </div>

        {data.published && entries.length > 0 && (
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer self-start"
          >
            <Printer className="w-4 h-4" />
            <span>Print Date Sheet</span>
          </button>
        )}
      </div>

      {/* Fee Unpaid Exam Entry Block Banner */}
      {data.entryBlocked && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/55 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div>
              <strong className="font-bold text-sm block">
                Exam entry blocked: fee unpaid
              </strong>
              <span className="text-xs opacity-90">
                Your semester fee challan is unpaid. Clear your dues to validate exam hall admission.
              </span>
            </div>
          </div>
          <Link
            to="/student/fees"
            className="no-print px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shrink-0 self-start sm:self-auto"
          >
            Pay Fee Challan →
          </Link>
        </div>
      )}

      {!data.published ? (
        <div className="portal-card p-10 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-3">
            <CalendarDays className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold mb-1">
            The date sheet has not been published yet
          </h2>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            The Examination Office is finalizing clash checks across halls and student batches. Once published by the Administrator, your registered course exams will appear here automatically.
          </p>
        </div>
      ) : entries.length === 0 ? (
        <div className="portal-card p-10 text-center text-sm text-[var(--text-secondary)]">
          The date sheet is published, and you have no scheduled exams for your currently registered courses.
        </div>
      ) : (
        <div className="portal-card print-full overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">
              Student: <strong className="text-[var(--text-primary)]">{user.name}</strong> (
              <span className="font-mono-num">{user.rollNumber}</span>) · Semester {user.semester}
            </div>
            <span className="text-xs font-mono-num font-semibold text-[var(--text-secondary)]">
              {entries.length} Exam(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-5">Start Time</th>
                  <th className="py-3 px-5">Course</th>
                  <th className="py-3 px-5">Type</th>
                  <th className="py-3 px-5">Duration</th>
                  <th className="py-3 px-5">Room / Hall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                {entries.map((e) => (
                  <tr key={e.id} className="hover:bg-[var(--bg-subtle)]/30">
                    <td className="py-4 px-5 font-mono-num font-semibold whitespace-nowrap">{e.date}</td>
                    <td className="py-4 px-5 font-mono-num text-xs whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        {e.startTime} PKT
                      </span>
                    </td>
                    <td className="py-4 px-5 min-w-[180px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {e.courseCode}
                        </span>
                        <span className="font-semibold">{e.courseTitle}</span>
                        {e.revised && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
                            <RotateCw className="w-2.5 h-2.5" />
                            Revised
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-5 capitalize text-xs font-medium whitespace-nowrap">{e.type}</td>
                    <td className="py-4 px-5 font-mono-num text-xs text-[var(--text-secondary)] whitespace-nowrap">
                      {e.durationMinutes} mins
                    </td>
                    <td className="py-4 px-5 font-mono-num text-xs font-semibold whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-indigo-500" />
                        {e.room}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
