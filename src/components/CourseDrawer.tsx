import { useCallback, useEffect, useState } from 'react';
import {
  X,
  Users,
  Check,
  ArrowRight,
  Loader2,
  Lock,
  RefreshCw,
  Copy,
  Search,
} from 'lucide-react';
import type { Course, CurriculumDept, EnrolledStudentRecord } from '../types/course';
import {
  COURSE_MAP,
  CATEGORY_TEXT_COLORS,
  formatCategory,
  formatCreditSource,
  getCourseCategoryForDept,
  parseRequisiteCodes,
} from '../data/courses';
import { TRACK_TEXT_COLORS } from '../data/sbcFc';
import { fetchEnrolledStudentsForCourse } from '../lib/enrollmentService';
import { copyTextToClipboard } from '../lib/notifications';

interface CourseDrawerProps {
  course: Course | null;
  curriculumDept: CurriculumDept;
  enrolledCount: number;
  isEnrolled: boolean;
  isMutating: boolean;
  isAdmin: boolean;
  maxEnrolledInCatalog: number;
  onClose: () => void;
  onToggleEnroll: (course: Course) => void;
  onSelectCourse: (course: Course) => void;
}

function formatEnrolledTime(date: Date | null): string {
  if (!date) return '—';
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function CourseDrawer({
  course,
  curriculumDept,
  enrolledCount,
  isEnrolled,
  isMutating,
  isAdmin,
  maxEnrolledInCatalog,
  onClose,
  onToggleEnroll,
  onSelectCourse,
}: CourseDrawerProps) {
  const [roster, setRoster] = useState<EnrolledStudentRecord[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [copiedRoster, setCopiedRoster] = useState(false);
  const [rosterSearchOpen, setRosterSearchOpen] = useState(false);
  const [rosterQuery, setRosterQuery] = useState('');

  const courseCode = course?.code ?? null;

  const loadRoster = useCallback(
    async (code: string, forceRefresh = false) => {
      setRosterLoading(true);
      setRosterError(null);
      try {
        const list = await fetchEnrolledStudentsForCourse(code, { forceRefresh });
        setRoster(list);
      } catch (err) {
        const raw = err instanceof Error ? err.message : '';
        if (raw.includes('Quota exceeded')) {
          setRosterError('Daily database quota exceeded. Try again tomorrow.');
        } else {
          setRosterError('Could not load enrolled students list.');
        }
        setRoster([]);
      } finally {
        setRosterLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!courseCode || !isAdmin) {
      setRoster([]);
      setRosterError(null);
      setRosterLoading(false);
      setCopiedRoster(false);
      setRosterSearchOpen(false);
      setRosterQuery('');
      return;
    }
    setCopiedRoster(false);
    setRosterSearchOpen(false);
    setRosterQuery('');
    void loadRoster(courseCode, false);
  }, [courseCode, isAdmin, loadRoster]);

  useEffect(() => {
    if (!course) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [course, onClose]);

  if (!course) return null;

  const requisiteCodes = parseRequisiteCodes(course.req);
  const barWidth =
    enrolledCount > 0 && maxEnrolledInCatalog > 0
      ? Math.max(8, Math.round((enrolledCount / maxEnrolledInCatalog) * 100))
      : 0;

  const normalizedQuery = rosterQuery.trim().toLowerCase();
  const filteredRoster = normalizedQuery
    ? roster.filter((entry) => {
        const p = entry.profile;
        return (
          (p?.studentName ?? '').toLowerCase().includes(normalizedQuery) ||
          (p?.rollNumber ?? '').toLowerCase().includes(normalizedQuery) ||
          (p?.department ?? '').toLowerCase().includes(normalizedQuery) ||
          (p?.year ?? '').toLowerCase().includes(normalizedQuery) ||
          (p?.batch ?? '').toLowerCase().includes(normalizedQuery) ||
          entry.userId.toLowerCase().includes(normalizedQuery)
        );
      })
    : roster;

  const handleCopyRoster = async () => {
    if (filteredRoster.length === 0) return;
    const header = 'Regn No\tName\tDepartment\tYear\tBatch\tEnrolled At';
    const lines = filteredRoster.map((row) => {
      const p = row.profile;
      const regn = p?.rollNumber || 'Not linked';
      const name = p?.studentName || 'Name not linked';
      const dept = p?.department || '—';
      const year = p?.year || '—';
      const batch = p?.batch || '—';
      const when = formatEnrolledTime(row.enrolledAt);
      return `${regn}\t${name}\t${dept}\t${year}\t${batch}\t${when}`;
    });
    const ok = await copyTextToClipboard(`${course.code} — ${course.name}\n${header}\n${lines.join('\n')}`);
    if (ok) {
      setCopiedRoster(true);
      window.setTimeout(() => setCopiedRoster(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Course details for ${course.code}`}
    >
      <div
        className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-xl overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                <span className="font-mono text-slate-600 dark:text-slate-400">
                  {course.code}
                </span>
                {course.track && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className={`font-bold ${TRACK_TEXT_COLORS[course.track]}`}>
                      {course.track}
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className={CATEGORY_TEXT_COLORS[getCourseCategoryForDept(course, curriculumDept)]}>
                  {course.creditsKnown === false
                    ? '—'
                    : formatCategory(getCourseCategoryForDept(course, curriculumDept))}
                </span>
              </div>
              <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-white leading-snug">
                {course.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close course details"
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 py-4 border-y border-slate-200 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Credit weight</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {course.creditsKnown === false ? (
                  <span className="text-base font-sans font-medium text-slate-500 dark:text-slate-400">
                    Not listed
                  </span>
                ) : (
                  <>
                    {course.credits}
                    <span className="ml-1.5 text-sm font-sans font-normal text-slate-500 dark:text-slate-400">
                      {course.credits === 1 ? 'credit' : 'credits'}
                    </span>
                  </>
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Students enrolled</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
                {enrolledCount}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>Relative demand in catalog</span>
              <span className="font-mono tabular-nums">
                {enrolledCount === 0
                  ? 'Be the first to enroll'
                  : `${enrolledCount} of max ${maxEnrolledInCatalog}`}
              </span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-blue-700 dark:bg-blue-500 transition-all duration-300"
                style={{ width: `${barWidth}%` }}
              />
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Requisites
            </h3>
            {requisiteCodes.length === 0 ? (
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                No prerequisite courses listed. Open for direct enrollment.
              </p>
            ) : (
              <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                {requisiteCodes.map((reqCode) => {
                  const matched = COURSE_MAP.get(reqCode);
                  return (
                    <div
                      key={reqCode}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm bg-slate-50/60 dark:bg-slate-800/40"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {reqCode}
                        </span>
                        {matched ? (
                          <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                            {matched.name}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-500 dark:text-slate-500 mt-0.5">
                            Equivalent code
                          </p>
                        )}
                      </div>
                      {matched && (
                        <button
                          type="button"
                          onClick={() => onSelectCourse(matched)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          View
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Category ({curriculumDept})
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {course.creditsKnown === false
                  ? 'Not listed in CSE or CSE(CS) sheet'
                  : formatCategory(getCourseCategoryForDept(course, curriculumDept))}
              </p>
              {course.deptCategory?.CSE &&
                course.deptCategory?.['CSE(CS)'] &&
                course.deptCategory.CSE !== course.deptCategory['CSE(CS)'] && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    CSE: {formatCategory(course.deptCategory.CSE)} · CSE(CS):{' '}
                    {formatCategory(course.deptCategory['CSE(CS)'])}
                  </p>
                )}
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                Source: {formatCreditSource(course.creditSource)}
              </p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Term-1 Type
              </h3>
              <p
                className={`mt-1 text-sm font-semibold ${
                  course.track ? TRACK_TEXT_COLORS[course.track] : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {course.track === 'SBC'
                  ? 'SBC (Skill Based)'
                  : course.track === 'FC'
                  ? 'FC (Foundation)'
                  : '—'}
              </p>
            </div>
          </div>

          {isAdmin && (
            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                    Enrolled students
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-500 dark:text-slate-400">
                      (
                      {rosterLoading
                        ? '…'
                        : normalizedQuery
                        ? `${filteredRoster.length}/${roster.length}`
                        : roster.length}
                      )
                    </span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Admin view · Only visible to you
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={rosterLoading || roster.length === 0}
                    onClick={() => {
                      setRosterSearchOpen((prev) => {
                        if (prev) setRosterQuery('');
                        return !prev;
                      });
                    }}
                    aria-label="Search enrolled students"
                    title="Search enrolled students"
                    className={`h-8 w-8 rounded-md border inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-45 ${
                      rosterSearchOpen || normalizedQuery
                        ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={rosterLoading || filteredRoster.length === 0}
                    onClick={() => {
                      void handleCopyRoster();
                    }}
                    className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-45"
                    title="Copy student list (spreadsheet format)"
                  >
                    {copiedRoster ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={rosterLoading}
                    onClick={() => {
                      void loadRoster(course.code, true);
                    }}
                    aria-label="Refresh enrolled students list"
                    className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-45"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${rosterLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {rosterSearchOpen && !rosterLoading && roster.length > 0 && (
                <div className="mt-3 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    autoFocus
                    value={rosterQuery}
                    onChange={(e) => setRosterQuery(e.target.value)}
                    placeholder="Search name, register no., dept, batch..."
                    aria-label="Filter enrolled students"
                    className="w-full h-9 pl-8 pr-8 text-xs rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition-colors"
                  />
                  {rosterQuery && (
                    <button
                      type="button"
                      onClick={() => setRosterQuery('')}
                      aria-label="Clear student search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {rosterError ? (
                <p className="mt-3 px-3 py-2.5 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                  {rosterError}
                </p>
              ) : rosterLoading ? (
                <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-3">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Loading enrolled students...
                </div>
              ) : roster.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 py-2">
                  No students enrolled in {course.code} yet.
                </p>
              ) : filteredRoster.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400 py-2">
                  No enrolled students match &ldquo;{rosterQuery}&rdquo;.
                </p>
              ) : (
                <div className="mt-3 border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
                  {filteredRoster.map((entry) => {
                    const p = entry.profile;
                    const name = p?.studentName || 'Name not linked';
                    const regn = p?.rollNumber || `ID: ${entry.userId.slice(0, 8)}…`;
                    const meta = [p?.department, p?.year, p?.batch].filter(Boolean).join(' · ');

                    return (
                      <div
                        key={entry.userId}
                        className="px-3.5 py-2.5 bg-slate-50/50 dark:bg-slate-800/30 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`font-semibold truncate ${
                              p?.studentName
                                ? 'text-slate-900 dark:text-white'
                                : 'text-slate-500 dark:text-slate-400 italic'
                            }`}
                          >
                            {name}
                          </span>
                          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                            {regn}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate">{meta || 'Batch not linked yet'}</span>
                          <span className="shrink-0 tabular-nums">
                            {formatEnrolledTime(entry.enrolledAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          {isEnrolled ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="w-4 h-4 shrink-0" />
                Shortlisted in your account
              </div>
              <button
                type="button"
                disabled={isMutating}
                onClick={() => onToggleEnroll(course)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isMutating && <Loader2 className="w-4 h-4 animate-spin" />}
                Drop course
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isMutating}
              onClick={() => onToggleEnroll(course)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isMutating && <Loader2 className="w-4 h-4 animate-spin" />}
              Enroll in {course.code}
            </button>
          )}
          <p className="mt-2.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
            For reference and filtering only — does not make official changes.
          </p>
        </div>
      </div>
    </div>
  );
}
