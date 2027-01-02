import { useCallback, useEffect, useState } from 'react';
import {
  X,
  Lock,
  Loader2,
  RefreshCw,
  Copy,
  Check,
  Download,
  Trash2,
  Eye,
  EyeOff,
} from 'lucide-react';
import type { CurriculumSubmission } from '../types/course';
import {
  deleteCurriculumSubmission,
  fetchCurriculumSubmissions,
} from '../lib/enrollmentService';
import { copyTextToClipboard } from '../lib/notifications';

interface AdminSubmissionsModalProps {
  open: boolean;
  onClose: () => void;
}

function formatSubmittedAt(date: Date | null): string {
  if (!date) return '—';
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function sanitizeFileSlug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'curriculum';
}

export function AdminSubmissionsModal({ open, onClose }: AdminSubmissionsModalProps) {
  const [items, setItems] = useState<CurriculumSubmission[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCurriculumSubmissions();
      setItems(data);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (raw.includes('Quota exceeded')) {
        setError('Daily database quota exceeded. Try again tomorrow.');
      } else {
        setError('Could not load curriculum submissions. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void loadSubmissions();
  }, [open, loadSubmissions]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async (item: CurriculumSubmission) => {
    const ok = await copyTextToClipboard(item.content);
    if (ok) {
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleDownload = (item: CurriculumSubmission) => {
    const blob = new Blob([item.content], { type: 'text/tab-separated-values;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeFileSlug(item.department)}-curriculum.tsv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDelete = async (item: CurriculumSubmission) => {
    setDeletingId(item.id);
    setError(null);
    try {
      await deleteCurriculumSubmission(item.id);
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      if (expandedId === item.id) setExpandedId(null);
    } catch {
      setError('Could not delete that submission. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Admin curriculum submissions"
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] bg-white dark:bg-[#141917] border border-[#E3E6E2] dark:border-[#242B28] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-settle"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#E3E6E2] dark:border-[#242B28] flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
              <Lock className="w-4 h-4 text-pine-700 dark:text-emerald-400 shrink-0" />
              Curriculum Submissions
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Admin view · Only visible to you. Review, copy, download, or delete uploaded department lists.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                void loadSubmissions();
              }}
              aria-label="Refresh submissions"
              className="h-9 px-3 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close submissions viewer"
              className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-4 table-scroll">
          {error && (
            <div
              role="alert"
              className="px-4 py-3 rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {loading && items.length === 0 ? (
            <div className="py-12 flex items-center justify-center gap-2.5 text-sm text-zinc-500 dark:text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin text-pine-700 dark:text-emerald-400" />
              Loading submissions...
            </div>
          ) : items.length === 0 && !error ? (
            <div className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No curriculum lists have been submitted yet.
            </div>
          ) : (
            items.map((item) => {
              const isExpanded = expandedId === item.id;
              const isDeleting = deletingId === item.id;

              return (
                <div
                  key={item.id}
                  className="border border-[#E3E6E2] dark:border-[#242B28] rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3.5 bg-[#F8F9F8] dark:bg-[#19201D] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-zinc-900 dark:text-zinc-100 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-pine-700 dark:text-emerald-400">
                          {item.department}
                        </span>
                        <span className="font-normal text-zinc-400 dark:text-zinc-500">·</span>
                        <span>{item.studentName || 'Student'}</span>
                        {item.rollNumber && (
                          <span className="font-mono text-xs font-normal text-zinc-600 dark:text-zinc-400">
                            {item.rollNumber}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-200">
                          {item.courseCount}
                        </span>{' '}
                        {item.courseCount === 1 ? 'course' : 'courses'} · {formatSubmittedAt(item.submittedAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : item.id)}
                        className="h-8 px-2.5 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        {isExpanded ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {isExpanded ? 'Hide' : 'Preview'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void handleCopy(item);
                        }}
                        className="h-8 px-2.5 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-pine-700 dark:text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        className="h-8 px-2.5 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        .tsv
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => {
                          void handleDelete(item);
                        }}
                        aria-label={`Delete ${item.department} submission`}
                        className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900/70 bg-white dark:bg-[#141917] hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium text-red-700 dark:text-red-400 inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        Delete
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <pre className="p-4 max-h-72 overflow-auto text-[11px] font-mono leading-relaxed text-zinc-800 dark:text-zinc-200 bg-white dark:bg-[#0E1311] border-t border-[#E3E6E2] dark:border-[#242B28] whitespace-pre table-scroll">
                      {item.content}
                    </pre>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
