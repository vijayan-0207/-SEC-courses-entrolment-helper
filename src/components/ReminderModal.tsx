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
      // Reset lastNotifiedKey when settings change so an updated alert can fire
      lastNotifiedKey: '',
    });
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div>
            <h2
              id="reminder-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Enrollment Reminder
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Notify before enrollment starts with all enrolled course codes ready to copy.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminder settings"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave}>
          <div className="px-6 py-5 space-y-5">
            {/* Enable toggle */}
            <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                {enabled ? (
                  <Bell className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                ) : (
                  <BellOff className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Enable Reminder Alert
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {enrollments.length}{' '}
                    {enrollments.length === 1 ? 'course' : 'courses'} currently in your list
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => setEnabled((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                  enabled ? 'bg-blue-700 dark:bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
                    enabled ? 'translate-x-5.5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>

            {/* Lead time selector */}
            <div className="space-y-2.5">
              <label
                htmlFor="lead-minutes-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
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
                          ? 'bg-blue-700 text-white border-blue-700 dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {preset} min
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  id="lead-minutes-input"
                  type="number"
                  min={1}
                  max={1440}
                  value={leadMinutes}
                  onChange={(e) => setLeadMinutes(e.target.value)}
                  className="w-24 h-10 px-3 text-sm font-mono tabular-nums rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                />
                <span className="text-xs text-slate-600 dark:text-slate-400">
                  minutes before (1–1440)
                </span>
              </div>
            </div>

            {/* Target enrollment time */}
            <div className="space-y-2">
              <label
                htmlFor="custom-start-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Target enrollment start time
              </label>
              {scheduledIso && scheduledLabel && !customStartLocal ? (
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Using your batch schedule:{' '}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {scheduledLabel}
                  </span>
                </p>
              ) : !scheduledIso && !customStartLocal ? (
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  No automatic date set for your year/batch yet. Pick a custom date and time below to schedule a reminder.
                </p>
              ) : null}
              <div className="flex items-center gap-2">
                <input
                  id="custom-start-input"
                  type="datetime-local"
                  value={customStartLocal}
                  onChange={(e) => setCustomStartLocal(e.target.value)}
                  className="flex-1 h-10 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                />
                {customStartLocal && (
                  <button
                    type="button"
                    onClick={() => setCustomStartLocal('')}
                    className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    Use Batch Time
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Leave blank to follow your matched batch schedule automatically.
              </p>
            </div>

            {/* Browser notification permission */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {permission === 'granted' ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      Browser notifications enabled
                    </>
                  ) : permission === 'denied' ? (
                    <>
                      <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                      Browser notifications blocked
                    </>
                  ) : permission === 'unsupported' ? (
                    <>
                      <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      In-app notification bar only
                    </>
                  ) : (
                    <>
                      <BellRing className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                      Browser notification permission
                    </>
                  )}
                </div>
                {permission === 'default' && (
                  <button
                    type="button"
                    onClick={() => void handleRequestPermission()}
                    className="min-h-[32px] px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-medium cursor-pointer whitespace-nowrap"
                  >
                    Allow
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Keep this tab open so the alert fires on time. Clicking a browser notification focuses this page and opens the copyable course-code bar.
              </p>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                onSendTest(parsedMinutes);
                onClose();
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-950/70 text-blue-700 dark:text-blue-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Test Notification
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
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
