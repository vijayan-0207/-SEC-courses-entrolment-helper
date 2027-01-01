import { useMemo, useState } from 'react';
import { BellRing, Check, Copy, X, ChevronDown, ChevronUp } from 'lucide-react';
import type { Enrollment } from '../types/course';
import { COURSE_MAP } from '../data/courses';
import {
  copyTextToClipboard,
  formatCountdown,
  formatEnrollmentCodes,
  formatEnrollmentCodesAndNames,
} from '../lib/notifications';

interface EnrollmentNotificationBarProps {
  open: boolean;
  isTest: boolean;
  leadMinutes: number;
  targetMs: number | null;
  nowMs: number;
  slotLabel: string;
  enrollments: Enrollment[];
  onDismiss: () => void;
  onOpenSettings: () => void;
}

export function EnrollmentNotificationBar({
  open,
  isTest,
  leadMinutes,
  targetMs,
  nowMs,
  slotLabel,
  enrollments,
  onDismiss,
  onOpenSettings,
}: EnrollmentNotificationBarProps) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [copiedAllMode, setCopiedAllMode] = useState<'codes' | 'full' | null>(null);
  const [expanded, setExpanded] = useState(true);

  const sorted = useMemo(
    () =>
      [...enrollments]
        .filter((item) => COURSE_MAP.has(item.courseCode))
        .sort((a, b) => a.courseCode.localeCompare(b.courseCode)),
    [enrollments],
  );

  const removedCount = useMemo(
    () => enrollments.filter((item) => !COURSE_MAP.has(item.courseCode)).length,
    [enrollments],
  );

  if (!open) return null;

  const msLeft = targetMs !== null ? targetMs - nowMs : null;

  const headline = isTest
    ? `Reminder Preview · ${leadMinutes} min before enrollment`
    : msLeft !== null && msLeft > 0
    ? `Enrollment starts in ${formatCountdown(msLeft)}`
    : 'Your enrollment window is open now';

  const handleCopySingle = async (code: string) => {
    const ok = await copyTextToClipboard(code);
    if (!ok) return;
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 1800);
  };

  const handleCopyAll = async (mode: 'codes' | 'full') => {
    const text =
      mode === 'codes'
        ? formatEnrollmentCodes(sorted)
        : formatEnrollmentCodesAndNames(sorted);
    const ok = await copyTextToClipboard(text);
    if (!ok) return;
    setCopiedAllMode(mode);
    window.setTimeout(() => {
      setCopiedAllMode((prev) => (prev === mode ? null : prev));
    }, 2000);
  };

  return (
    <div
      role="region"
      aria-label="Enrollment reminder notification bar"
      className="no-print sticky top-16 z-30 border-b border-blue-200 dark:border-blue-800/80 bg-blue-50/95 dark:bg-slate-900/95 backdrop-blur shadow-sm"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        {/* Top summary row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <BellRing className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5 sm:mt-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="tabular-nums">{headline}</span>
                {slotLabel && (
                  <span className="text-xs font-medium text-blue-700 dark:text-blue-400">
                    {slotLabel}
                  </span>
                )}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {sorted.length > 0
                  ? `${sorted.length} enrolled ${sorted.length === 1 ? 'course' : 'courses'} ready to copy for quick registration.`
                  : 'No active courses enrolled yet — select courses from the 204-course catalog to copy their codes here.'}
                {removedCount > 0 && (
                  <span className="ml-1.5 text-red-600 dark:text-red-400 font-medium">
                    ({removedCount} removed {removedCount === 1 ? 'course' : 'courses'} excluded)
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {sorted.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopyAll('codes')}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedAllMode === 'codes' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedAllMode === 'codes' ? 'Copied Codes' : 'Copy All Codes'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyAll('full')}
                  className="min-h-[34px] px-3 py-1.5 rounded-lg border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedAllMode === 'full' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-slate-500" />
                  )}
                  {copiedAllMode === 'full' ? 'Copied List' : 'Copy Codes & Names'}
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  aria-label={expanded ? 'Collapse course codes' : 'Expand course codes'}
                  className="min-h-[34px] px-2 py-1.5 rounded-lg border border-blue-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {expanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-100/70 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss reminder notification bar"
              className="min-h-[34px] p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-blue-100/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Copyable enrolled courses strip */}
        {expanded && sorted.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-blue-200/70 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto table-scroll">
            {sorted.map((item) => {
              const isCopied = copiedCode === item.courseCode;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-950 border border-blue-100 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                      {item.courseCode}
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.courseName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopySingle(item.courseCode)}
                    className={`shrink-0 min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      isCopied
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
