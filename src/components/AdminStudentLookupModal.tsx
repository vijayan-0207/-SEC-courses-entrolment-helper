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
        return `${enr.courseCode}\t${enr.courseName}\t${status}\t${credits}`;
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Admin student enrollment lookup"
    >
      <div
        className="w-full max-w-xl max-h-[88vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              Lookup Student Enrollments
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Admin view · Only visible to you. Enter a register number to see all their courses.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close student lookup"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            void handleSearch(e);
          }}
          className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={regnInput}
              onChange={(e) => setRegnInput(e.target.value)}
              placeholder="Enter register number (e.g. 212224...)"
              aria-label="Student register number"
              className="w-full h-10 pl-9 pr-8 text-sm font-mono rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition-colors"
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
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-10 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            Search
          </button>
        </form>

        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {error && (
            <div className="px-4 py-3 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {!hasSearched && !loading && !error && (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Type a student&apos;s register number and click <span className="font-semibold text-slate-700 dark:text-slate-200">Search</span> to view all courses they enrolled in.
            </div>
          )}

          {loading && (
            <div className="py-10 flex items-center justify-center gap-2.5 text-sm text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              Searching enrolled courses...
            </div>
          )}

          {!loading && hasSearched && !error && results.length === 0 && (
            <div className="px-4 py-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 text-sm">
              {batchFallback ? (
                <>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {batchFallback.name}{' '}
                    <span className="font-mono text-xs font-normal text-slate-500 dark:text-slate-400">
                      ({batchFallback.regnNo})
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {[batchFallback.dept, batchFallback.year, batchFallback.batch, batchFallback.termType]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="mt-3 text-xs text-amber-800 dark:text-amber-300">
                    Found in the college batch list, but this student has not linked their register number on CourseDesk yet.
                  </p>
                </>
              ) : (
                <p className="text-slate-600 dark:text-slate-400">
                  No student found with register number{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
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
                  className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3.5 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span>{p.studentName || 'Name not set'}</span>
                        <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                          {p.rollNumber}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {[p.department, p.year, p.batch, p.termType]
                          .filter(Boolean)
                          .join(' · ') || 'No batch details'}
                      </p>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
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
                      className="self-start h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 shrink-0"
                    >
                      {copiedUid === p.userId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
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
                    <p className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                      This student has linked their register number but hasn&apos;t enrolled in any courses yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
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
                                      : 'text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {enr.courseCode}
                                </span>
                                {matched?.track && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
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
                                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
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
                                    ? 'line-through text-slate-500 dark:text-slate-400'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {matched?.name ?? enr.courseName}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {matched && matched.creditsKnown !== false
                                  ? `${matched.credits} ${matched.credits === 1 ? 'credit' : 'credits'}`
                                  : 'Credits not listed'}
                                {' · '}
                                Enrolled {formatEnrolledTime(enr.enrolledAt)}
                              </p>
                            </div>

                            {matched && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectCourse(matched);
                                  onClose();
                                }}
                                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 cursor-pointer pt-0.5"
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
