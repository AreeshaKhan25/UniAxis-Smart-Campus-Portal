import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Pencil,
  Send,
  X,
  FileQuestion,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const emptyQuestion = () => ({
  text: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  marks: 1,
});

function toLocalDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export default function ManageExams() {
  const { user } = useAuth();
  const { toast } = useToast();
  const isTeacherOnly = user?.role === 'teacher';

  const [activeTab, setActiveTab] = useState(isTeacherOnly ? 'quizzes' : 'datesheet');
  const [data, setData] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [publishConflicts, setPublishConflicts] = useState([]);
  const [publishing, setPublishing] = useState(false);

  const [entryModal, setEntryModal] = useState(null); // 'add' | 'edit'
  const [entryForm, setEntryForm] = useState({
    id: null,
    courseId: '',
    type: 'final',
    date: '2027-05-16',
    startTime: '09:00',
    durationMinutes: 120,
    room: 'LH-4',
    totalMarks: 100,
  });
  const [clashErrors, setClashErrors] = useState([]);
  const [savingEntry, setSavingEntry] = useState(false);

  // Online MCQ Form (clean empty questions — zero unreal dummy text)
  const now = new Date();
  const later = new Date(now.getTime() + 4 * 3600000);
  const [quizCourseId, setQuizCourseId] = useState('');
  const [quizTitle, setQuizTitle] = useState('');
  const [quizDuration, setQuizDuration] = useState(15);
  const [quizOpensAt, setQuizOpensAt] = useState(toLocalDateTime(now));
  const [quizClosesAt, setQuizClosesAt] = useState(toLocalDateTime(later));
  const [questions, setQuestions] = useState(() => Array.from({ length: 10 }, emptyQuestion));
  const [creatingQuiz, setCreatingQuiz] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [exRes, cRes] = await Promise.all([
        api.get('/api/admin/exams'),
        api.get('/api/admin/course-options'),
      ]);
      setData(exRes);
      const cList = cRes.courses || [];
      setCourses(cList);
      if (!quizCourseId && cList.length) {
        setQuizCourseId(String(cList[0].id));
      }
    } catch (err) {
      toast.error(err.message || 'Failed to load exams', { onRetry: loadAll });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openEditEntry = (e) => {
    setClashErrors([]);
    setEntryForm({
      id: e.id,
      courseId: e.courseId,
      courseCode: e.courseCode,
      type: e.type,
      date: e.date,
      startTime: e.startTime || '09:00',
      durationMinutes: e.durationMinutes,
      room: e.room,
      totalMarks: e.totalMarks,
    });
    setEntryModal('edit');
  };

  const openAddEntry = () => {
    setClashErrors([]);
    setEntryForm({
      id: null,
      courseId: courses[0]?.id || '',
      type: 'final',
      date: '2027-05-16',
      startTime: '09:00',
      durationMinutes: 120,
      room: 'LH-5',
      totalMarks: 100,
    });
    setEntryModal('add');
  };

  const saveDateSheetEntry = async (e) => {
    e.preventDefault();
    setSavingEntry(true);
    setClashErrors([]);
    try {
      const payload = {
        courseId: Number(entryForm.courseId),
        type: entryForm.type,
        date: entryForm.date,
        startTime: entryForm.startTime,
        durationMinutes: Number(entryForm.durationMinutes),
        room: entryForm.room,
        totalMarks: Number(entryForm.totalMarks),
      };
      if (entryModal === 'add') {
        await api.post('/api/admin/exams', payload);
        toast.success('Date sheet entry added (0 clashes).');
      } else {
        const res = await api.patch(`/api/admin/exams/${entryForm.id}`, payload);
        toast.success(res.message || `Updated ${entryForm.courseCode} schedule!`);
      }
      setEntryModal(null);
      setPublishConflicts([]);
      loadAll();
    } catch (err) {
      const list = err.details?.conflicts || err.details?.clashes;
      if (Array.isArray(list) && list.length) {
        setClashErrors(list);
      } else {
        toast.error(err.message || 'Could not save entry');
      }
    } finally {
      setSavingEntry(false);
    }
  };

  const handlePublishDateSheet = async () => {
    setPublishing(true);
    setPublishConflicts([]);
    try {
      const res = await api.patch('/api/admin/datesheet/publish', {});
      toast.success(
        res.message || `Date sheet published across ${res.published ?? res.count ?? 0} exams!`
      );
      loadAll();
    } catch (err) {
      const list = err.details?.conflicts || err.details?.clashes;
      if (Array.isArray(list)) setPublishConflicts(list);
      toast.error(err.message || 'Cannot publish date sheet while clashes exist.');
    } finally {
      setPublishing(false);
    }
  };

  const updateQuestion = (idx, patch) => {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIdx, optIdx, val) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx ? { ...q, options: q.options.map((o, j) => (j === optIdx ? val : o)) } : q
      )
    );
  };

  const handleCreateQuiz = async (e) => {
    e.preventDefault();
    if (questions.length < 10) {
      toast.error('An online exam requires at least 10 questions.');
      return;
    }
    setCreatingQuiz(true);
    try {
      const res = await api.post('/api/admin/exams', {
        type: 'quiz',
        courseId: Number(quizCourseId),
        title: quizTitle,
        durationMinutes: Number(quizDuration),
        opensAt: new Date(quizOpensAt).toISOString(),
        closesAt: new Date(quizClosesAt).toISOString(),
        questions,
      });
      toast.success(res.message || `Created online MCQ exam (${questions.length} questions)!`);
      setQuizTitle('');
      setQuestions(Array.from({ length: 10 }, emptyQuestion));
      loadAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreatingQuiz(false);
    }
  };

  if (loading || !data) {
    return <div className="h-80 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const dateSheetExams = data.dateSheet || data.dateSheetExams || [];
  const onlineQuizzes = data.quizzes || data.onlineQuizzes || [];
  const isPublished = Boolean(data.dateSheetPublished ?? data.isDateSheetPublished);
  const clashingRows = dateSheetExams.filter((x) => (x.clashes?.length || 0) > 0 || x.hasClash);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">
            {isTeacherOnly ? 'Create Online Exam' : 'Manage Exams & Date Sheet'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {isTeacherOnly
              ? 'Author server-timed multiple-choice assessments (minimum 10 questions).'
              : 'Automatic room & student clash detection, date-sheet publishing, and online MCQ exams.'}
          </p>
        </div>

        {!isTeacherOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('datesheet')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                activeTab === 'datesheet'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)]'
              }`}
            >
              Date Sheet ({dateSheetExams.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quizzes')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                activeTab === 'quizzes'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)]'
              }`}
            >
              Online MCQ Exams ({onlineQuizzes.length})
            </button>
          </div>
        )}
      </div>

      {activeTab === 'datesheet' && !isTeacherOnly && (
        <>
          {/* Clash Alert or Ready Banner */}
          <div
            className={`p-4 sm:p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              clashingRows.length > 0
                ? 'bg-red-50 dark:bg-red-950/45 border-red-300 dark:border-red-800 text-red-900 dark:text-red-100'
                : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
            }`}
          >
            <div className="flex items-start gap-3">
              {clashingRows.length > 0 ? (
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div>
                <strong className="text-sm font-bold block">
                  {clashingRows.length > 0
                    ? `${clashingRows.length} Scheduled Exam Entries Have Active Clashes (Publishing Blocked)`
                    : isPublished
                    ? 'Date Sheet Published & Live for Students'
                    : 'Zero Clashes Detected — Ready to Publish Date Sheet'}
                </strong>
                <span className="text-xs opacity-90">
                  {clashingRows.length > 0
                    ? 'Edit the highlighted red rows (change room or date/time) to resolve conflicts before publishing.'
                    : isPublished
                    ? 'Any subsequent schedule edits automatically mark the entry Revised and notify registered students.'
                    : 'All room assignments and semester batches are verified conflict-free.'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={openAddEntry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-current/25 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Entry</span>
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublishDateSheet}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {publishing
                    ? 'Publishing...'
                    : isPublished
                    ? 'Re-Verify & Publish'
                    : 'Publish Date Sheet'}
                </span>
              </button>
            </div>
          </div>

          {publishConflicts.length > 0 && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/55 border border-red-300 dark:border-red-800 text-red-900 dark:text-red-100 text-xs space-y-1">
              <strong className="font-bold block text-sm">
                Publish Blocked — Active Conflicts:
              </strong>
              {publishConflicts.map((c, idx) => (
                <div key={idx}>• {c.message || c.reason}</div>
              ))}
            </div>
          )}

          {/* Date Sheet Table with Highlighted Clash Rows */}
          <div className="portal-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="py-3 px-4">Course</th>
                    <th className="py-3 px-4">Sem</th>
                    <th className="py-3 px-4">Date &amp; Time</th>
                    <th className="py-3 px-4">Room</th>
                    <th className="py-3 px-4">Clash / Status Check</th>
                    <th className="py-3 px-4 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm">
                  {dateSheetExams.map((ex) => {
                    const hasClash = (ex.clashes?.length || 0) > 0 || ex.hasClash;
                    return (
                      <tr
                        key={ex.id}
                        className={
                          hasClash
                            ? 'bg-red-50/80 dark:bg-red-950/35'
                            : 'hover:bg-[var(--bg-subtle)]/30'
                        }
                      >
                        <td className="py-3.5 px-4 min-w-[170px]">
                          <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400 mr-2">
                            {ex.courseCode}
                          </span>
                          <span className="font-semibold">{ex.courseTitle}</span>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs whitespace-nowrap">
                          Sem {ex.semester}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs whitespace-nowrap">
                          {ex.date} · {ex.startTime} ({ex.durationMinutes}m)
                        </td>
                        <td className="py-3.5 px-4 font-mono-num font-bold text-xs whitespace-nowrap">
                          {ex.room}
                        </td>
                        <td className="py-3.5 px-4 min-w-[200px]">
                          {hasClash ? (
                            <div className="space-y-1">
                              {(ex.clashes || []).map((c, idx) => (
                                <div
                                  key={idx}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-600 text-white text-[11px] font-semibold mr-1"
                                >
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>{c.message || c.reason}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {ex.isRevised ? 'Clear (Revised)' : 'No Clash'}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditEntry(ex)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-indigo-400 text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Online MCQ Quizzes Tab */}
      {(activeTab === 'quizzes' || isTeacherOnly) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 portal-card p-5 space-y-3">
            <h2 className="text-base font-bold">Existing Online MCQ Exams</h2>
            {onlineQuizzes.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No online exams created yet.</p>
            ) : (
              onlineQuizzes.map((q) => (
                <div
                  key={q.id}
                  className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                      {q.courseCode}
                    </span>
                    <span className="font-mono-num text-[var(--text-secondary)]">
                      {q.questionCount} Qs · {q.durationMinutes}m · {q.attempts ?? q.attemptCount ?? 0} Attempt(s)
                    </span>
                  </div>
                  <div className="font-semibold text-sm">{q.title}</div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleCreateQuiz}
            className="lg:col-span-7 portal-card p-5 sm:p-6 space-y-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileQuestion className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h2 className="text-base font-bold">Create Online Exam (≥10 Questions)</h2>
              </div>
              <button
                type="button"
                onClick={() => setQuestions((prev) => [...prev, emptyQuestion()])}
                className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] font-semibold cursor-pointer"
              >
                + Add Question ({questions.length})
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">Course</label>
                <select
                  required
                  value={quizCourseId}
                  onChange={(e) => setQuizCourseId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Exam Title</label>
                <input
                  type="text"
                  required
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="Enter exam title"
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Duration (Mins)</label>
                <input
                  type="number"
                  min={1}
                  max={300}
                  required
                  value={quizDuration}
                  onChange={(e) => setQuizDuration(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Opens At</label>
                <input
                  type="datetime-local"
                  required
                  value={quizOpensAt}
                  onChange={(e) => setQuizOpensAt(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Closes At</label>
                <input
                  type="datetime-local"
                  required
                  value={quizClosesAt}
                  onChange={(e) => setQuizClosesAt(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num"
                />
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto space-y-3 pr-1">
              {questions.map((qItem, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">Question {idx + 1}</span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1">
                        <span>Marks:</span>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={qItem.marks}
                          onChange={(e) =>
                            updateQuestion(idx, { marks: Number(e.target.value) || 1 })
                          }
                          className="w-14 h-7 px-2 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono-num"
                        />
                      </label>
                      <select
                        value={qItem.correctIndex}
                        onChange={(e) =>
                          updateQuestion(idx, { correctIndex: Number(e.target.value) })
                        }
                        className="h-7 px-2 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-semibold"
                      >
                        <option value={0}>Correct: A</option>
                        <option value={1}>Correct: B</option>
                        <option value={2}>Correct: C</option>
                        <option value={3}>Correct: D</option>
                      </select>
                      {questions.length > 10 && (
                        <button
                          type="button"
                          onClick={() =>
                            setQuestions((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-red-600 font-semibold hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    required
                    value={qItem.text}
                    onChange={(e) => updateQuestion(idx, { text: e.target.value })}
                    placeholder={`Enter Question ${idx + 1} prompt...`}
                    className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {qItem.options.map((opt, optIdx) => (
                      <input
                        key={optIdx}
                        type="text"
                        required
                        value={opt}
                        onChange={(e) => updateOption(idx, optIdx, e.target.value)}
                        placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                        className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={creatingQuiz}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold cursor-pointer"
            >
              {creatingQuiz ? 'Creating Exam...' : `Create Online Exam (${questions.length} MCQs)`}
            </button>
          </form>
        </div>
      )}

      {/* Add / Edit Date Sheet Modal */}
      {entryModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="portal-card max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">
                {entryModal === 'add'
                  ? 'Add Date Sheet Entry'
                  : `Edit ${entryForm.courseCode} Schedule`}
              </h3>
              <button
                type="button"
                onClick={() => setEntryModal(null)}
                className="p-1 text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {clashErrors.length > 0 && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 text-xs space-y-1">
                <strong className="font-bold block">Clash Detected (409 Rejected):</strong>
                {clashErrors.map((c, i) => (
                  <p key={i}>• {c.message || c.reason}</p>
                ))}
              </div>
            )}

            <form onSubmit={saveDateSheetEntry} className="space-y-3.5 text-xs">
              {entryModal === 'add' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Course</label>
                    <select
                      value={entryForm.courseId}
                      onChange={(e) =>
                        setEntryForm({ ...entryForm, courseId: Number(e.target.value) })
                      }
                      className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.title} (Sem {c.semester})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Exam Type</label>
                    <select
                      value={entryForm.type}
                      onChange={(e) => setEntryForm({ ...entryForm, type: e.target.value })}
                      className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                    >
                      <option value="final">Final</option>
                      <option value="midterm">Midterm</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Exam Date</label>
                  <input
                    type="date"
                    required
                    value={entryForm.date}
                    onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Start Time (PKT)</label>
                  <input
                    type="time"
                    required
                    value={entryForm.startTime}
                    onChange={(e) => setEntryForm({ ...entryForm, startTime: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Room / Hall</label>
                  <input
                    type="text"
                    required
                    value={entryForm.room}
                    onChange={(e) => setEntryForm({ ...entryForm, room: e.target.value })}
                    placeholder="e.g. LH-4"
                    className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Duration (Mins)</label>
                  <input
                    type="number"
                    min={15}
                    max={600}
                    value={entryForm.durationMinutes}
                    onChange={(e) =>
                      setEntryForm({ ...entryForm, durationMinutes: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEntryModal(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEntry}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold cursor-pointer"
                >
                  {savingEntry ? 'Validating...' : 'Save Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
