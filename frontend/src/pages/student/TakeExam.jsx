import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  Send,
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function TakeExam() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState({});
  const [deadlineMs, setDeadlineMs] = useState(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [saveState, setSaveState] = useState('Saved');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resultSummary, setResultSummary] = useState(null);

  const answersRef = useRef({});
  const saveTimerRef = useRef(null);
  const autoSubmittedRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    const startOrResume = async () => {
      setLoading(true);
      try {
        const res = await api.post(`/api/exams/${id}/start`, {});
        if (!mounted) return;
        const offset = res.serverNow ? new Date(res.serverNow).getTime() - Date.now() : 0;
        const mergedExam = {
          ...res.exam,
          questions: res.questions || res.exam?.questions || [],
        };
        const initialAnswers = res.answers || {};
        setExam(mergedExam);
        setAnswers(initialAnswers);
        answersRef.current = initialAnswers;
        setClockOffset(offset);
        const dMs = new Date(res.deadline).getTime();
        setDeadlineMs(dMs);
        setSecondsLeft(Math.max(0, Math.ceil((dMs - (Date.now() + offset)) / 1000)));
      } catch (err) {
        toast.error(err.message || 'Cannot start this exam');
        navigate('/student/exams');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    startOrResume();
    return () => {
      mounted = false;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleFinalSubmit = useCallback(
    async (isAuto = false) => {
      if (submitting || resultSummary) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setSubmitting(true);
      setConfirmSubmit(false);
      try {
        const res = await api.post(`/api/exams/${id}/submit`, {
          answers: answersRef.current,
        });
        setResultSummary(res);
        toast.success(
          isAuto
            ? `Time expired — exam auto-submitted! Score: ${res.score}/${res.totalMarks}`
            : `Exam submitted! Score: ${res.score}/${res.totalMarks}`
        );
      } catch (err) {
        toast.error(err.message || 'Submission error');
        navigate('/student/exams');
      } finally {
        setSubmitting(false);
      }
    },
    [id, navigate, resultSummary, submitting, toast]
  );

  useEffect(() => {
    if (!deadlineMs || resultSummary) return undefined;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((deadlineMs - (Date.now() + clockOffset)) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        handleFinalSubmit(true);
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [deadlineMs, clockOffset, resultSummary, handleFinalSubmit]);

  const selectOption = (qIndex, optIndex) => {
    if (resultSummary || submitting) return;
    const next = { ...answersRef.current, [qIndex]: optIndex };
    answersRef.current = next;
    setAnswers(next);
    setSaveState('Saving...');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      try {
        await api.patch(`/api/exams/${id}/answers`, { answers: answersRef.current });
        setSaveState('Saved');
      } catch (err) {
        setSaveState('Save error');
        if (err.code === 'DEADLINE_PASSED') {
          toast.error(err.message);
          navigate('/student/exams');
        }
      }
    }, 300);
  };

  if (loading || !exam) {
    return <div className="h-80 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  if (resultSummary) {
    return (
      <div className="max-w-xl mx-auto portal-card p-6 sm:p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
          Assessment Graded on Server
        </span>
        <h1 className="text-xl sm:text-2xl font-bold">{exam.title}</h1>
        <div className="py-4 px-6 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] inline-block">
          <span className="text-xs text-[var(--text-secondary)] block">Obtained Marks</span>
          <strong className="text-3xl font-bold font-mono-num text-indigo-600 dark:text-indigo-400">
            {resultSummary.score} / {resultSummary.totalMarks}
          </strong>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Official grade points appear on your transcript once the Administrator publishes results for this assessment.
        </p>
        <div className="pt-2">
          <Link
            to="/student/exams"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Online Exams</span>
          </Link>
        </div>
      </div>
    );
  }

  const mins = String(Math.floor((secondsLeft || 0) / 60)).padStart(2, '0');
  const secs = String((secondsLeft || 0) % 60).padStart(2, '0');
  const answeredCount = Object.keys(answers).length;
  const currentQ = exam.questions[currentIdx];
  const isUrgent = (secondsLeft || 0) < 120;
  const rawSel = answers[currentIdx] ?? answers[String(currentIdx)];

  return (
    <div className="space-y-5 max-w-5xl">
      {/* Sticky Exam Countdown Bar */}
      <div className="sticky top-16 z-20 portal-card p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
              {exam.courseCode}
            </span>
            <h1 className="text-sm sm:text-base font-bold truncate">{exam.title}</h1>
          </div>
          <span className="text-xs text-[var(--text-secondary)] hidden sm:inline">
            Server timer active · Refreshing resumes automatically without losing answers
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            ✓ {saveState}
          </span>

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono-num text-sm font-bold border ${
              isUrgent
                ? 'bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-800 text-red-600 dark:text-red-300 animate-pulse'
                : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-primary)]'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>
              {mins}:{secs}
            </span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => setConfirmSubmit(true)}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Submit Exam</span>
          </button>
        </div>
      </div>

      {/* Main Question + Navigator Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 portal-card p-5 sm:p-6 flex flex-col justify-between">
          {currentQ && (
            <div>
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-[var(--border-subtle)]">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Question {currentIdx + 1} of {exam.questions.length}
                </span>
                <span className="text-xs font-mono-num font-semibold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                  {currentQ.marks} {currentQ.marks === 1 ? 'Mark' : 'Marks'}
                </span>
              </div>

              <p className="text-sm sm:text-base font-semibold leading-relaxed mb-6">{currentQ.text}</p>

              <div className="space-y-3">
                {(currentQ.options || []).map((opt, optIdx) => {
                  const selected = rawSel !== undefined && Number(rawSel) === optIdx;
                  const letter = String.fromCharCode(65 + optIdx);
                  return (
                    <label
                      key={optIdx}
                      onClick={() => selectOption(currentIdx, optIdx)}
                      className={`flex items-center gap-3.5 p-3.5 rounded-xl border cursor-pointer transition-all ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-indigo-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${currentIdx}`}
                        checked={selected}
                        onChange={() => selectOption(currentIdx, optIdx)}
                        className="sr-only"
                      />
                      <span
                        className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-sm font-medium">{opt}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-6 mt-6 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            {currentIdx < exam.questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                <span>Next Question</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmSubmit(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
              >
                <span>Submit Exam</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right Question Navigator */}
        <div className="lg:col-span-4 space-y-4">
          <div className="portal-card p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold">Question Navigator</h2>
              <span className="text-xs font-mono-num text-[var(--text-secondary)]">
                {answeredCount} / {exam.questions.length} Answered
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {exam.questions.map((_, idx) => {
                const isAns =
                  answers[idx] !== undefined || answers[String(idx)] !== undefined;
                const isCur = idx === currentIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`h-9 rounded-lg font-mono-num text-xs font-bold cursor-pointer transition-all ${
                      isCur
                        ? 'bg-indigo-600 text-white ring-2 ring-indigo-400'
                        : isAns
                        ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-700'
                        : 'bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              Auto-submits automatically at <strong className="font-mono-num">00:00</strong>. Answer keys are never transmitted to the browser.
            </span>
          </div>
        </div>
      </div>

      {/* Confirm Submit Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="portal-card max-w-md w-full p-6">
            <h3 className="text-lg font-bold mb-2">Submit Final Attempt?</h3>
            <p className="text-sm text-[var(--text-secondary)] mb-5">
              You have answered{' '}
              <strong className="text-[var(--text-primary)] font-mono-num">
                {answeredCount} of {exam.questions.length}
              </strong>{' '}
              questions. Once submitted, you cannot re-open this assessment.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleFinalSubmit(false)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
