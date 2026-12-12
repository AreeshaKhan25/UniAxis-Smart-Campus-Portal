import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileQuestion, Clock, Play, Lock, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function StudentExams() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadExams = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/exams/available');
      setExams(res.exams || []);
    } catch (err) {
      toast.error(err.message || 'Unable to load online exams', { onRetry: loadExams });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return <div className="h-64 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold">Take Exam</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Server-timed multiple-choice assessments for your registered courses. Answers autosave in real time and resume safely on page refresh.
        </p>
      </div>

      {exams.length === 0 ? (
        <div className="portal-card p-10 text-center text-sm text-[var(--text-secondary)]">
          No online MCQ exams are assigned to your currently registered courses.
        </div>
      ) : (
        <div className="space-y-4">
          {exams.map((ex) => {
            const isCompleted =
              ex.attemptStatus === 'submitted' || ex.attemptStatus === 'auto_submitted';
            const canOpen = ex.canStart || ex.inProgress;
            return (
              <div
                key={ex.id}
                className="portal-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-xs font-bold px-2.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                      {ex.courseCode}
                    </span>
                    <h2 className="text-base font-bold">{ex.title}</h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)] font-mono-num">
                    <span className="inline-flex items-center gap-1">
                      <FileQuestion className="w-3.5 h-3.5" />
                      {ex.questionCount} MCQs · {ex.totalMarks} Marks
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Duration: {ex.durationMinutes} mins
                    </span>
                  </div>

                  {ex.opensAt && ex.closesAt && (
                    <div className="text-[11px] text-[var(--text-muted)] font-mono-num">
                      Window:{' '}
                      {new Date(ex.opensAt).toLocaleString('en-PK', {
                        timeZone: 'Asia/Karachi',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}{' '}
                      →{' '}
                      {new Date(ex.closesAt).toLocaleString('en-PK', {
                        timeZone: 'Asia/Karachi',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}{' '}
                      PKT
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                  {canOpen ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/student/exams/${ex.id}`)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>
                        {ex.attemptStatus === 'in_progress' || ex.inProgress
                          ? 'Resume Exam'
                          : 'Take Exam'}
                      </span>
                    </button>
                  ) : isCompleted ? (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold font-mono-num">
                      <CheckCircle2 className="w-4 h-4" />
                      Score: {ex.score} / {ex.totalMarks}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-xs font-semibold">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>{ex.reason || 'Unavailable'}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
