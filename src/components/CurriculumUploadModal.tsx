import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  X,
  Upload,
  FileText,
  Laptop,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  LogIn,
} from 'lucide-react';
import {
  MAX_SUBMISSION_CONTENT_LEN,
  MAX_SUBMISSION_COURSES,
  submitCurriculumList,
} from '../lib/enrollmentService';

interface CurriculumUploadModalProps {
  open: boolean;
  user: User | null;
  defaultDepartment: string;
  rollNumber: string;
  studentName: string;
  onClose: () => void;
  onRequestSignIn: () => void;
  onSubmitted: (department: string, courseCount: number) => void;
}

const KNOWN_DEPARTMENTS = [
  'AGRI',
  'AIDS',
  'AIML',
  'BME',
  'CHEM',
  'CIVIL',
  'CSE(IOT)',
  'EEE',
  'ECE',
  'IT',
  'MECH',
];

const COURSE_CODE_RE = /\b\d{2}[A-Z]{2,4}\d{3}[A-Z]?\b/i;

function detectCourseRowCount(raw: string): number {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return 0;

  let codeMatches = 0;
  let structuredLines = 0;

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (
      (lower.includes('course code') && lower.includes('course name')) ||
      (lower.includes('subject code') && lower.includes('credits'))
    ) {
      continue;
    }
    if (COURSE_CODE_RE.test(line)) {
      codeMatches += 1;
    } else if (line.includes('\t') || line.split(',').length >= 3) {
      structuredLines += 1;
    }
  }

  const detected = codeMatches > 0 ? codeMatches : structuredLines;
  return Math.min(MAX_SUBMISSION_COURSES, detected);
}

