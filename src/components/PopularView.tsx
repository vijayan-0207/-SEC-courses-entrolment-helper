import { useMemo, useState } from 'react';
import { Check, Plus, Loader2, Users } from 'lucide-react';
import type { Course, CourseStat, CurriculumDept, Enrollment } from '../types/course';
import {
  CATEGORY_TEXT_COLORS,
  formatCategory,
  getCourseCategoryForDept,
} from '../data/courses';
import { TRACK_TEXT_COLORS } from '../data/sbcFc';

interface PopularViewProps {
  curriculumDept: CurriculumDept;
  availableCourses: Course[];
  statsMap: Record<string, CourseStat>;
  userEnrollments: Record<string, Enrollment>;
  mutatingCodes: Set<string>;
  loadingStats: boolean;
  onSelectCourse: (course: Course) => void;
  onToggleEnroll: (course: Course) => void;
}

export function PopularView({
  curriculumDept,
  availableCourses,
  statsMap,
  userEnrollments,
  mutatingCodes,
  loadingStats,
  onSelectCourse,
  onToggleEnroll,
}: PopularViewProps) {
  const [onlyActive, setOnlyActive] = useState(true);

  const availableCodeSet = useMemo(
    () => new Set(availableCourses.map((c) => c.code)),
    [availableCourses],
  );

  const ranked = useMemo(() => {
    const withCounts = availableCourses.map((course) => ({
      course,
      count: statsMap[course.code]?.enrolledCount ?? 0,
    }));

    const filtered = onlyActive
      ? withCounts.filter((entry) => entry.count > 0)
      : withCounts;

    return filtered.sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.course.code.localeCompare(b.course.code);
    });
  }, [availableCourses, statsMap, onlyActive]);

  const maxCount = useMemo(
    () => ranked.reduce((max, entry) => Math.max(max, entry.count), 0),
    [ranked],
  );

  const totalSeatsFilled = useMemo(
    () =>
      Object.values(statsMap)
        .filter((s) => availableCodeSet.has(s.courseCode))
        .reduce((sum, s) => sum + s.enrolledCount, 0),
    [statsMap, availableCodeSet],
  );

  const activeCoursesCount = useMemo(
    () =>
      Object.values(statsMap).filter(
        (s) => availableCodeSet.has(s.courseCode) && s.enrolledCount > 0,
      ).length,
    [statsMap, availableCodeSet],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Most Enrolled Courses
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
              {totalSeatsFilled}
            </span>{' '}
            total enrollments across{' '}
            <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
              {activeCoursesCount}
            </span>{' '}
            {activeCoursesCount === 1 ? 'course' : 'courses'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setOnlyActive(true)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              onlyActive
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            With Enrollments ({activeCoursesCount})
          </button>
          <button
            type="button"
            onClick={() => setOnlyActive(false)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              !onlyActive
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Courses ({availableCourses.length})
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {loadingStats ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="px-5 py-4 flex items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
                  <div className="h-3 w-1/3 rounded bg-slate-100 dark:bg-slate-800" />
                </div>
                <div className="h-8 w-20 rounded-lg bg-slate-100 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : ranked.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Users className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
            <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
              No enrollments recorded yet
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Enroll in a course from the catalog to start tracking live student counts.
            </p>
            <button
              type="button"
              onClick={() => setOnlyActive(false)}
              className="mt-5 min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Show All {availableCourses.length} Courses
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {ranked.map(({ course, count }, idx) => {
              const isEnrolled = Boolean(userEnrollments[course.code]);
              const isBusy = mutatingCodes.has(course.code);
              const pct = maxCount > 0 && count > 0 ? Math.max(4, Math.round((count / maxCount) * 100)) : 0;

              return (
                <div
                  key={course.code}
                  className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-400 dark:text-slate-500 w-7 shrink-0 pt-0.5">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-mono font-semibold text-slate-600 dark:text-slate-400">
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
                        <span className={`font-medium ${CATEGORY_TEXT_COLORS[getCourseCategoryForDept(course, curriculumDept)]}`}>
                          {course.creditsKnown === false
                            ? '—'
                            : formatCategory(getCourseCategoryForDept(course, curriculumDept))}
                        </span>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {course.creditsKnown === false ? '— cr' : `${course.credits} cr`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectCourse(course)}
                        className="mt-1 text-left font-semibold text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
                      >
                        {course.name}
                      </button>
                      <div className="mt-2.5 h-1.5 max-w-md w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-700 dark:bg-blue-500 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-5 pl-11 sm:pl-0 shrink-0">
                    <div className="text-left sm:text-right">
                      <div className="font-mono tabular-nums text-lg font-bold text-slate-900 dark:text-white leading-none">
                        {count}
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {count === 1 ? 'student' : 'students'}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onToggleEnroll(course)}
                      className={`min-h-[38px] min-w-[104px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                        isEnrolled
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 dark:hover:bg-emerald-950'
                          : 'bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isEnrolled ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                      {isEnrolled ? 'Enrolled' : 'Enroll'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
