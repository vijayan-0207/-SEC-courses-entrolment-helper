import { useEffect } from 'react';
import { X, Users, Check, ArrowRight, Loader2 } from 'lucide-react';
import type { Course } from '../types/course';
import {
  COURSE_MAP,
  CATEGORY_TEXT_COLORS,
  formatCategory,
  parseRequisiteCodes,
} from '../data/courses';
import { TRACK_TEXT_COLORS } from '../data/sbcFc';

interface CourseDrawerProps {
  course: Course | null;
  enrolledCount: number;
  isEnrolled: boolean;
  isMutating: boolean;
  maxEnrolledInCatalog: number;
  onClose: () => void;
  onToggleEnroll: (course: Course) => void;
  onSelectCourse: (course: Course) => void;
}

export function CourseDrawer({
  course,
  enrolledCount,
  isEnrolled,
  isMutating,
  maxEnrolledInCatalog,
  onClose,
  onToggleEnroll,
  onSelectCourse,
}: CourseDrawerProps) {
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
                <span className={CATEGORY_TEXT_COLORS[course.category]}>
                  {formatCategory(course.category)}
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
                Category track
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {course.creditsKnown === false ? 'Not listed in catalog sheet' : course.category}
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
        </div>

        <div className="p-6 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          {isEnrolled ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="w-4 h-4 shrink-0" />
                You are enrolled in this course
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
        </div>
      </div>
    </div>
  );
}
