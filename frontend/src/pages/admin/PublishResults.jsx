import { useEffect, useState } from 'react';
import {
  Download,
  Send,
  Pencil,
  X,
} from 'lucide-react';
import { api, downloadBackendCsv } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function PublishResults() {
  const { toast } = useToast();
  const [examsData, setExamsData] = useState(null);
  const [availableCourses, setAvailableCourses] = useState([]);
  const [filterMode, setFilterMode] = useState('course'); // 'course' | 'exam'
  const [courseCode, setCourseCode] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');
  const [stats, setStats] = useState(null);
  const [resultsList, setResultsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [publishingId, setPublishingId] = useState(null);
  const [editRow, setEditRow] = useState(null);
  const [newMarks, setNewMarks] = useState('');
  const [savingMark, setSavingMark] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadAnalytics = async (mode, code, exId) => {
    const queryStr =
      mode === 'exam' && exId
        ? `examId=${encodeURIComponent(exId)}`
        : code
        ? `courseCode=${encodeURIComponent(code)}`
        : '';
    if (!queryStr) {
      setStats(null);
      setResultsList([]);
      return;
    }
    const [stRes, listRes] = await Promise.all([
      api.get(`/api/admin/results/stats?${queryStr}`),
      api.get(`/api/admin/results?${queryStr}`),
    ]);
    setStats(stRes);
    setResultsList(listRes.items || listRes.results || []);
  };

  const loadInitial = async () => {
    setLoading(true);
    try {
      const [exRes, cRes] = await Promise.all([
        api.get('/api/admin/exams'),
        api.get('/api/admin/results/courses'),
      ]);
      setExamsData(exRes);
      const codes = cRes.courses || [];
      setAvailableCourses(codes);
      const activeCode = courseCode || codes[0] || '';
      if (!courseCode && activeCode) setCourseCode(activeCode);
      await loadAnalytics(filterMode, activeCode, selectedExamId);
    } catch (err) {
      toast.error(err.message || 'Unable to load results console', {
        onRetry: loadInitial,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectCourse = async (code) => {
    setFilterMode('course');
    setCourseCode(code);
    try {
      await loadAnalytics('course', code, selectedExamId);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleInspectExam = async (examId) => {
    setFilterMode('exam');
    setSelectedExamId(String(examId));
    try {
      await loadAnalytics('exam', courseCode, String(examId));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handlePublishQuiz = async (examId, title) => {
    setPublishingId(examId);
    try {
      const res = await api.patch('/api/admin/results/publish', { examId });
      const count = res.published ?? res.publishedCount ?? 0;
      toast.success(
        res.message ||
          `Published results for ${title} (${count} graded attempt(s) added to transcripts).`
      );
      setFilterMode('exam');
      setSelectedExamId(String(examId));
      const [exRes, cRes] = await Promise.all([
        api.get('/api/admin/exams'),
        api.get('/api/admin/results/courses'),
      ]);
      setExamsData(exRes);
      setAvailableCourses(cRes.courses || []);
      await loadAnalytics('exam', courseCode, String(examId));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPublishingId(null);
    }
  };

  const saveEditedMark = async (e) => {
    e.preventDefault();
    if (!editRow || savingMark) return;
    setSavingMark(true);
    try {
      const res = await api.patch(`/api/admin/results/${editRow.id}`, {
        marks: Number(newMarks),
      });
      toast.success(
        res.message ||
          `Updated marks for ${editRow.rollNumber}. Student GPA & CGPA recalculated automatically!`
      );
      setEditRow(null);
      await loadAnalytics(filterMode, courseCode, selectedExamId);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingMark(false);
    }
  };

  const handleExportCsv = async () => {
    const queryStr =
      filterMode === 'exam' && selectedExamId
        ? `examId=${encodeURIComponent(selectedExamId)}`
        : courseCode
        ? `courseCode=${encodeURIComponent(courseCode)}`
        : '';
    if (!queryStr) return;
    setExporting(true);
    try {
      await downloadBackendCsv(
        `/api/admin/results/export.csv?${queryStr}`,
        `results_${filterMode === 'exam' ? `exam${selectedExamId}` : courseCode}.csv`
      );
      toast.success('Results CSV downloaded.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExporting(false);
    }
  };

  if (loading || !examsData) {
    return <div className="h-80 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const onlineQuizzes = examsData.quizzes || examsData.onlineQuizzes || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold">Publish Results</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Publish online assessment scores to student transcripts, inspect course analytics, edit marks, and export CSV sheets.
        </p>
      </div>

      {/* Online Quizzes Publish Queue */}
      <div className="portal-card p-5 space-y-3">
        <h2 className="text-base font-bold">Online Assessments — Result Publication</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {onlineQuizzes.map((q) => (
            <div
              key={q.id}
              className="p-4 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono-num text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {q.courseCode}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      q.isResultPublished
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {q.isResultPublished ? 'Published' : 'Unpublished'}
                  </span>
                </div>
                <div className="text-sm font-semibold">{q.title}</div>
                <div className="text-xs text-[var(--text-secondary)] font-mono-num mt-1">
                  Attempts: {q.attempts ?? q.attemptCount ?? 0} ({q.graded ?? 0} graded)
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleInspectExam(q.id)}
                  className="px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold hover:border-indigo-400 cursor-pointer"
                >
                  Inspect
                </button>
                <button
                  type="button"
                  disabled={publishingId === q.id}
                  onClick={() => handlePublishQuiz(q.id, q.title)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {publishingId === q.id
                      ? 'Publishing...'
                      : q.isResultPublished
                      ? 'Re-Publish'
                      : 'Publish Results'}
                  </span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Per-Course / Per-Exam Stats & Grade Sheet */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Course Analytics:
            </label>
            <select
              value={filterMode === 'course' ? courseCode : ''}
              onChange={(e) => e.target.value && handleSelectCourse(e.target.value)}
              className="h-10 px-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-mono-num font-bold"
            >
              {filterMode === 'exam' && <option value="">Viewing Exam #{selectedExamId}</option>}
              {availableCourses.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={exporting || resultsList.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-indigo-400 disabled:opacity-50 text-xs font-semibold cursor-pointer self-start"
          >
            <Download className="w-4 h-4" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>

        {/* 4 Stats KPIs */}
        {stats && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="portal-card p-4">
              <span className="text-xs text-[var(--text-secondary)] block">Class Average</span>
              <strong className="text-2xl font-bold font-mono-num mt-0.5 block">
                {stats.averagePercentage != null ? `${stats.averagePercentage}%` : '—'}
              </strong>
            </div>
            <div className="portal-card p-4">
              <span className="text-xs text-[var(--text-secondary)] block">Highest Score</span>
              <strong className="text-2xl font-bold font-mono-num text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                {stats.highestPercentage != null ? `${stats.highestPercentage}%` : '—'}
              </strong>
            </div>
            <div className="portal-card p-4">
              <span className="text-xs text-[var(--text-secondary)] block">Lowest Score</span>
              <strong className="text-2xl font-bold font-mono-num text-red-600 dark:text-red-400 mt-0.5 block">
                {stats.lowestPercentage != null ? `${stats.lowestPercentage}%` : '—'}
              </strong>
            </div>
            <div className="portal-card p-4">
              <span className="text-xs text-[var(--text-secondary)] block">Pass Rate</span>
              <strong className="text-2xl font-bold font-mono-num text-indigo-600 dark:text-indigo-400 mt-0.5 block">
                {stats.passRate != null ? `${stats.passRate}%` : '—'}{' '}
                <span className="text-xs font-normal text-[var(--text-secondary)]">
                  ({stats.count || 0} records)
                </span>
              </strong>
            </div>
          </div>
        )}

        {/* Grade Table */}
        <div className="portal-card overflow-hidden">
          {resultsList.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
              No published results found for this selection yet.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[480px]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="py-3 px-4">Roll No.</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Course</th>
                    <th className="py-3 px-4">Obtained Marks</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Percentage</th>
                    <th className="py-3 px-4">Grade</th>
                    <th className="py-3 px-4 text-right">Correct Marks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm">
                  {resultsList.map((r) => (
                    <tr key={r.id} className="hover:bg-[var(--bg-subtle)]/30">
                      <td className="py-3 px-4 font-mono-num font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {r.rollNumber}
                      </td>
                      <td className="py-3 px-4 font-medium whitespace-nowrap">
                        {r.name || r.studentName}
                      </td>
                      <td className="py-3 px-4 font-mono-num whitespace-nowrap">{r.courseCode}</td>
                      <td className="py-3 px-4 font-mono-num font-bold whitespace-nowrap">{r.marks}</td>
                      <td className="py-3 px-4 font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
                        {r.totalMarks}
                      </td>
                      <td className="py-3 px-4 font-mono-num whitespace-nowrap">{r.percentage}%</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-mono-num text-xs font-bold px-2 py-0.5 rounded bg-[var(--bg-subtle)]">
                          {r.grade}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditRow(r);
                            setNewMarks(String(r.marks));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] hover:border-indigo-400 text-xs font-semibold cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit Mark</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Edit Mark Modal */}
      {editRow && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="portal-card max-w-sm w-full p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold">Correct Student Mark</h3>
              <button
                type="button"
                onClick={() => setEditRow(null)}
                className="p-1 text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mb-4">
              Updating <strong className="text-[var(--text-primary)]">{editRow.name || editRow.studentName}</strong> (
              <span className="font-mono-num">{editRow.rollNumber}</span>) in{' '}
              <strong className="font-mono-num">{editRow.courseCode}</strong>. Semester GPA and CGPA recompute automatically.
            </p>
            <form onSubmit={saveEditedMark} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Marks (0 – {editRow.totalMarks})
                </label>
                <input
                  type="number"
                  min={0}
                  max={editRow.totalMarks}
                  step="0.5"
                  required
                  value={newMarks}
                  onChange={(e) => setNewMarks(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditRow(null)}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingMark}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {savingMark ? 'Saving...' : 'Save Mark'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
