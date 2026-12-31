import type { Enrollment } from '../types/course';

export interface ReminderPrefs {
  enabled: boolean;
  leadMinutes: number;
  customStartLocal: string; // HTML datetime-local string, optional override
  lastNotifiedKey: string;
}

export const REMINDER_PREFS_STORAGE_KEY = 'coursedesk-reminder-prefs';
export const DEFAULT_LEAD_MINUTES = 5;
export const LEAD_PRESETS = [5, 10, 15, 30, 60] as const;

export const DEFAULT_REMINDER_PREFS: ReminderPrefs = {
  enabled: true,
  leadMinutes: DEFAULT_LEAD_MINUTES,
  customStartLocal: '',
  lastNotifiedKey: '',
};

export function sanitizeLeadMinutes(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_LEAD_MINUTES;
  return Math.min(1440, Math.max(1, Math.round(value)));
}

export function loadReminderPrefs(): ReminderPrefs {
  try {
    const raw = window.localStorage.getItem(REMINDER_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_REMINDER_PREFS;
    const parsed = JSON.parse(raw) as Partial<ReminderPrefs>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      leadMinutes: sanitizeLeadMinutes(
        typeof parsed.leadMinutes === 'number'
          ? parsed.leadMinutes
          : DEFAULT_LEAD_MINUTES,
      ),
      customStartLocal:
        typeof parsed.customStartLocal === 'string' ? parsed.customStartLocal : '',
      lastNotifiedKey:
        typeof parsed.lastNotifiedKey === 'string' ? parsed.lastNotifiedKey : '',
    };
  } catch {
    return DEFAULT_REMINDER_PREFS;
  }
}

export function saveReminderPrefs(prefs: ReminderPrefs): void {
  try {
    window.localStorage.setItem(REMINDER_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage access errors
  }
}

export type BrowserPermissionState = NotificationPermission | 'unsupported';

export function getBrowserNotificationPermission(): BrowserPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted iframe sandboxes
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function formatCountdown(msRemaining: number): string {
  if (msRemaining <= 0) return 'Starting now';
  const totalSeconds = Math.floor(msRemaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function formatEnrollmentCodes(enrollments: Enrollment[]): string {
  return [...enrollments]
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode))
    .map((c) => c.courseCode)
    .join(', ');
}

export function formatEnrollmentCodesAndNames(enrollments: Enrollment[]): string {
  return [...enrollments]
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode))
    .map((c) => `${c.courseCode} - ${c.courseName}`)
    .join('\n');
}

export function sendBrowserEnrollmentNotification(params: {
  title: string;
  enrollments: Enrollment[];
  onClick?: () => void;
}): boolean {
  if (getBrowserNotificationPermission() !== 'granted') {
    return false;
  }
  const sorted = [...params.enrollments].sort((a, b) =>
    a.courseCode.localeCompare(b.courseCode),
  );
  const codesSummary =
    sorted.length > 0
      ? sorted.map((c) => c.courseCode).join(', ')
      : 'No courses enrolled yet.';
  const body =
    sorted.length > 0
      ? `${sorted.length} ${sorted.length === 1 ? 'course' : 'courses'}: ${codesSummary}\nClick to copy individual course codes.`
      : 'Open CourseDesk to select courses before your window starts.';

  try {
    const notification = new Notification(params.title, {
      body,
      tag: 'coursedesk-enrollment-reminder',
    });
    notification.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus errors in iframe
      }
      params.onClick?.();
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}
