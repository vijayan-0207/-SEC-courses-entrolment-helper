import { useEffect, useState } from 'react';
import { GraduationCap, Loader2 } from 'lucide-react';

interface LoadingScreenProps {
  visible: boolean;
}

export function LoadingScreen({ visible }: LoadingScreenProps) {
  const [rendered, setRendered] = useState(visible);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      return;
    }
    const timer = window.setTimeout(() => setRendered(false), 300);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!rendered) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading CourseDesk"
      className={`no-print fixed inset-0 z-[100] flex flex-col items-center justify-between bg-[#F5F6F4] dark:bg-[#0C100F] px-6 py-10 transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <div className="h-6" aria-hidden="true" />

      <div className="flex flex-col items-center text-center">
        <div className="w-14 h-14 rounded-2xl bg-pine-700 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center">
          <GraduationCap className="w-7 h-7" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          CourseDesk
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Even 2026–27 Term-1 Enrollment Planner
        </p>

        <div className="mt-7 inline-flex items-center gap-2.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-pine-700 dark:text-emerald-400" />
          <span>Loading courses &amp; live counts...</span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Powered by{' '}
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">Craft Hub</span>
        </p>
        <a
          href="https://crafthub.ai.studio"
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-xs text-pine-700 dark:text-emerald-400 hover:underline"
        >
          crafthub.ai.studio
        </a>
      </div>
    </div>
  );
}
