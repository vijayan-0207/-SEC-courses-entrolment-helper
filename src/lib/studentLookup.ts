export interface StudentAllocation {
  year: string;
  regnNo: string;
  name: string;
  dept: string;
  batch: string;
  termType: string;
}

export interface EnrollmentWindowInfo {
  batchLabel: string;
  trackShort: string;
  trackDescription: string;
  date: string | null;
  timeSlot: string | null;
  startIso: string | null;
  isScheduled: boolean;
  startHeadline: string;
  startDetail: string;
  isBatch1: boolean;
}

interface BatchScheduleEntry {
  dateLabel: string;
  dateLong: string;
  timeSlot: string;
  startIso: string;
}

// Schedule provided by the college enrollment timetable image (IST +05:30)
const ENROLLMENT_SCHEDULE: Record<string, Record<string, BatchScheduleEntry>> = {
  'I Year': {
    'Batch-1': {
      dateLabel: '03-01-2027',
      dateLong: '3 Jan 2027',
      timeSlot: '9:00 AM to 12:00 PM',
      startIso: '2027-01-03T09:00:00+05:30',
    },
    'Batch-2': {
      dateLabel: '03-01-2027',
      dateLong: '3 Jan 2027',
      timeSlot: '1:00 PM to 4:00 PM',
      startIso: '2027-01-03T13:00:00+05:30',
    },
  },
};

type StudentTuple = [string, string, string, string, string, string];

let directoryPromise: Promise<Map<string, StudentAllocation>> | null = null;

async function loadDirectory(): Promise<Map<string, StudentAllocation>> {
  if (!directoryPromise) {
    directoryPromise = fetch('/data/students.json')
      .then((res) => {
        if (!res.ok) {
          throw new Error('Could not load student batch list.');
        }
        return res.json() as Promise<StudentTuple[]>;
      })
      .then((rows) => {
        const map = new Map<string, StudentAllocation>();
        for (const row of rows) {
          if (!Array.isArray(row) || row.length < 6) continue;
          const [year, regnNo, name, dept, batch, termType] = row;
          const key = regnNo.trim().toUpperCase();
          if (!key) continue;
          map.set(key, {
            year: year.trim(),
            regnNo: key,
            name: name.trim(),
            dept: dept.trim(),
            batch: batch.trim(),
            termType: termType.trim(),
          });
        }
        return map;
      })
      .catch((err) => {
        // Reset cache so transient failures can retry
        directoryPromise = null;
        throw err;
      });
  }
  return directoryPromise;
}

export function normalizeRegnNo(input: string): string {
  return input.trim().replace(/\s+/g, '').toUpperCase();
}

export async function lookupStudentByRegnNo(
  rawRegnNo: string,
): Promise<StudentAllocation | null> {
  const key = normalizeRegnNo(rawRegnNo);
  if (!key) return null;
  const map = await loadDirectory();
  return map.get(key) ?? null;
}

export async function getDirectoryCount(): Promise<number> {
  const map = await loadDirectory();
  return map.size;
}

export function getTrackDescription(termType: string): string {
  const normalized = termType.trim().toUpperCase();
  if (normalized === 'SBC & FC') {
    return 'Skill Based & Foundation Courses (SBC & FC)';
  }
  if (normalized === 'SBC') {
    return 'Skill Based Courses (SBC)';
  }
  if (normalized === 'FC') {
    return 'Foundation Courses (FC)';
  }
  return termType.trim() || 'Term-1 Allocation';
}

/**
 * Returns the student's batch/track summary and enrollment window.
 * I Year dates/times come from the provided college timetable; other years
 * remain marked as pending until their schedule is shared.
 */
export function getEnrollmentWindowInfo(
  batch: string,
  termType: string,
  year?: string,
): EnrollmentWindowInfo {
  const cleanYear = year?.trim() || '';
  const cleanBatch = batch.trim() || 'Unassigned';
  const cleanTrack = termType.trim() || '—';
  const isBatch1 = cleanBatch.toLowerCase().includes('1');
  const yearPrefix = cleanYear ? `${cleanYear} · ` : '';

  const scheduleEntry =
    ENROLLMENT_SCHEDULE[cleanYear]?.[cleanBatch] ?? null;

  if (scheduleEntry) {
    return {
      batchLabel: cleanBatch,
      trackShort: cleanTrack,
      trackDescription: getTrackDescription(cleanTrack),
      date: scheduleEntry.dateLabel,
      timeSlot: scheduleEntry.timeSlot,
      startIso: scheduleEntry.startIso,
      isScheduled: true,
      startHeadline: `${scheduleEntry.dateLabel} · ${scheduleEntry.timeSlot}`,
      startDetail: `Enrollment for ${yearPrefix}${cleanBatch} (${cleanTrack}) is scheduled on ${scheduleEntry.dateLong} (${scheduleEntry.dateLabel}) from ${scheduleEntry.timeSlot}.`,
      isBatch1,
    };
  }

  return {
    batchLabel: cleanBatch,
    trackShort: cleanTrack,
    trackDescription: getTrackDescription(cleanTrack),
    date: null,
    timeSlot: null,
    startIso: null,
    isScheduled: false,
    startHeadline: `${cleanBatch} enrollment slot — exact date pending official circular`,
    startDetail: `The Even 2026–27 Term-1 batch list places you in ${yearPrefix}${cleanBatch} (${cleanTrack}). Only the I Year schedule has been added so far — please check your department circular for when your ${yearPrefix}${cleanBatch} window opens.`,
    isBatch1,
  };
}
