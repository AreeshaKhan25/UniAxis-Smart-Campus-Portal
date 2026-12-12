import { useEffect, useState } from 'react';
import { Plus, Search, Pencil, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

export default function ManageCourses() {
  const { toast } = useToast();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [semester, setSemester] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit'
  const [form, setForm] = useState({
    id: null,
    code: '',
    title: '',
    creditHours: 3,
    semester: 6,
    department: 'Computing',
    totalSeats: 35,
    enrolledCount: 0,
  });
  const [saving, setSaving] = useState(false);

  const loadCourses = async () => {
    setLoading(true);
    try {
      const res = await api.get(
        `/api/admin/courses?search=${encodeURIComponent(search)}&semester=${semester}&page=${page}&limit=10`
      );
      setData(res);
    } catch (err) {
      toast.error(err.message || 'Failed to load courses', { onRetry: loadCourses });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, semester]);

  const openAdd = () => {
    setForm({
      id: null,
      code: '',
      title: '',
      creditHours: 3,
      semester: 6,
      department: 'Computing',
      totalSeats: 35,
      enrolledCount: 0,
    });
    setModalMode('add');
  };

  const openEdit = (c) => {
    setForm({
      id: c.id,
      code: c.code,
      title: c.title,
      creditHours: c.creditHours,
      semester: c.semester,
      department: c.department || 'Computing',
      totalSeats: c.totalSeats,
      enrolledCount: c.enrolledCount,
    });
    setModalMode('edit');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode === 'add') {
        await api.post('/api/admin/courses', {
          code: form.code,
          title: form.title,
          creditHours: Number(form.creditHours),
          semester: Number(form.semester),
          department: form.department,
          totalSeats: Number(form.totalSeats),
        });
        toast.success(`Added course ${form.code.toUpperCase()}`);
      } else {
        await api.patch(`/api/admin/courses/${form.id}`, {
          title: form.title,
          creditHours: Number(form.creditHours),
          department: form.department,
          totalSeats: Number(form.totalSeats),
        });
        toast.success(`Updated ${form.code}`);
      }
      setModalMode(null);
      loadCourses();
    } catch (err) {
      toast.error(err.message || 'Could not save course');
    } finally {
      setSaving(false);
    }
  };

  const courseRows = data?.items || data?.courses || [];
  const totalPages =
    data?.totalPages || Math.max(1, Math.ceil((data?.total || 0) / (data?.limit || 10)));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Manage Courses</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Configure semester course offerings, credit hours, and total seat limits.
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Add Course</span>
        </button>
      </div>

      {/* Filters */}
      <div className="portal-card p-4 flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadCourses();
          }}
          className="relative flex-1 flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by course code or title..."
              className="w-full h-10 pl-10 pr-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 h-10 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Filter
          </button>
        </form>

        <select
          value={semester}
          onChange={(e) => {
            setSemester(e.target.value);
            setPage(1);
          }}
          className="h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs font-semibold"
        >
          <option value="">All Semesters</option>
          <option value="2">Semester 2</option>
          <option value="4">Semester 4</option>
          <option value="6">Semester 6</option>
          <option value="8">Semester 8</option>
        </select>
      </div>

      {/* Table */}
      <div className="portal-card overflow-hidden">
        {loading || !data ? (
          <div className="h-64 animate-pulse bg-[var(--bg-subtle)]" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-subtle)]/50 border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="py-3.5 px-4">Course Code</th>
                    <th className="py-3.5 px-4">Title</th>
                    <th className="py-3.5 px-4">Semester</th>
                    <th className="py-3.5 px-4">Department</th>
                    <th className="py-3.5 px-4">Credits</th>
                    <th className="py-3.5 px-4">Seat Capacity</th>
                    <th className="py-3.5 px-4 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {courseRows.map((c) => {
                    const isFull = c.enrolledCount >= c.totalSeats;
                    const wl = c.waitlisted ?? c.waitlistCount ?? 0;
                    return (
                      <tr key={c.id} className="hover:bg-[var(--bg-subtle)]/30">
                        <td className="py-3.5 px-4 font-mono-num font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                          {c.code}
                        </td>
                        <td className="py-3.5 px-4 font-semibold min-w-[160px]">{c.title}</td>
                        <td className="py-3.5 px-4 font-mono-num text-xs whitespace-nowrap">Sem {c.semester}</td>
                        <td className="py-3.5 px-4 text-xs text-[var(--text-secondary)] whitespace-nowrap">
                          {c.department || 'Computing'}
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs whitespace-nowrap">{c.creditHours} Cr</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-block font-mono-num text-xs font-bold px-2.5 py-0.5 rounded-full ${
                              isFull
                                ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                            }`}
                          >
                            {c.enrolledCount} / {c.totalSeats} Enrolled
                          </span>
                          {wl > 0 && (
                            <span className="ml-2 text-[11px] font-mono-num text-amber-600">
                              (+{wl} WL)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] hover:border-indigo-400 text-xs font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>
                Page {data.page} of {totalPages} ({data.total} courses)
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
          </>
        )}
      </div>

      {/* Add / Edit Course Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="portal-card max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">
                {modalMode === 'add' ? 'Add Course' : `Edit ${form.code}`}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="p-1 text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Course Code</label>
                  <input
                    type="text"
                    required
                    disabled={modalMode === 'edit'}
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    placeholder="e.g. CSC499"
                    className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num uppercase disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Semester</label>
                  <select
                    disabled={modalMode === 'edit'}
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] disabled:opacity-60"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Course Title</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Enter course title"
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Credit Hours</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    required
                    value={form.creditHours}
                    onChange={(e) => setForm({ ...form, creditHours: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    Total Seats {modalMode === 'edit' && `(Min ${form.enrolledCount})`}
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.totalSeats}
                    onChange={(e) => setForm({ ...form, totalSeats: Number(e.target.value) })}
                    className="w-full h-10 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] font-mono-num"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
