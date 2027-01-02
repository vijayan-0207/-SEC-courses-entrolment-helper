import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileText,
  Printer,
  Trash2,
  Loader2,
  Check,
  BookOpen,
  LogIn,
  CalendarClock,
  Search,
  AlertTriangle,
  NotebookPen,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  Course,
  CourseCategory,
  CourseStat,
  CurriculumDept,
  Enrollment,
  StudentProfile,
} from '../types/course';
import {
  COURSE_MAP,
  CATEGORY_BAR_COLORS,
  CATEGORY_TEXT_COLORS,
  formatCategory,
  getCourseCategoryForDept,
  getRestrictedDeptList,
  isCourseEligibleForDept,
} from '../data/courses';
import {
  saveStudentProfile,
  MAX_DEPARTMENT_LEN,
  MAX_ENROLLMENT_NOTE_LEN,
  MAX_ROLL_NUMBER_LEN,
  MAX_SEMESTER_LEN,
} from '../lib/enrollmentService';
import { exportEnrolledCoursesPdf } from '../lib/exportPdf';
import { getEnrollmentWindowInfo } from '../lib/studentLookup';
import { SBC_FC_MAP, TRACK_TEXT_COLORS } from '../data/sbcFc';

interface MyCoursesViewProps {
  user: User | null;
  curriculumDept: CurriculumDept;
  enrollments: Enrollment[];
  statsMap: Record<string, CourseStat>;
  mutatingCodes: Set<string>;
  studentProfile: StudentProfile | null;
  profileLoading: boolean;
  onProfileUpdated: (profile: StudentProfile) => void;
  onOpenRegisterModal: () => void;
  onSignIn: () => void;
  onBrowseCatalog: () => void;
  onSelectCourse: (course: Course) => void;
  onDropCourse: (courseCode: string) => void;
  onDropRemovedCourses: (courseCodes: string[]) => void;
  onUpdateNote: (courseCode: string, note: string) => Promise<void>;
}