export function CurriculumUploadModal({
  open,
  user,
  defaultDepartment,
  rollNumber,
  studentName,
  onClose,
  onRequestSignIn,
  onSubmitted,
}: CurriculumUploadModalProps) {
  const [department, setDepartment] = useState(defaultDepartment);
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedSummary, setSubmittedSummary] = useState<{
    department: string;
    courseCount: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setDepartment((prev) => defaultDepartment || prev);
    setError(null);
    setSubmittedSummary(null);
  }, [open, defaultDepartment]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const detectedCourses = useMemo(() => detectCourseRowCount(content), [content]);
  const isOverLimit = content.length > MAX_SUBMISSION_CONTENT_LEN;

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 1_000_000) {
      setError('File is too large. Please upload a plain text, CSV, or TSV file under 1 MB.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      if (!text.trim()) {
        setError('That file appears to be empty.');
        return;
      }
      setContent(text.slice(0, MAX_SUBMISSION_CONTENT_LEN));
      setFileName(file.name);
      if (text.length > MAX_SUBMISSION_CONTENT_LEN) {
        setError(
          `Content exceeded ${MAX_SUBMISSION_CONTENT_LEN.toLocaleString()} characters and was trimmed.`,
        );
      }
    };
    reader.onerror = () => {
      setError('Could not read that file. Try pasting the copied table directly.');
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!user) {
      onRequestSignIn();
      return;
    }

    const trimmedDept = department.trim().toUpperCase();
    if (!trimmedDept) {
      setError('Please enter or select your department.');
      return;
    }

    const trimmedContent = content.trim();
    if (trimmedContent.length < 10) {
      setError('Paste or upload your department course list from MyCamu first.');
      return;
    }

    if (detectedCourses < 1) {
      setError(
        'No course rows detected. Make sure you copied the full table from MyCamu → Curriculum.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitCurriculumList({
        userId: user.uid,
        department: trimmedDept,
        rollNumber,
        studentName: studentName || user.displayName || '',
        courseCount: detectedCourses,
        content: trimmedContent,
      });
      setSubmittedSummary({
        department: result.department,
        courseCount: result.courseCount,
      });
      onSubmitted(result.department, result.courseCount);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw.includes('Quota exceeded')) {
        setError('Daily database quota exceeded. Please try again tomorrow.');
      } else if (raw.includes('permission') || raw.includes('Permission')) {
        setError('Please sign in with a verified Google account to submit your curriculum list.');
      } else {
        setError(raw || 'Could not submit your course list. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setContent('');
    setFileName(null);
    setError(null);
    setSubmittedSummary(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px]"
      onClick={handleResetAndClose}
      role="dialog"
      aria-modal="true"
      aria-label="Upload department curriculum course list"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-[#141917] border border-[#E3E6E2] dark:border-[#242B28] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-settle"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E3E6E2] dark:border-[#242B28] flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <Upload className="w-4 h-4 text-pine-700 dark:text-emerald-400 shrink-0" />
              Upload Department Curriculum List
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Help us add your department&apos;s exact course filter so everyone in your branch sees the right subjects.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close upload modal"
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 table-scroll">
          {submittedSummary ? (
            <div className="py-8 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-pine-700 dark:text-emerald-400 mx-auto" />
              <div className="space-y-1">
                <h3 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
                  Submitted for {submittedSummary.department}
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                  We saved your curriculum list ({submittedSummary.courseCount} detected{' '}
                  {submittedSummary.courseCount === 1 ? 'course' : 'courses'}) for review. Once verified, filtering for{' '}
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {submittedSummary.department}
                  </span>{' '}
                  will be updated.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="h-10 px-5 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                void handleSubmit(e);
              }}
              className="space-y-4"
            >
              <div className="px-4 py-3 rounded-xl border border-pine-200 dark:border-emerald-900/60 bg-pine-50/70 dark:bg-emerald-950/25 text-xs text-zinc-900 dark:text-zinc-100 flex items-start gap-2.5">
                <Laptop className="w-4 h-4 text-pine-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold">Use a laptop for best results</p>
                  <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    Open MyCamu →{' '}
                    <span className="font-mono font-semibold">
                      Menu → Enrollment → Curriculum → Copy all courses
                    </span>
                    , then paste below (or upload a saved <span className="font-mono">.txt</span> /{' '}
                    <span className="font-mono">.csv</span> / <span className="font-mono">.tsv</span> file).
                  </p>
                </div>
              </div>

              {!user && (
                <div className="px-4 py-3 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs text-amber-950 dark:text-amber-100">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                    Sign in with Google to submit your department&apos;s curriculum list.
                  </span>
                  <button
                    type="button"
                    onClick={onRequestSignIn}
                    className="self-start sm:self-auto h-8 px-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    Sign In
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="upload-dept"
                    className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Department
                  </label>
                  <input
                    id="upload-dept"
                    list="known-depts"
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. AIDS, ECE, IT, MECH"
                    required
                    className="w-full h-10 px-3 text-sm rounded-lg bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700"
                  />
                  <datalist id="known-depts">
                    {KNOWN_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Upload file (optional)
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.csv,.tsv,text/plain,text/csv,text/tab-separated-values"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-10 px-3 rounded-lg border border-dashed border-zinc-300 dark:border-zinc-600 bg-[#F7F8F7] dark:bg-[#0E1311] hover:bg-zinc-100 dark:hover:bg-zinc-800/70 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-zinc-500 shrink-0" />
                    <span className="truncate">
                      {fileName ? fileName : 'Choose .txt, .csv, or .tsv file'}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="upload-content"
                    className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    Paste copied curriculum table
                  </label>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {detectedCourses > 0 ? (
                      <span className="text-pine-700 dark:text-emerald-400 font-semibold">
                        {detectedCourses} {detectedCourses === 1 ? 'course' : 'courses'} detected
                      </span>
                    ) : (
                      '0 courses detected'
                    )}
                    {' · '}
                    {content.length.toLocaleString()} / {MAX_SUBMISSION_CONTENT_LEN.toLocaleString()} chars
                  </span>
                </div>
                <textarea
                  id="upload-content"
                  value={content}
                  onChange={(e) => {
                    setContent(e.target.value);
                    if (fileName) setFileName(null);
                  }}
                  rows={9}
                  placeholder={
                    'Paste directly from MyCamu → Enrollment → Curriculum...\nExample:\n19AI301\tPython Programming\tCORE\t3\n19CS305\tComputer Architecture\tPC\t3'
                  }
                  className="w-full p-3 text-xs font-mono leading-relaxed rounded-lg bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700 resize-y"
                />
                {isOverLimit && (
                  <p className="mt-1 text-xs text-amber-800 dark:text-amber-400">
                    Text will be truncated to {MAX_SUBMISSION_CONTENT_LEN.toLocaleString()} characters when submitted.
                  </p>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <div className="pt-3 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 border-t border-[#EBEEEA] dark:border-[#202623]">
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {rollNumber
                    ? `Submitting as ${rollNumber}`
                    : 'Only visible to you and the CourseDesk admin.'}
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="h-10 px-4 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-10 px-4 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Submitting...
                      </>
                    ) : user ? (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        Submit Curriculum List
                      </>
                    ) : (
                      <>
                        <LogIn className="w-3.5 h-3.5" />
                        Sign In to Submit
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
