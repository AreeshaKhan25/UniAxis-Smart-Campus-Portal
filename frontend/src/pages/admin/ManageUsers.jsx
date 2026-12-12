import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  GraduationCap,
  Briefcase,
  Plus,
  Pencil,
  Trash2,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  BookOpen,
  Check,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';

const EMPTY_STUDENT = {
  id: null,
  name: '',
  rollNumber: '',
  email: '',
  password: '',
  semester: 2,
  program: 'BCS',
  department: 'Computer Science',
  feeStatus: 'generated',
  feeAmount: 58000,
  feeDefaulter: false,
};

const EMPTY_TEACHER = {
  id: null,
  name: '',
  rollNumber: '',
  email: '',
  password: '',
  department: 'Computer Science',
  courseIds: [],
};

export default function ManageUsers() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'teachers' ? 'teachers' : 'students';
  const [tab, setTab] = useState(initialTab);

  // Students state
  const [stuSearch, setStuSearch] = useState('');
  const [stuPage, setStuPage] = useState(1);
  const [studentsData, setStudentsData] = useState(null);
  const [loadingStudents, setLoadingStudents] = useState(true);

  // Teachers state
  const [tchSearch, setTchSearch] = useState('');
  const [tchPage, setTchPage] = useState(1);
  const [teachersData, setTeachersData] = useState(null);
  const [loadingTeachers, setLoadingTeachers] = useState(true);

  // All available courses for assigning to teachers
  const [allCourses, setAllCourses] = useState([]);

  // Modals
  const [studentModal, setStudentModal] = useState(null); // 'add' | 'edit' | null
  const [studentForm, setStudentForm] = useState(EMPTY_STUDENT);
  const [savingStudent, setSavingStudent] = useState(false);

  const [teacherModal, setTeacherModal] = useState(null); // 'add' | 'edit' | null
  const [teacherForm, setTeacherForm] = useState(EMPTY_TEACHER);
  const [savingTeacher, setSavingTeacher] = useState(false);

  // Assign / Remove Courses Modal for a Teacher
  const [assignTeacher, setAssignTeacher] = useState(null); // teacher object
  const [courseFilter, setCourseFilter] = useState('');
  const [busyCourseKey, setBusyCourseKey] = useState(null); // `${teacherId}:${courseId}`

  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'student'|'teacher', id, name, rollNumber }
  const [deleting, setDeleting] = useState(false);

  const loadAllCourses = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/course-options');
      setAllCourses(res.courses || []);
    } catch {
      // non-fatal
    }
  }, []);

  const loadStudents = useCallback(
    async (pageVal = stuPage, qVal = stuSearch) => {
      setLoadingStudents(true);
      try {
        const res = await api.get(
          `/api/admin/students?search=${encodeURIComponent(qVal)}&page=${pageVal}&limit=12`
        );
        setStudentsData(res);
      } catch (err) {
        toast.error(err.message || 'Failed to load students', {
          onRetry: () => loadStudents(pageVal, qVal),
        });
      } finally {
        setLoadingStudents(false);
      }
    },
    [stuPage, stuSearch, toast]
  );

  const loadTeachers = useCallback(
    async (pageVal = tchPage, qVal = tchSearch) => {
      setLoadingTeachers(true);
      try {
        const res = await api.get(
          `/api/admin/teachers?search=${encodeURIComponent(qVal)}&page=${pageVal}&limit=12`
        );
        setTeachersData(res);
      } catch (err) {
        toast.error(err.message || 'Failed to load teachers', {
          onRetry: () => loadTeachers(pageVal, qVal),
        });
      } finally {
        setLoadingTeachers(false);
      }
    },
    [tchPage, tchSearch, toast]
  );

  useEffect(() => {
    loadAllCourses();
  }, [loadAllCourses]);

  useEffect(() => {
    loadStudents(stuPage, stuSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stuPage]);

  useEffect(() => {
    loadTeachers(tchPage, tchSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tchPage]);

  useEffect(() => {
    const qTab = searchParams.get('tab');
    if (qTab === 'teachers' || qTab === 'students') setTab(qTab);
    if (searchParams.get('add') === '1') {
      if (qTab === 'teachers') {
        setTeacherForm(EMPTY_TEACHER);
        setTeacherModal('add');
      } else {
        setStudentForm(EMPTY_STUDENT);
        setStudentModal('add');
      }
      const next = new URLSearchParams(searchParams);
      next.delete('add');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  /* ---------------- Student Actions ---------------- */
  const openAddStudent = () => {
    setStudentForm(EMPTY_STUDENT);
    setStudentModal('add');
  };

  const openEditStudent = (s) => {
    setStudentForm({
      id: s.id,
      name: s.name || '',
      rollNumber: s.rollNumber || '',
      email: s.email || '',
      password: '',
      semester: s.semester || 2,
      program: s.program || 'BCS',
      department: s.department || 'Computer Science',
      feeStatus: s.feeStatus || 'generated',
      feeAmount: s.feeAmount || 58000,
      feeDefaulter: !!s.feeDefaulter,
    });
    setStudentModal('edit');
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    setSavingStudent(true);
    try {
      if (studentModal === 'add') {
        const res = await api.post('/api/admin/students', studentForm);
        toast.success(res.message || 'Student added');
      } else {
        const payload = { ...studentForm };
        if (!payload.password) delete payload.password;
        const res = await api.patch(`/api/admin/students/${studentForm.id}`, payload);
        toast.success(res.message || 'Student updated');
      }
      setStudentModal(null);
      await loadStudents(stuPage, stuSearch);
    } catch (err) {
      toast.error(err.message || 'Could not save student');
    } finally {
      setSavingStudent(false);
    }
  };

  /* ---------------- Teacher Actions ---------------- */
  const openAddTeacher = () => {
    setTeacherForm(EMPTY_TEACHER);
    setTeacherModal('add');
  };

  const openEditTeacher = (t) => {
    setTeacherForm({
      id: t.id,
      name: t.name || '',
      rollNumber: t.rollNumber || '',
      email: t.email || '',
      password: '',
      department: t.department || 'Computer Science',
      courseIds: (t.assignedCourses || []).map((c) => c.id),
    });
    setTeacherModal('edit');
  };

  const handleSaveTeacher = async (e) => {
    e.preventDefault();
    setSavingTeacher(true);
    try {
      if (teacherModal === 'add') {
        const res = await api.post('/api/admin/teachers', teacherForm);
        toast.success(res.message || 'Teacher added');
      } else {
        const payload = { ...teacherForm };
        delete payload.courseIds;
        if (!payload.password) delete payload.password;
        const res = await api.patch(`/api/admin/teachers/${teacherForm.id}`, payload);
        toast.success(res.message || 'Teacher updated');
      }
      setTeacherModal(null);
      await loadTeachers(tchPage, tchSearch);
    } catch (err) {
      toast.error(err.message || 'Could not save teacher');
    } finally {
      setSavingTeacher(false);
    }
  };

  /* ---------------- Assign / Unassign Course to Teacher ---------------- */
  const updateTeacherAssignedCoursesInState = (teacherId, updatedAssigned) => {
    setTeachersData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: (prev.items || []).map((t) =>
          t.id === teacherId ? { ...t, assignedCourses: updatedAssigned } : t
        ),
      };
    });
    setAssignTeacher((prev) =>
      prev && prev.id === teacherId ? { ...prev, assignedCourses: updatedAssigned } : prev
    );
  };

  const handleAssignCourse = async (teacherId, courseId) => {
    const key = `${teacherId}:${courseId}`;
    setBusyCourseKey(key);
    try {
      const res = await api.post(`/api/admin/teachers/${teacherId}/courses`, { courseId });
      updateTeacherAssignedCoursesInState(teacherId, res.assignedCourses || []);
      toast.success(res.message || 'Course assigned');
    } catch (err) {
      toast.error(err.message || 'Failed to assign course');
    } finally {
      setBusyCourseKey(null);
    }
  };

  const handleUnassignCourse = async (teacherId, courseId) => {
    const key = `${teacherId}:${courseId}`;
    setBusyCourseKey(key);
    try {
      const res = await api.delete(`/api/admin/teachers/${teacherId}/courses/${courseId}`);
      updateTeacherAssignedCoursesInState(teacherId, res.assignedCourses || []);
      toast.success(res.message || 'Course removed from teacher');
    } catch (err) {
      toast.error(err.message || 'Failed to remove course');
    } finally {
      setBusyCourseKey(null);
    }
  };

  /* ---------------- Delete Confirmation ---------------- */
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === 'student') {
        const res = await api.delete(`/api/admin/students/${deleteTarget.id}`);
        toast.success(res.message || 'Student removed');
        await loadStudents(stuPage, stuSearch);
      } else {
        const res = await api.delete(`/api/admin/teachers/${deleteTarget.id}`);
        toast.success(res.message || 'Teacher removed');
        await loadTeachers(tchPage, tchSearch);
      }
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const filteredModalCourses = useMemo(() => {
    const q = courseFilter.trim().toLowerCase();
    if (!q) return allCourses;
    return allCourses.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        `sem ${c.semester}`.includes(q)
    );
  }, [allCourses, courseFilter]);

  const stuRows = studentsData?.items || [];
  const stuTotalPages = Math.max(
    1,
    Math.ceil((studentsData?.total || 0) / (studentsData?.limit || 12))
  );

  const tchRows = teachersData?.items || [];
  const tchTotalPages = Math.max(
    1,
    Math.ceil((teachersData?.total || 0) / (teachersData?.limit || 12))
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Users className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            <span>Manage Students &amp; Teachers</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Add or edit students, manage faculty accounts, and assign or remove courses taught by each teacher.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'students' ? (
            <button
              type="button"
              onClick={openAddStudent}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Student</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openAddTeacher}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Teacher</span>
            </button>
          )}
        </div>
      </div>

      {/* Role Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => switchTab('students')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            tab === 'students'
              ? 'bg-[var(--bg-surface)] text-indigo-700 dark:text-indigo-300 shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>Students ({studentsData?.total ?? '...'})</span>
        </button>
        <button
          type="button"
          onClick={() => switchTab('teachers')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            tab === 'teachers'
              ? 'bg-[var(--bg-surface)] text-indigo-700 dark:text-indigo-300 shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Teachers / Faculty ({teachersData?.total ?? '...'})</span>
        </button>
      </div>

      {/* STUDENTS TAB */}
      {tab === 'students' && (
        <div className="portal-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStuPage(1);
                loadStudents(1, stuSearch);
              }}
              className="flex gap-2 w-full sm:max-w-md"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={stuSearch}
                  onChange={(e) => setStuSearch(e.target.value)}
                  placeholder="Search roll number, name, or email..."
                  className="w-full h-10 pl-10 pr-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Search
              </button>
            </form>

            <span className="text-xs text-[var(--text-secondary)] font-medium">
              Showing {stuRows.length} of {studentsData?.total ?? 0} students
            </span>
          </div>

          {loadingStudents ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-[var(--bg-subtle)] animate-pulse" />
              ))}
            </div>
          ) : stuRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
              No students found matching your search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="py-3 px-4">Roll No.</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Prog / Sem</th>
                    <th className="py-3 px-4">Fee Status</th>
                    <th className="py-3 px-4">Credits</th>
                    <th className="py-3 px-4">CGPA</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                  {stuRows.map((s) => (
                    <tr key={s.id} className="hover:bg-[var(--bg-subtle)]/30">
                      <td className="py-3 px-4 font-mono-num font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {s.rollNumber}
                      </td>
                      <td className="py-3 px-4 min-w-[160px]">
                        <div className="font-bold text-[var(--text-primary)]">
                          {s.name}
                          {s.feeDefaulter && (
                            <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-400">
                              Defaulter
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">{s.email}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold">{s.program || 'BCS'}</span> · Sem{' '}
                        {s.semester}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full uppercase ${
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
                      <td className="py-3 px-4 font-mono-num font-semibold whitespace-nowrap">
                        {Number(s.cgpa ?? 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditStudent(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-indigo-400 text-[11px] font-bold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                type: 'student',
                                id: s.id,
                                name: s.name,
                                rollNumber: s.rollNumber,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-700 dark:text-red-300 text-[11px] font-bold cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              Page {studentsData?.page || 1} of {stuTotalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={stuPage <= 1}
                onClick={() => setStuPage((p) => p - 1)}
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
                aria-label="Previous students page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={stuPage >= stuTotalPages}
                onClick={() => setStuPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
                aria-label="Next students page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TEACHERS TAB */}
      {tab === 'teachers' && (
        <div className="portal-card overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setTchPage(1);
                loadTeachers(1, tchSearch);
              }}
              className="flex gap-2 w-full sm:max-w-md"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tchSearch}
                  onChange={(e) => setTchSearch(e.target.value)}
                  placeholder="Search staff ID, faculty name, or department..."
                  className="w-full h-10 pl-10 pr-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Search
              </button>
            </form>

            <span className="text-xs text-[var(--text-secondary)] font-medium">
              Showing {tchRows.length} of {teachersData?.total ?? 0} faculty members
            </span>
          </div>

          {loadingTeachers ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-[var(--bg-subtle)] animate-pulse" />
              ))}
            </div>
          ) : tchRows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--text-secondary)]">
              No teachers found. Click &ldquo;Add New Teacher&rdquo; to create a faculty account.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-subtle)]/60 border-b border-[var(--border-subtle)] text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    <th className="py-3 px-4">Staff ID</th>
                    <th className="py-3 px-4">Faculty Member</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Assigned Courses</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                  {tchRows.map((t) => {
                    const assigned = t.assignedCourses || [];
                    return (
                      <tr key={t.id} className="hover:bg-[var(--bg-subtle)]/30 align-top">
                        <td className="py-3.5 px-4 font-mono-num font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                          {t.rollNumber}
                        </td>
                        <td className="py-3.5 px-4 min-w-[160px]">
                          <div className="font-bold text-[var(--text-primary)]">{t.name}</div>
                          <div className="text-[11px] text-[var(--text-secondary)]">{t.email}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {t.department || 'Computer Science'}
                        </td>
                        <td className="py-3.5 px-4 min-w-[240px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {assigned.length === 0 ? (
                              <span className="text-[11px] text-[var(--text-muted)] italic">
                                No courses assigned
                              </span>
                            ) : (
                              assigned.map((c) => {
                                const busy = busyCourseKey === `${t.id}:${c.id}`;
                                return (
                                  <span
                                    key={c.id}
                                    title={`${c.code} — ${c.title} (Sem ${c.semester})`}
                                    className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-indigo-500/12 border border-indigo-500/30 text-indigo-800 dark:text-indigo-200 text-[11px] font-bold"
                                  >
                                    <span className="font-mono">{c.code}</span>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleUnassignCourse(t.id, c.id)}
                                      title={`Remove ${c.code} from ${t.name}`}
                                      className="w-4 h-4 rounded-full hover:bg-red-500/20 hover:text-red-600 dark:hover:text-red-300 inline-flex items-center justify-center cursor-pointer disabled:opacity-40"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </span>
                                );
                              })
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setCourseFilter('');
                                setAssignTeacher(t);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-dashed border-[#A5937B] hover:border-indigo-500 text-[11px] font-bold text-[var(--text-primary)] hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Assign / Manage</span>
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setCourseFilter('');
                                setAssignTeacher(t);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold cursor-pointer"
                            >
                              <BookOpen className="w-3 h-3" />
                              <span>Courses ({assigned.length})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditTeacher(t)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-indigo-400 text-[11px] font-bold cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'teacher',
                                  id: t.id,
                                  name: t.name,
                                  rollNumber: t.rollNumber,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-700 dark:text-red-300 text-[11px] font-bold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
            <span>
              Page {teachersData?.page || 1} of {tchTotalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={tchPage <= 1}
                onClick={() => setTchPage((p) => p - 1)}
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
                aria-label="Previous teachers page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={tchPage >= tchTotalPages}
                onClick={() => setTchPage((p) => p + 1)}
                className="p-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40 cursor-pointer"
                aria-label="Next teachers page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ASSIGN / REMOVE COURSES MODAL FOR TEACHER */}
      {assignTeacher && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">
                  Course Assignments — {assignTeacher.name}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Staff ID: <span className="font-mono font-bold">{assignTeacher.rollNumber}</span> ·
                  Assign courses to teach or remove active courses.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTeacher(null)}
                className="p-1.5 rounded-xl hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Currently Teaching Section */}
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                  Currently Teaching ({(assignTeacher.assignedCourses || []).length})
                </div>
                {(assignTeacher.assignedCourses || []).length === 0 ? (
                  <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                    No courses currently assigned. Click &ldquo;Assign&rdquo; on any course below.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {(assignTeacher.assignedCourses || []).map((c) => {
                      const busy = busyCourseKey === `${assignTeacher.id}:${c.id}`;
                      return (
                        <span
                          key={c.id}
                          className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-xl bg-indigo-500/12 border border-indigo-500/30 text-xs font-bold text-indigo-800 dark:text-indigo-200"
                        >
                          <span className="font-mono">{c.code}</span>
                          <span className="font-normal text-[var(--text-secondary)] hidden sm:inline">
                            · {c.title}
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUnassignCourse(assignTeacher.id, c.id)}
                            className="ml-1 px-1.5 py-0.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-700 dark:text-red-300 text-[10px] font-bold cursor-pointer disabled:opacity-40"
                          >
                            {busy ? '...' : 'Remove'}
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Search All Courses */}
              <div>
                <div className="relative mb-2.5">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={courseFilter}
                    onChange={(e) => setCourseFilter(e.target.value)}
                    placeholder="Filter courses by code, title, or semester (e.g. CSC361, Sem 6)..."
                    className="w-full h-10 pl-10 pr-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] max-h-72 overflow-y-auto">
                  {filteredModalCourses.map((c) => {
                    const isAssigned = (assignTeacher.assignedCourses || []).some(
                      (ac) => ac.id === c.id
                    );
                    const busy = busyCourseKey === `${assignTeacher.id}:${c.id}`;
                    return (
                      <div
                        key={c.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--bg-canvas)]/60"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              {c.code}
                            </span>
                            <span className="text-xs font-semibold truncate">{c.title}</span>
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            Semester {c.semester}
                            {c.creditHours != null ? ` · ${c.creditHours} Cr` : ''}
                            {c.enrolledCount != null
                              ? ` · ${c.enrolledCount}/${c.totalSeats} enrolled`
                              : ''}
                          </div>
                        </div>

                        {isAssigned ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUnassignCourse(assignTeacher.id, c.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-500/12 hover:bg-red-500/22 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-bold shrink-0 cursor-pointer disabled:opacity-40"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>{busy ? 'Removing...' : 'Remove'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAssignCourse(assignTeacher.id, c.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-40"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{busy ? 'Assigning...' : 'Assign'}</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] flex justify-end">
              <button
                type="button"
                onClick={() => setAssignTeacher(null)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT STUDENT MODAL */}
      {studentModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h2 className="text-base font-bold">
                {studentModal === 'add' ? 'Add New Student' : 'Edit Student Account'}
              </h2>
              <button
                type="button"
                onClick={() => setStudentModal(null)}
                className="p-1.5 rounded-xl hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentForm.name}
                    onChange={(e) => setStudentForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Ali Hassan"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                    Roll Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={studentForm.rollNumber}
                    onChange={(e) =>
                      setStudentForm((f) => ({ ...f, rollNumber: e.target.value.toUpperCase() }))
                    }
                    placeholder="e.g. FA26-BCS-210"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                    University Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={studentForm.email}
                    onChange={(e) => setStudentForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="fa26-bcs-210@student.cite.test"
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                    {studentModal === 'add' ? 'Password *' : 'New Password (optional)'}
                  </label>
                  <input
                    type="text"
                    required={studentModal === 'add'}
                    minLength={6}
                    value={studentForm.password}
                    onChange={(e) => setStudentForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder={
                      studentModal === 'add' ? 'Min 6 chars (e.g. Student@123)' : 'Leave blank to keep'
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                    Semester
                  </label>
                  <select
                    value={studentForm.semester}
                    onChange={(e) =>
                      setStudentForm((f) => ({ ...f, semester: Number(e.target.value) }))
                    }
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                      <option key={sem} value={sem}>
                        Semester {sem}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                    Program
                  </label>
                  <select
                    value={studentForm.program}
                    onChange={(e) => setStudentForm((f) => ({ ...f, program: e.target.value }))}
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                  >
                    <option value="BCS">BCS (Computer Science)</option>
                    <option value="BSE">BSE (Software Engineering)</option>
                    <option value="BAI">BAI (Artificial Intelligence)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                    Challan Status
                  </label>
                  <select
                    value={studentForm.feeStatus}
                    onChange={(e) => setStudentForm((f) => ({ ...f, feeStatus: e.target.value }))}
                    className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                  >
                    <option value="generated">Unpaid (Generated)</option>
                    <option value="paid">Paid (Generates 8-char code)</option>
                    {studentModal === 'edit' && <option value="rejected">Rejected</option>}
                  </select>
                </div>

                {studentModal === 'add' ? (
                  <div>
                    <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                      Tuition Challan (PKR)
                    </label>
                    <input
                      type="number"
                      min={1000}
                      value={studentForm.feeAmount}
                      onChange={(e) =>
                        setStudentForm((f) => ({ ...f, feeAmount: Number(e.target.value) }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm font-mono"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                      Department
                    </label>
                    <input
                      type="text"
                      value={studentForm.department}
                      onChange={(e) =>
                        setStudentForm((f) => ({ ...f, department: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                    />
                  </div>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={studentForm.feeDefaulter}
                  onChange={(e) =>
                    setStudentForm((f) => ({ ...f, feeDefaulter: e.target.checked }))
                  }
                  className="w-4 h-4 rounded accent-indigo-600"
                />
                <span>Mark as prior-term Fee Defaulter (blocks registration)</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStudentModal(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {savingStudent
                    ? 'Saving...'
                    : studentModal === 'add'
                    ? 'Create Student'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT TEACHER MODAL */}
      {teacherModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <h2 className="text-base font-bold">
                {teacherModal === 'add' ? 'Add New Faculty / Teacher' : 'Edit Teacher Account'}
              </h2>
              <button
                type="button"
                onClick={() => setTeacherModal(null)}
                className="p-1.5 rounded-xl hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacher} className="p-5 space-y-3.5 max-h-[82vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                  Faculty Name *
                </label>
                <input
                  type="text"
                  required
                  value={teacherForm.name}
                  onChange={(e) => setTeacherForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Dr. Kamran Majeed"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                  Staff / Faculty ID *
                </label>
                <input
                  type="text"
                  required
                  value={teacherForm.rollNumber}
                  onChange={(e) =>
                    setTeacherForm((f) => ({ ...f, rollNumber: e.target.value.toUpperCase() }))
                  }
                  placeholder="e.g. TCH-002"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                  University Email *
                </label>
                <input
                  type="email"
                  required
                  value={teacherForm.email}
                  onChange={(e) => setTeacherForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="kamran.majeed@faculty.cite.test"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                  Department
                </label>
                <input
                  type="text"
                  value={teacherForm.department}
                  onChange={(e) => setTeacherForm((f) => ({ ...f, department: e.target.value }))}
                  placeholder="Computer Science"
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1">
                  {teacherModal === 'add' ? 'Password *' : 'New Password (optional)'}
                </label>
                <input
                  type="text"
                  required={teacherModal === 'add'}
                  minLength={6}
                  value={teacherForm.password}
                  onChange={(e) => setTeacherForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder={
                    teacherModal === 'add' ? 'Min 6 chars (e.g. Teacher@123)' : 'Leave blank to keep'
                  }
                  className="w-full h-10 px-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-xs sm:text-sm"
                />
              </div>

              {teacherModal === 'add' && allCourses.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1.5">
                    Assign Initial Courses (optional)
                  </label>
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 space-y-1">
                    {allCourses.map((c) => {
                      const checked = teacherForm.courseIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            setTeacherForm((f) => ({
                              ...f,
                              courseIds: checked
                                ? f.courseIds.filter((x) => x !== c.id)
                                : [...f.courseIds, c.id],
                            }))
                          }
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer ${
                            checked
                              ? 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 font-bold'
                              : 'hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                          }`}
                        >
                          <span className="truncate">
                            <span className="font-mono font-bold">{c.code}</span> — {c.title} (Sem{' '}
                            {c.semester})
                          </span>
                          {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTeacherModal(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTeacher}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {savingTeacher
                    ? 'Saving...'
                    : teacherModal === 'add'
                    ? 'Create Teacher'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4">
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              Remove {deleteTarget.type === 'student' ? 'Student' : 'Faculty Member'}?
            </h3>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Are you sure you want to remove{' '}
              <strong className="text-[var(--text-primary)]">{deleteTarget.name}</strong> (
              <span className="font-mono">{deleteTarget.rollNumber}</span>)?
              {deleteTarget.type === 'student'
                ? ' Any active course seats held by this student will be released.'
                : ''}
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'Removing...' : 'Yes, Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
