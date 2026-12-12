import { useEffect, useState } from 'react';
import { Award, ChevronDown, ChevronUp, Printer } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function MyResults() {
  const { toast } = useToast();
  const [resultsBySem, setResultsBySem] = useState({});
  const [gradingScale, setGradingScale] = useState([]);
  const [cgpaData, setCgpaData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openSems, setOpenSems] = useState({});

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rRes, cRes] = await Promise.all([
        api.get('/api/results/my'),
        api.get('/api/results/cgpa'),
      ]);

      // Normalize semesters whether backend sends Array [{semester, results}] or Object map
      const bySem = {};
      if (Array.isArray(rRes.semesters)) {
        for (const s of rRes.semesters) {
          bySem[s.semester] = s.results || [];
        }
      } else if (rRes.semesters && typeof rRes.semesters === 'object') {
        Object.assign(bySem, rRes.semesters);
      }

      setResultsBySem(bySem);
      setGradingScale(rRes.gradingScale || []);
      setCgpaData(cRes);

      const keys = Object.keys(bySem).sort((a, b) => Number(b) - Number(a));
      if (keys.length > 0) {
        const initialOpen = { [keys[0]]: true };
        if (keys[1]) initialOpen[keys[1]] = true;
        setOpenSems(initialOpen);
      }
    } catch (err) {
      toast.error(err.message || 'Unable to load transcript', { onRetry: loadAll });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading || !cgpaData) {
    return <div className="h-80 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />;
  }

  const semSummaries = [...(cgpaData.semesters || [])].sort(
    (a, b) => b.semester - a.semester
  );
  const latestSem = semSummaries[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">My Results</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Published course grades, per-semester GPA, running CGPA, and official grading scale.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-semibold hover:border-indigo-400 cursor-pointer self-start"
        >
          <Printer className="w-4 h-4" />
          <span>Print Transcript</span>
        </button>
      </div>

      {/* Top CGPA KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="portal-card portal-card-hover p-5">
          <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-semibold block">
            Cumulative CGPA
          </span>
          <strong className="text-3xl font-bold font-mono-num text-indigo-600 dark:text-indigo-400 mt-1 block">
            {Number(cgpaData.cgpa || 0).toFixed(2)}
          </strong>
          <span className="text-xs text-[var(--text-muted)]">
            Weighted across all published results
          </span>
        </div>

        <div className="portal-card p-5">
          <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-semibold block">
            Latest Semester GPA
          </span>
          <strong className="text-3xl font-bold font-mono-num mt-1 block">
            {latestSem ? Number(latestSem.gpa).toFixed(2) : '0.00'}
          </strong>
          <span className="text-xs text-[var(--text-muted)]">
            {latestSem ? `Semester ${latestSem.semester} (${latestSem.creditHours} Cr)` : 'No completed semesters'}
          </span>
        </div>

        <div className="portal-card p-5">
          <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-semibold block">
            Completed Credit Hours
          </span>
          <strong className="text-3xl font-bold font-mono-num mt-1 block">
            {cgpaData.totalCreditHours}
          </strong>
          <span className="text-xs text-[var(--text-muted)]">
            Across {semSummaries.length} published semester(s)
          </span>
        </div>
      </div>

      {/* Main Content + Grading Scale Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {semSummaries.length === 0 ? (
            <div className="portal-card p-10 text-center text-sm text-[var(--text-secondary)]">
              No published results found yet.
            </div>
          ) : (
            semSummaries.map((semMeta) => {
              const rows = resultsBySem[semMeta.semester] || [];
              const runningCgpa = semMeta.cgpa ?? semMeta.runningCgpa ?? 0;
              const isOpen = Boolean(openSems[semMeta.semester]);
              return (
                <div key={semMeta.semester} className="portal-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSems((prev) => ({
                        ...prev,
                        [semMeta.semester]: !prev[semMeta.semester],
                      }))
                    }
                    className="w-full px-4 sm:px-5 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/40 transition-colors cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                        <Award className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-sm font-bold">Semester {semMeta.semester}</h2>
                        <span className="text-xs text-[var(--text-secondary)] font-mono-num">
                          {rows.length} Courses · {semMeta.creditHours} Credit Hours
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                      <div className="text-right">
                        <span className="text-[11px] uppercase text-[var(--text-secondary)] block">
                          Sem GPA
                        </span>
                        <strong className="font-mono-num text-sm font-bold text-indigo-600 dark:text-indigo-400">
                          {Number(semMeta.gpa).toFixed(2)}
                        </strong>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] text-xs font-mono-num font-semibold">
                        Running CGPA: {Number(runningCgpa).toFixed(2)}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="overflow-x-auto border-t border-[var(--border-subtle)]">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-[var(--bg-subtle)]/50 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] border-b border-[var(--border-subtle)]">
                            <th className="py-2.5 px-4">Code</th>
                            <th className="py-2.5 px-4">Course Title</th>
                            <th className="py-2.5 px-4">Cr</th>
                            <th className="py-2.5 px-4">Marks</th>
                            <th className="py-2.5 px-4">%</th>
                            <th className="py-2.5 px-4">Grade</th>
                            <th className="py-2.5 px-4 text-right">GP</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] text-xs sm:text-sm">
                          {rows.map((r) => (
                            <tr key={r.id}>
                              <td className="py-3 px-4 font-mono-num font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                                {r.courseCode}
                              </td>
                              <td className="py-3 px-4 font-medium min-w-[150px]">
                                {r.courseTitle}
                                {r.source === 'exam' && (
                                  <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                    Exam
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 font-mono-num whitespace-nowrap">{r.creditHours}</td>
                              <td className="py-3 px-4 font-mono-num whitespace-nowrap">
                                {r.marks} / {r.totalMarks}
                              </td>
                              <td className="py-3 px-4 font-mono-num whitespace-nowrap">{r.percentage}%</td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`inline-block font-mono-num text-xs font-bold px-2 py-0.5 rounded-md ${
                                    r.grade === 'F'
                                      ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                      : r.grade.startsWith('A')
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                                  }`}
                                >
                                  {r.grade}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right font-mono-num font-semibold whitespace-nowrap">
                                {Number(r.gradePoints).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Official Grading Scale Reference Card */}
        <div className="lg:col-span-4 portal-card p-5">
          <h3 className="text-sm font-bold mb-1">Official Grading Scale</h3>
          <p className="text-xs text-[var(--text-secondary)] mb-4">
            GPA = Σ(Grade Points × Credit Hours) / Σ(Credit Hours)
          </p>
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {gradingScale.map((g) => (
              <div key={g.grade} className="py-2 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 text-center py-0.5 rounded font-mono-num font-bold bg-[var(--bg-subtle)]">
                    {g.grade}
                  </span>
                  <span className="text-[var(--text-secondary)] font-mono-num">
                    {g.minMarks === 0 ? '< 50%' : `≥ ${g.minMarks}%`}
                  </span>
                </div>
                <strong className="font-mono-num">{Number(g.gradePoints).toFixed(2)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
