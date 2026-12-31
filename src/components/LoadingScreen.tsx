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
    const timer = window.setTimeout(() => setRendered(false), 320);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!rendered) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading CourseDesk"
      className={`no-print fixed inset-0 z-[100] flex flex-col items-center justify-between bg-slate-50 dark:bg-slate-950 px-6 py-10 transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Top spacer to keep main loader centered */}
      <div className="h-6" aria-hidden="true" />

      {/* Center brand mark & loading indicator */}
      <div className="flex flex-col items-center text-center">
        <div className="w-14 h-14 rounded-2xl bg-blue-700 dark:bg-blue-600 text-white flex items-center justify-center shadow-sm">
          <GraduationCap className="w-7 h-7" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          CourseDesk
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          College Course Enrollment
        </p>

        <div className="mt-7 inline-flex items-center gap-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-blue-700 dark:text-blue-400" />
          <span>Loading courses &amp; live enrollments...</span>
        </div>
      </div>

      {/* Bottom Craft Hub credit */}
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-xs font-semibold tracking-wide uppercase text-slate-500 dark:text-slate-400">
          Powered by{' '}
          <span className="text-slate-900 dark:text-white">Craft Hub</span>
        </p>
        <a
          href="https://crafthub.ai.studio"
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-xs text-blue-700 dark:text-blue-400 hover:underline"
        >
          crafthub.ai.studio
        </a>
      </div>
    </div>
  );
}
