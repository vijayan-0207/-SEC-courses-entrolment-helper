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
      className="no-print sticky top-14 lg:top-16 z-20 border-b border-pine-200 dark:border-emerald-900/70 bg-pine-50/95 dark:bg-[#101C18]/95 backdrop-blur-md"
    >
      <div className="px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <BellRing className="w-4 h-4 text-pine-700 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="tabular-nums">{headline}</span>
                {slotLabel && (
                  <span className="text-xs font-medium text-pine-700 dark:text-emerald-400">
                    {slotLabel}
                  </span>
                )}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                {sorted.length > 0
                  ? `${sorted.length} shortlisted ${sorted.length === 1 ? 'course' : 'courses'} ready to copy for registration.`
                  : 'No active courses shortlisted yet — select courses from the catalog to copy their codes here.'}
                {removedCount > 0 && (
                  <span className="ml-1.5 text-red-700 dark:text-red-400 font-medium">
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
                  className="min-h-[34px] px-3 py-1.5 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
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
                  className="min-h-[34px] px-3 py-1.5 rounded-lg border border-pine-200 dark:border-zinc-700 bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedAllMode === 'full' ? (
                    <Check className="w-3.5 h-3.5 text-pine-700 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-zinc-500" />
                  )}
                  {copiedAllMode === 'full' ? 'Copied List' : 'Copy Codes & Names'}
                </button>
                <button
                  type="button"
                  onClick={() => setExpanded((prev) => !prev)}
                  aria-label={expanded ? 'Collapse course codes' : 'Expand course codes'}
                  className="min-h-[34px] px-2 py-1.5 rounded-lg border border-pine-200 dark:border-zinc-700 bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 cursor-pointer"
                >
                  {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-pine-700 dark:text-emerald-400 hover:bg-pine-100/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Settings
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss reminder notification bar"
              className="min-h-[34px] p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-pine-100/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {expanded && sorted.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-pine-200/70 dark:border-[#242B28] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-44 overflow-y-auto table-scroll">
            {sorted.map((item) => {
              const isCopied = copiedCode === item.courseCode;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#141917] border border-pine-100 dark:border-[#242B28]"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {item.courseCode}
                    </span>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {item.courseName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopySingle(item.courseCode)}
                    className={`shrink-0 min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      isCopied
                        ? 'bg-pine-50 text-pine-800 border border-pine-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border border-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700'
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
