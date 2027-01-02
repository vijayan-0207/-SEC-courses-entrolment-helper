import { useEffect, useState } from 'react';
import {
  X,
  Bell,
  BellOff,
  BellRing,
  Clock,
  Check,
  AlertCircle,
  Send,
} from 'lucide-react';
import type { Enrollment } from '../types/course';
import {
  LEAD_PRESETS,
  sanitizeLeadMinutes,
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  type BrowserPermissionState,
  type ReminderPrefs,
} from '../lib/notifications';

interface ReminderModalProps {
  open: boolean;
  prefs: ReminderPrefs;
  scheduledLabel: string | null;
  scheduledIso: string | null;
  enrollments: Enrollment[];
  onClose: () => void;
  onSavePrefs: (next: ReminderPrefs) => void;
  onSendTest: (leadMinutes: number) => void;
}

export function ReminderModal({
  open,
  prefs,
  scheduledLabel,
  scheduledIso,
  enrollments,
  onClose,
  onSavePrefs,
  onSendTest,
}: ReminderModalProps) {
  const [enabled, setEnabled] = useState(prefs.enabled);
  const [leadMinutes, setLeadMinutes] = useState<string>(String(prefs.leadMinutes));
  const [customStartLocal, setCustomStartLocal] = useState(prefs.customStartLocal);
  const [permission, setPermission] = useState<BrowserPermissionState>('default');

  useEffect(() => {
    if (!open) return;
    setEnabled(prefs.enabled);
    setLeadMinutes(String(prefs.leadMinutes));
    setCustomStartLocal(prefs.customStartLocal);
    setPermission(getBrowserNotificationPermission());
  }, [open, prefs]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const parsedMinutes = sanitizeLeadMinutes(Number(leadMinutes));

  const handleRequestPermission = async () => {
    const result = await requestBrowserNotificationPermission();
    setPermission(result);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSavePrefs({
      enabled,
      leadMinutes: parsedMinutes,
      customStartLocal: customStartLocal.trim(),
      lastNotifiedKey: '',
    });
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#141917] border border-[#E3E6E2] dark:border-[#242B28] rounded-2xl shadow-2xl overflow-hidden animate-settle"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 pt-5 pb-4 border-b border-[#E3E6E2] dark:border-[#242B28] flex items-start justify-between gap-4">
          <div>
            <h2
              id="reminder-modal-title"
              className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50"
            >
              Enrollment Reminder
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400">
              Notify before enrollment starts with all shortlisted course codes ready to copy.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminder settings"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave}>
          <div className="px-6 py-5 space-y-5">
            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#E3E6E2] dark:border-[#242B28]">
              <div className="flex items-center gap-3">
                {enabled ? (
                  <Bell className="w-4 h-4 text-pine-700 dark:text-emerald-400 shrink-0" />
                ) : (
                  <BellOff className="w-4 h-4 text-zinc-400 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Enable Reminder Alert
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {enrollments.length} {enrollments.length === 1 ? 'course' : 'courses'} currently in your list
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => setEnabled((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                  enabled ? 'bg-pine-700 dark:bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                    enabled ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            <div className="space-y-2.5">
              <label
                htmlFor="lead-minutes-input"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Remind me before enrollment starts
              </label>
              <div className="flex flex-wrap gap-2">
                {LEAD_PRESETS.map((preset) => {
                  const active = parsedMinutes === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setLeadMinutes(String(preset))}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold font-mono tabular-nums border transition-colors cursor-pointer ${
                        active
                          ? 'bg-pine-700 text-white border-pine-700 dark:bg-emerald-500 dark:border-emerald-500 dark:text-zinc-950'
                          : 'bg-white dark:bg-[#141917] text-zinc-700 dark:text-zinc-300 border-[#DCE0DC] dark:border-[#2C3430] hover:bg-zinc-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {preset} min
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-zinc-400 shrink-0" />
                <input
                  id="lead-minutes-input"
                  type="number"
                  min={1}
                  max={1440}
                  value={leadMinutes}
                  onChange={(e) => setLeadMinutes(e.target.value)}
                  className="w-24 h-10 px-3 text-sm font-mono tabular-nums rounded-lg bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700"
                />
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  minutes before (1–1440)
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="custom-start-input"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Target enrollment start time
              </label>
              {scheduledIso && scheduledLabel && !customStartLocal ? (
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Using your batch schedule:{' '}
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {scheduledLabel}
                  </span>
                </p>
              ) : !scheduledIso && !customStartLocal ? (
                <p className="text-xs text-amber-800 dark:text-amber-400">
                  No automatic date set for your year/batch yet. Pick a custom date and time below to schedule a reminder.
                </p>
              ) : null}
              <div className="flex items-center gap-2">
                <input
                  id="custom-start-input"
                  type="datetime-local"
                  value={customStartLocal}
                  onChange={(e) => setCustomStartLocal(e.target.value)}
                  className="flex-1 h-10 px-3 text-sm rounded-lg bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700"
                />
                {customStartLocal && (
                  <button
                    type="button"
                    onClick={() => setCustomStartLocal('')}
                    className="h-10 px-3 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                  >
                    Use Batch Time
                  </button>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Leave blank to follow your matched batch schedule automatically.
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-[#E3E6E2] dark:border-[#242B28] bg-[#F7F8F7] dark:bg-[#0E1311] space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {permission === 'granted' ? (
                    <>
                      <Check className="w-4 h-4 text-pine-700 dark:text-emerald-400" />
                      Browser notifications enabled
                    </>
                  ) : permission === 'denied' ? (
                    <>
                      <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400" />
                      Browser notifications blocked
                    </>
                  ) : permission === 'unsupported' ? (
                    <>
                      <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                      In-app notification bar only
                    </>
                  ) : (
                    <>
                      <BellRing className="w-4 h-4 text-pine-700 dark:text-emerald-400" />
                      Browser notification permission
                    </>
                  )}
                </div>
                {permission === 'default' && (
                  <button
                    type="button"
                    onClick={() => void handleRequestPermission()}
                    className="min-h-[32px] px-3 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Allow
                  </button>
                )}
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Keep this tab open so the alert fires on time. Clicking a browser notification focuses this page and opens the copyable course-code bar.
              </p>
            </div>
          </div>

          <div className="px-6 py-4 bg-[#F8F9F8] dark:bg-[#101513] border-t border-[#E3E6E2] dark:border-[#242B28] flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                onSendTest(parsedMinutes);
                onClose();
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-pine-200 dark:border-emerald-900/70 bg-pine-50 dark:bg-emerald-950/40 hover:bg-pine-100 dark:hover:bg-emerald-950/70 text-pine-800 dark:text-emerald-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Test Notification
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-sm font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Save Reminder
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