export function MyCoursesView({
  user,
  curriculumDept,
  enrollments,
  statsMap,
  mutatingCodes,
  studentProfile,
  profileLoading,
  onProfileUpdated,
  onOpenRegisterModal,
  onSignIn,
  onBrowseCatalog,
  onSelectCourse,
  onDropCourse,
  onDropRemovedCourses,
  onUpdateNote,
}: MyCoursesViewProps) {
  const [rollNumber, setRollNumber] = useState('');
  const [department, setDepartment] = useState('');
  const [semester, setSemester] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [editingNoteCode, setEditingNoteCode] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNoteCode, setSavingNoteCode] = useState<string | null>(null);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!uid || !studentProfile) {
      setRollNumber('');
      setDepartment('');
      setSemester('');
      return;
    }
    setRollNumber(studentProfile.rollNumber);
    setDepartment(studentProfile.department);
    setSemester(studentProfile.semester);
  }, [uid, studentProfile]);

  const sortedEnrollments = useMemo(
    () =>
      [...enrollments].sort((a, b) => {
        const aRemoved = !COURSE_MAP.has(a.courseCode);
        const bRemoved = !COURSE_MAP.has(b.courseCode);
        if (aRemoved !== bRemoved) return aRemoved ? -1 : 1;
        return a.courseCode.localeCompare(b.courseCode);
      }),
    [enrollments],
  );

  const removedEnrollments = useMemo(
    () => sortedEnrollments.filter((item) => !COURSE_MAP.has(item.courseCode)),
    [sortedEnrollments],
  );

  const activeEnrollments = useMemo(
    () => sortedEnrollments.filter((item) => COURSE_MAP.has(item.courseCode)),
    [sortedEnrollments],
  );

  const totalCredits = useMemo(
    () =>
      activeEnrollments.reduce((sum, item) => {
        const course = COURSE_MAP.get(item.courseCode);
        if (!course || course.creditsKnown === false) return sum;
        return sum + course.credits;
      }, 0),
    [activeEnrollments],
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map<CourseCategory, { count: number; credits: number }>();
    for (const item of activeEnrollments) {
      const course = COURSE_MAP.get(item.courseCode);
      const cat = course
        ? getCourseCategoryForDept(course, curriculumDept)
        : (item.category as CourseCategory);
      const cr = course && course.creditsKnown !== false ? course.credits : 0;
      const existing = map.get(cat) ?? { count: 0, credits: 0 };
      map.set(cat, {
        count: existing.count + 1,
        credits: existing.credits + cr,
      });
    }
    return Array.from(map.entries()).sort((a, b) => b[1].credits - a[1].credits);
  }, [activeEnrollments, curriculumDept]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    setProfileSaving(true);
    setProfileSaved(false);
    setProfileError(null);
    try {
      const updated = await saveStudentProfile(uid, {
        rollNumber,
        studentName: studentProfile?.studentName || user?.displayName || '',
        department,
        semester,
        year: studentProfile?.year || '',
        batch: studentProfile?.batch || '',
        termType: studentProfile?.termType || '',
      });
      onProfileUpdated(updated);
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } catch {
      setProfileError('Could not save your details right now. Please try again.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleExportPdf = () => {
    exportEnrolledCoursesPdf({
      enrollments: sortedEnrollments,
      statsMap,
      studentProfile,
      curriculumDept,
      fallbackDisplayName: user?.displayName ?? undefined,
    });
  };

  const startEditingNote = (courseCode: string, currentNote: string) => {
    setEditingNoteCode(courseCode);
    setNoteDraft(currentNote);
  };

  const cancelEditingNote = () => {
    setEditingNoteCode(null);
    setNoteDraft('');
  };

  const handleSaveNote = async (courseCode: string, previousNote: string) => {
    const trimmedNext = noteDraft.trim().slice(0, MAX_ENROLLMENT_NOTE_LEN);
    const trimmedPrev = previousNote.trim();
    if (trimmedNext === trimmedPrev) {
      cancelEditingNote();
      return;
    }
    setSavingNoteCode(courseCode);
    try {
      await onUpdateNote(courseCode, trimmedNext);
      setEditingNoteCode(null);
      setNoteDraft('');
    } catch {
      // Keep editor open so the user does not lose their typed note
    } finally {
      setSavingNoteCode(null);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Course Code', 'Course Name', 'Category', 'Credits', 'Students Enrolled', 'Note'];
    const escapeCell = (val: string | number) => {
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };
    const rows = sortedEnrollments.map((item) => {
      const course = COURSE_MAP.get(item.courseCode);
      const cat = course ? getCourseCategoryForDept(course, curriculumDept) : item.category;
      const credits = course && course.creditsKnown !== false ? course.credits : '';
      return [
        escapeCell(item.courseCode),
        escapeCell(course?.name ?? item.courseName),
        escapeCell(course ? cat : 'Removed'),
        credits,
        statsMap[item.courseCode]?.enrolledCount ?? 0,
        escapeCell(item.note ?? ''),
      ];
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `my-enrolled-courses${rollNumber ? `-${rollNumber.trim()}` : ''}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const batchInfo = studentProfile?.batch
    ? getEnrollmentWindowInfo(
        studentProfile.batch,
        studentProfile.termType,
        studentProfile.year,
      )
    : null;

  if (!user) {
    return (
      <div className="bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 rounded-xl px-6 py-16 text-center animate-settle">
        <BookOpen className="w-8 h-8 text-zinc-400 dark:text-zinc-500 mx-auto" />
        <h2 className="mt-4 font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
          Sign in to view your shortlisted courses
        </h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
          Your selected courses and total credits sync across devices when you sign in with your Google account.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[42px] px-5 py-2.5 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" />
            Sign in with Google
          </button>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="min-h-[42px] px-5 py-2.5 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Browse Catalog
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-settle">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            My Shortlisted Courses
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
              {sortedEnrollments.length}
            </span>{' '}
            {sortedEnrollments.length === 1 ? 'course' : 'courses'}
            <span aria-hidden="true" className="mx-2 text-zinc-300 dark:text-zinc-600">
              ·
            </span>
            <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
              {totalCredits}
            </span>{' '}
            total credits selected
          </p>
        </div>
        {sortedEnrollments.length > 0 && (
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              className="min-h-[38px] px-3.5 py-2 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[38px] px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#12181C] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-zinc-500" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[38px] px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#12181C] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 text-zinc-500" />
              Print
            </button>
          </div>
        )}
      </div>

      {removedEnrollments.length > 0 && (
        <div
          role="alert"
          className="no-print px-4 py-3.5 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">
                {removedEnrollments.length === 1
                  ? `${removedEnrollments[0].courseCode} — ${removedEnrollments[0].courseName} has been removed`
                  : `${removedEnrollments.map((c) => c.courseCode).join(', ')} has been removed`}
              </p>
              <p className="mt-0.5 text-xs text-red-700/90 dark:text-red-300/80">
                Only the 204 official courses are currently available. Please drop removed{' '}
                {removedEnrollments.length === 1 ? 'course' : 'courses'} from your list.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDropRemovedCourses(removedEnrollments.map((c) => c.courseCode))}
            className="self-start sm:self-auto shrink-0 min-h-[36px] px-3.5 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Drop Removed ({removedEnrollments.length})
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
          {sortedEnrollments.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
                No courses shortlisted yet
              </p>
              <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                Select courses from the catalog to build your registration reference list.
              </p>
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="mt-5 min-h-[40px] px-4 py-2 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Catalog
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="bg-zinc-50 dark:bg-[#171E23] border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  <tr>
                    <th className="py-3 px-4 whitespace-nowrap">Code</th>
                    <th className="py-3 px-4">Course Title</th>
                    <th className="py-3 px-4 whitespace-nowrap">Category</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Credits</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Enrolled</th>
                    <th className="no-print py-3 px-4 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBEEEA] dark:divide-[#202623] text-sm">
                  {sortedEnrollments.map((item) => {
                    const catalogCourse = COURSE_MAP.get(item.courseCode);
                    const isRemoved = !catalogCourse;
                    const track = isRemoved ? undefined : SBC_FC_MAP.get(item.courseCode);
                    const count = statsMap[item.courseCode]?.enrolledCount ?? 0;
                    const busy = mutatingCodes.has(item.courseCode);
                    const cat = catalogCourse
                      ? getCourseCategoryForDept(catalogCourse, curriculumDept)
                      : (item.category as CourseCategory);
                    const displayCredits =
                      catalogCourse && catalogCourse.creditsKnown !== false
                        ? catalogCourse.credits
                        : item.credits;
                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isRemoved
                            ? 'bg-red-50/50 dark:bg-red-950/20'
                            : 'hover:bg-[#F7F9F7] dark:hover:bg-[#19201D]'
                        }`}
                      >
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                          <span>{item.courseCode}</span>
                          {isRemoved ? (
                            <span className="ml-2 font-sans font-bold text-red-700 dark:text-red-400">
                              Removed
                            </span>
                          ) : track ? (
                            <span className={`ml-2 font-sans font-bold ${TRACK_TEXT_COLORS[track]}`}>
                              {track}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-3 px-4">
                          {catalogCourse ? (
                            <div className="space-y-1">
                              <button
                                type="button"
                                onClick={() => onSelectCourse(catalogCourse)}
                                className="text-left font-medium text-zinc-900 dark:text-zinc-100 hover:text-pine-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                              >
                                {item.courseName}
                              </button>
                              {getRestrictedDeptList(studentProfile?.department) &&
                                !isCourseEligibleForDept(catalogCourse, studentProfile?.department) && (
                                  <p className="text-xs text-amber-800 dark:text-amber-400 font-medium">
                                    Not in {studentProfile?.department} curriculum list
                                  </p>
                                )}

                              {editingNoteCode === item.courseCode ? (
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    void handleSaveNote(item.courseCode, item.note ?? '');
                                  }}
                                  className="no-print pt-1 flex flex-wrap items-center gap-1.5"
                                >
                                  <input
                                    type="text"
                                    autoFocus
                                    maxLength={MAX_ENROLLMENT_NOTE_LEN}
                                    value={noteDraft}
                                    onChange={(e) => setNoteDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Escape') {
                                        e.preventDefault();
                                        cancelEditingNote();
                                      }
                                    }}
                                    placeholder="e.g. Preferred teacher, slot, or room..."
                                    aria-label={`Personal note for ${item.courseCode}`}
                                    className="flex-1 min-w-[180px] max-w-sm h-8 px-2.5 text-xs rounded-md border border-[#DCE0DC] dark:border-[#2C3430] bg-[#F8F9F8] dark:bg-[#0E1311] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700"
                                  />
                                  <button
                                    type="submit"
                                    disabled={savingNoteCode === item.courseCode}
                                    className="h-8 px-2.5 rounded-md bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                                  >
                                    {savingNoteCode === item.courseCode ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Check className="w-3 h-3" />
                                    )}
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingNoteCode === item.courseCode}
                                    onClick={cancelEditingNote}
                                    aria-label="Cancel editing note"
                                    className="h-8 w-8 rounded-md border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </form>
                              ) : item.note?.trim() ? (
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                                  <span className="inline-flex items-start gap-1.5 min-w-0">
                                    <NotebookPen className="w-3.5 h-3.5 text-pine-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                                    <span className="break-words">
                                      <span className="font-medium text-zinc-700 dark:text-zinc-300">Note:</span>{' '}
                                      {item.note.trim()}
                                    </span>
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => startEditingNote(item.courseCode, item.note ?? '')}
                                    className="no-print text-[11px] font-semibold text-pine-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                                  >
                                    Edit
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => startEditingNote(item.courseCode, '')}
                                  className="no-print inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-pine-700 dark:text-zinc-400 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                                >
                                  <NotebookPen className="w-3 h-3" />
                                  Add note (teacher / slot)
                                </button>
                              )}
                            </div>
                          ) : (
                            <div>
                              <span className="font-medium text-zinc-700 dark:text-zinc-300 line-through">
                                {item.courseName}
                              </span>
                              <p className="text-xs text-red-700 dark:text-red-400 font-medium mt-0.5">
                                {item.courseCode} has been removed
                              </p>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                          {isRemoved ? (
                            <span className="text-red-700 dark:text-red-400">Unavailable</span>
                          ) : (
                            <span className={CATEGORY_TEXT_COLORS[cat] ?? 'text-zinc-600 dark:text-zinc-400'}>
                              {catalogCourse?.creditsKnown === false ? '—' : formatCategory(cat)}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                          {isRemoved || catalogCourse?.creditsKnown === false ? '—' : displayCredits}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                          {count}
                        </td>
                        <td className="no-print py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onDropCourse(item.courseCode)}
                            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {busy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            Drop
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5">
            <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
              Credits by Category
            </h3>
            {categoryBreakdown.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                Your credit distribution appears here once you shortlist courses.
              </p>
            ) : (
              <div className="mt-4 space-y-3.5">
                {categoryBreakdown.map(([cat, info]) => {
                  const pct =
                    totalCredits > 0 ? Math.round((info.credits / totalCredits) * 100) : 0;
                  return (
                    <div key={cat}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-zinc-700 dark:text-zinc-300 truncate">
                          {formatCategory(cat)}
                        </span>
                        <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                          {info.credits} cr · {info.count}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${CATEGORY_BAR_COLORS[cat] ?? 'bg-pine-700'}`}
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSaveProfile}
            className="no-print bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                  Student Details
                </h3>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Private to your account. Included in PDF &amp; CSV exports.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenRegisterModal}
                className="shrink-0 min-h-[32px] px-2.5 py-1 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-pine-700 dark:text-emerald-400 inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Search className="w-3 h-3" />
                Lookup
              </button>
            </div>

            {batchInfo && (
              <div className="rounded-lg border border-pine-200 dark:border-emerald-900/60 bg-pine-50/70 dark:bg-emerald-950/25 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {studentProfile?.studentName || user?.displayName}
                  </span>
                  <span className="font-bold text-pine-700 dark:text-emerald-400 whitespace-nowrap">
                    {batchInfo.batchLabel} · {batchInfo.trackShort}
                  </span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {studentProfile?.year} · {studentProfile?.department}
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 flex items-start gap-1.5 pt-0.5">
                  <CalendarClock className="w-3.5 h-3.5 text-pine-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{batchInfo.startHeadline}</span>
                </p>
              </div>
            )}

            {profileLoading ? (
              <div className="space-y-3">
                <div className="h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
                <div className="h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
              </div>
            ) : (
              <>
                <div>
                  <label
                    htmlFor="rollNumber"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Register / Roll Number
                  </label>
                  <input
                    id="rollNumber"
                    type="text"
                    maxLength={MAX_ROLL_NUMBER_LEN}
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="e.g. 23CS042"
                    className="w-full h-10 px-3 text-sm font-mono rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-[#F8F9F8] dark:bg-[#0E1311] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700"
                  />
                </div>
                <div>
                  <label
                    htmlFor="department"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Department
                  </label>
                  <input
                    id="department"
                    type="text"
                    maxLength={MAX_DEPARTMENT_LEN}
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Computer Science & Engineering"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-[#F8F9F8] dark:bg-[#0E1311] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700"
                  />
                </div>
                <div>
                  <label
                    htmlFor="semester"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Semester
                  </label>
                  <input
                    id="semester"
                    type="text"
                    maxLength={MAX_SEMESTER_LEN}
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    placeholder="e.g. Semester 5"
                    className="w-full h-10 px-3 text-sm rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-[#F8F9F8] dark:bg-[#0E1311] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700"
                  />
                </div>
                {profileError && (
                  <p className="text-xs text-red-700 dark:text-red-400">{profileError}</p>
                )}
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {profileSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : profileSaved ? (
                    <Check className="w-4 h-4" />
                  ) : null}
                  {profileSaved ? 'Saved' : 'Save Details'}
                </button>
              </>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
