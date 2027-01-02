import { useEffect, useRef, useState } from 'react';
import {
  X,
  Search,
  Loader2,
  Lock,
  Copy,
  Check,
  AlertTriangle,
  ArrowUpRight,
  NotebookPen,
} from 'lucide-react';
import type { AdminStudentLookupResult, Course } from '../types/course';
import { COURSE_MAP, CATEGORY_TEXT_COLORS, formatCategory } from '../data/courses';
import { TRACK_TEXT_COLORS } from '../data/sbcFc';
import { fetchStudentEnrollmentsByRegn } from '../lib/enrollmentService';
import {
  lookupStudentByRegnNo,
  normalizeRegnNo,
  type StudentAllocation,
} from '../lib/studentLookup';
import { copyTextToClipboard } from '../lib/notifications';

interface AdminStudentLookupModalProps {
  open: boolean;
  onClose: () => void;
  onSelectCourse: (course: Course) => void;
}

function formatEnrolledTime(date: Date | null | undefined): string {
  if (!date) return '—';
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function AdminStudentLookupModal({
  open,
  onClose,
  onSelectCourse,
}: AdminStudentLookupModalProps) {
  const [regnInput, setRegnInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<AdminStudentLookupResult[]>([]);
  const [batchFallback, setBatchFallback] = useState<StudentAllocation | null>(null);
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = normalizeRegnNo(regnInput);
    if (!cleaned) {
      setError('Enter a student register number to search.');
      return;
    }

    setLoading(true);
    setError(null);
    setHasSearched(true);
    setResults([]);
    setBatchFallback(null);
    setCopiedUid(null);

    try {
      const [foundAccounts, localMatch] = await Promise.all([
        fetchStudentEnrollmentsByRegn(cleaned),
        lookupStudentByRegnNo(cleaned).catch(() => null),
      ]);
      setResults(foundAccounts);
      if (foundAccounts.length === 0) {
        setBatchFallback(localMatch);
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw.includes('Quota exceeded')) {
        setError('Daily database quota exceeded. Try again tomorrow.');
      } else {
        setError('Could not look up that register number. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (item: AdminStudentLookupResult) => {
    const p = item.profile;
    const lines = [
      `${p.rollNumber} — ${p.studentName || 'Student'} (${[p.department, p.year, p.batch]
        .filter(Boolean)
        .join(' · ')})`,
      ...item.enrollments.map((enr) => {
        const course = COURSE_MAP.get(enr.courseCode);
        const status = course ? course.track ?? 'Available' : 'Removed';
        const credits =
          course && course.creditsKnown !== false ? `${course.credits} cr` : '— cr';
        const noteSuffix = enr.note?.trim() ? `\t${enr.note.trim()}` : '';
        return `${enr.courseCode}\t${enr.courseName}\t${status}\t${credits}${noteSuffix}`;
      }),
    ];
    const ok = await copyTextToClipboard(lines.join('\n'));
    if (ok) {
      setCopiedUid(p.userId);
      window.setTimeout(() => setCopiedUid(null), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Admin student enrollment lookup"
    >
      <div
        className="w-full max-w-xl max-h-[88vh] bg-white dark:bg-[#141917] border border-[#E3E6E2] dark:border-[#242B28] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-settle"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E3E6E2] dark:border-[#242B28] flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <Lock className="w-4 h-4 text-pine-700 dark:text-emerald-400 shrink-0" />
              Lookup Student Enrollments
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Admin view · Only visible to you. Enter a register number to see all their courses.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student lookup"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            void handleSearch(e);
          }}
          className="px-6 py-4 border-b border-[#E3E6E2] dark:border-[#242B28] bg-[#F8F9F8] dark:bg-[#101513] flex items-center gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={regnInput}
              onChange={(e) => setRegnInput(e.target.value)}
              placeholder="Enter register number (e.g. 212224...)"
              aria-label="Student register number"
              className="w-full h-10 pl-9 pr-8 text-sm font-mono rounded-lg bg-white dark:bg-[#141917] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700 transition-colors"
            />
            {regnInput && (
              <button
                type="button"
                onClick={() => {
                  setRegnInput('');
                  setResults([]);
                  setBatchFallback(null);
                  setHasSearched(false);
                  setError(null);
                  inputRef.current?.focus();
                }}
                aria-label="Clear register number"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-10 px-4 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Search
          </button>
        </form>

        <div className="p-6 overflow-y-auto flex-1 space-y-5 table-scroll">
          {error && (
            <div className="px-4 py-3 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {!hasSearched && !loading && !error && (
            <div className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              Type a student&apos;s register number and click{' '}
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">Search</span> to view all courses they enrolled in.
            </div>
          )}

          {loading && (
            <div className="py-10 flex items-center justify-center gap-2.5 text-sm text-zinc-500 dark:text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin text-pine-700 dark:text-emerald-400" />
              Searching enrolled courses...
            </div>
          )}

          {!loading && hasSearched && !error && results.length === 0 && (
            <div className="px-4 py-5 rounded-xl border border-[#E3E6E2] dark:border-[#242B28] bg-[#F8F9F8] dark:bg-[#19201D] text-sm">
              {batchFallback ? (
                <>
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {batchFallback.name}{' '}
                    <span className="font-mono text-xs font-normal text-zinc-500 dark:text-zinc-400">
                      ({batchFallback.regnNo})
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {[batchFallback.dept, batchFallback.year, batchFallback.batch, batchFallback.termType]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">
                    Found in the college batch list, but this student has not linked their register number on CourseDesk yet.
                  </p>
                </>
              ) : (
                <p className="text-zinc-600 dark:text-zinc-400">
                  No student found with register number{' '}
                  <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                    {normalizeRegnNo(regnInput)}
                  </span>
                  .
                </p>
              )}
            </div>
          )}

          {!loading &&
            results.map((item) => {
              const p = item.profile;
              const activeCount = item.enrollments.filter((e) => COURSE_MAP.has(e.courseCode)).length;
              const removedCount = item.enrollments.length - activeCount;
              const totalCredits = item.enrollments.reduce((sum, enr) => {
                const c = COURSE_MAP.get(enr.courseCode);
                if (!c || c.creditsKnown === false) return sum;
                return sum + c.credits;
              }, 0);

              return (
                <div
                  key={p.userId}
                  className="border border-[#E3E6E2] dark:border-[#242B28] rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3.5 bg-[#F8F9F8] dark:bg-[#19201D] border-b border-[#E3E6E2] dark:border-[#242B28] flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-zinc-900 dark:text-zinc-100 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{p.studentName || 'Name not set'}</span>
                        <span className="font-mono text-xs font-semibold text-pine-700 dark:text-emerald-400">
                          {p.rollNumber}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                        {[p.department, p.year, p.batch, p.termType]
                          .filter(Boolean)
                          .join(' · ') || 'No batch details'}
                      </p>
                      <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                        <span className="font-mono tabular-nums font-semibold">{activeCount}</span>{' '}
                        {activeCount === 1 ? 'course' : 'courses'}
                        {totalCredits > 0 && (
                          <>
                            {' · '}
                            <span className="font-mono tabular-nums font-semibold">
                              {totalCredits}
                            </span>{' '}
                            credits
                          </>
                        )}
                        {removedCount > 0 && (
                          <span className="ml-2 font-semibold text-red-700 dark:text-red-400">
                            · {removedCount} removed
                          </span>
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={item.enrollments.length === 0}
                      onClick={() => {
                        void handleCopy(item);
                      }}
                      className="self-start h-8 px-3 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 shrink-0"
                    >
                      {copiedUid === p.userId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-pine-700 dark:text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy List
                        </>
                      )}
                    </button>
                  </div>

                  {item.enrollments.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      This student has linked their register number but hasn&apos;t enrolled in any courses yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EBEEEA] dark:divide-[#202623]">
                      {item.enrollments.map((enr) => {
                        const matched = COURSE_MAP.get(enr.courseCode);
                        const isRemoved = !matched;

                        return (
                          <div
                            key={enr.id}
                            className={`px-4 py-3 flex items-start justify-between gap-3 ${
                              isRemoved ? 'bg-red-50/40 dark:bg-red-950/15' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                <span
                                  className={`font-mono font-semibold ${
                                    isRemoved
                                      ? 'line-through text-red-700 dark:text-red-400'
                                      : 'text-zinc-700 dark:text-zinc-300'
                                  }`}
                                >
                                  {enr.courseCode}
                                </span>
                                {matched?.track && (
                                  <>
                                    <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                                      ·
                                    </span>
                                    <span className={`font-bold ${TRACK_TEXT_COLORS[matched.track]}`}>
                                      {matched.track}
                                    </span>
                                  </>
                                )}
                                {isRemoved ? (
                                  <span className="inline-flex items-center gap-1 font-semibold text-red-700 dark:text-red-400">
                                    <AlertTriangle className="w-3 h-3" />
                                    Removed
                                  </span>
                                ) : (
                                  <>
                                    <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                                      ·
                                    </span>
                                    <span className={CATEGORY_TEXT_COLORS[matched.category]}>
                                      {formatCategory(matched.category)}
                                    </span>
                                  </>
                                )}
                              </div>
                              <p
                                className={`mt-0.5 text-sm font-medium ${
                                  isRemoved
                                    ? 'line-through text-zinc-500 dark:text-zinc-400'
                                    : 'text-zinc-900 dark:text-zinc-100'
                                }`}
                              >
                                {matched?.name ?? enr.courseName}
                              </p>
                              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                                {matched && matched.creditsKnown !== false
                                  ? `${matched.credits} ${matched.credits === 1 ? 'credit' : 'credits'}`
                                  : 'Credits not listed'}
                                {' · '}
                                Enrolled {formatEnrolledTime(enr.enrolledAt)}
                              </p>
                              {enr.note?.trim() && (
                                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 inline-flex items-start gap-1.5">
                                  <NotebookPen className="w-3.5 h-3.5 text-pine-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                                  <span className="break-words">{enr.note.trim()}</span>
                                </p>
                              )}
                            </div>

                            {matched && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectCourse(matched);
                                  onClose();
                                }}
                                className="text-xs font-semibold text-pine-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer pt-0.5"
                              >
                                View
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
