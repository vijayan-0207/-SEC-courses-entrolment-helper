import { useEffect, useRef, useState } from 'react';
import {
  X,
  Search,
  Loader2,
  CalendarClock,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  LogIn,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { StudentProfile } from '../types/course';
import {
  getEnrollmentWindowInfo,
  lookupStudentByRegnNo,
  normalizeRegnNo,
  type StudentAllocation,
} from '../lib/studentLookup';
import { saveStudentProfile, MAX_ROLL_NUMBER_LEN } from '../lib/enrollmentService';

interface RegisterNumberModalProps {
  open: boolean;
  user: User | null;
  initialRegnNo?: string;
  initialProfile: StudentProfile | null;
  onClose: () => void;
  onSaved: (profile: StudentProfile) => void;
  onGuestMatched: (allocation: StudentAllocation) => void;
  onRequestSignIn: () => void;
}

export function RegisterNumberModal({
  open,
  user,
  initialRegnNo = '',
  initialProfile,
  onClose,
  onSaved,
  onGuestMatched,
  onRequestSignIn,
}: RegisterNumberModalProps) {
  const [regnInput, setRegnInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [matched, setMatched] = useState<StudentAllocation | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const seed = initialRegnNo || initialProfile?.rollNumber || '';
    setRegnInput(seed);
    setLookupError(null);
    setSaveError(null);
    setMatched(null);
    setHasSearched(false);

    if (seed.trim()) {
      setLookingUp(true);
      lookupStudentByRegnNo(seed)
        .then((res) => {
          if (res) {
            setMatched(res);
          }
          setHasSearched(true);
        })
        .catch(() => {
          setLookupError('Could not load the batch allocation list right now.');
        })
        .finally(() => {
          setLookingUp(false);
        });
    }

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, initialRegnNo, initialProfile?.rollNumber]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = normalizeRegnNo(regnInput);
    setSaveError(null);
    if (!cleaned) {
      setLookupError('Please enter your college register number.');
      setMatched(null);
      setHasSearched(false);
      return;
    }

    setLookingUp(true);
    setLookupError(null);
    setHasSearched(true);
    try {
      const found = await lookupStudentByRegnNo(cleaned);
      setMatched(found);
      if (!found) {
        setLookupError(
          `No record found for "${cleaned}" in the Even 2026–27 Term-1 batch list. Double-check your register number.`,
        );
      }
    } catch {
      setLookupError('Could not load the batch allocation list. Please try again.');
      setMatched(null);
    } finally {
      setLookingUp(false);
    }
  };

  const handleConfirm = async () => {
    if (!matched) return;

    if (!user) {
      onGuestMatched(matched);
      onClose();
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const updated = await saveStudentProfile(user.uid, {
        rollNumber: matched.regnNo,
        studentName: matched.name,
        department: matched.dept,
        semester: initialProfile?.semester || 'Even 2026-27 Term-1',
        year: matched.year,
        batch: matched.batch,
        termType: matched.termType,
      });
      onSaved(updated);
      onClose();
    } catch {
      setSaveError('Could not save your register number. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveManual = async () => {
    const cleaned = normalizeRegnNo(regnInput);
    if (!user || !cleaned) return;
    setSaving(true);
    setSaveError(null);
    try {
      const updated = await saveStudentProfile(user.uid, {
        rollNumber: cleaned,
        studentName: initialProfile?.studentName || user.displayName || '',
        department: initialProfile?.department || '',
        semester: initialProfile?.semester || 'Even 2026-27 Term-1',
        year: initialProfile?.year || '',
        batch: initialProfile?.batch || '',
        termType: initialProfile?.termType || '',
      });
      onSaved(updated);
      onClose();
    } catch {
      setSaveError('Could not save your register number. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const windowInfo = matched
    ? getEnrollmentWindowInfo(matched.batch, matched.termType, matched.year)
    : null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="regn-modal-title"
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
              id="regn-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {user ? 'Enter Your Register Number' : 'Check Your Batch & Slot'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Look up your Even 2026–27 Term-1 batch allocation and enrollment window.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">
          <form onSubmit={(e) => void handleLookup(e)} className="space-y-2">
            <label
              htmlFor="modal-regn-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              College Register Number
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={inputRef}
                  id="modal-regn-input"
                  type="text"
                  maxLength={MAX_ROLL_NUMBER_LEN}
                  value={regnInput}
                  onChange={(e) => {
                    setRegnInput(e.target.value);
                    if (lookupError) setLookupError(null);
                    if (matched && normalizeRegnNo(e.target.value) !== matched.regnNo) {
                      setMatched(null);
                      setHasSearched(false);
                    }
                  }}
                  placeholder="e.g. 212226030001"
                  className="w-full h-11 pl-9 pr-3 text-sm font-mono rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                />
              </div>
              <button
                type="submit"
                disabled={lookingUp || !regnInput.trim()}
                className="h-11 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {lookingUp ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  'Check Batch'
                )}
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Searches 4,379 records from the Even 2026–27 Term-1 batch allocation sheet.
            </p>
          </form>

          {lookupError && (
            <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 flex items-start gap-2.5 text-xs sm:text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p>{lookupError}</p>
                {user && hasSearched && regnInput.trim() && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveManual()}
                    className="text-xs font-semibold underline hover:no-underline cursor-pointer disabled:opacity-60"
                  >
                    Save &quot;{normalizeRegnNo(regnInput)}&quot; anyway without batch match
                  </button>
                )}
              </div>
            </div>
          )}

          {matched && windowInfo && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-semibold uppercase tracking-wide">
                    Student Found
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  {matched.regnNo}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div className="col-span-2">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Student Name
                  </p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {matched.name}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Year &amp; Department
                  </p>
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {matched.year} · {matched.dept}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Assigned Batch
                  </p>
                  <p className="font-bold text-blue-700 dark:text-blue-400">
                    {windowInfo.batchLabel}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Term-1 Course Track
                  </p>
                  <p className="font-medium text-slate-900 dark:text-slate-100">
                    {windowInfo.trackDescription}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-emerald-200/80 dark:border-emerald-800/70 flex items-start gap-2.5">
                <CalendarClock className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {windowInfo.isScheduled ? (
                      <>
                        Enrollment Window:{' '}
                        <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400">
                          {windowInfo.date}
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-400">
                          ·
                        </span>
                        <span className="text-blue-700 dark:text-blue-400">
                          {windowInfo.timeSlot}
                        </span>
                      </>
                    ) : (
                      <>When enrollment starts: {windowInfo.startHeadline}</>
                    )}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {windowInfo.startDetail}
                  </p>
                </div>
              </div>
            </div>
          )}

          {saveError && (
            <p className="text-xs text-red-600 dark:text-red-400">{saveError}</p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-end gap-2.5">
          {!user && matched && (
            <button
              type="button"
              onClick={() => {
                onGuestMatched(matched);
                onRequestSignIn();
              }}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign in &amp; Save
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-medium transition-colors cursor-pointer"
          >
            {user ? 'Skip for now' : 'Close'}
          </button>
          <button
            type="button"
            disabled={!matched || saving}
            onClick={() => void handleConfirm()}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserCheck className="w-4 h-4" />
            )}
            {user ? 'Confirm & Save' : 'Use This Batch'}
          </button>
        </div>
      </div>
    </div>
  );
}
