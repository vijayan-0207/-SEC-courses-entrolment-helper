import { AlertTriangle, ArrowRight, ShieldCheck, Filter, ExternalLink } from 'lucide-react';
import type { ViewTab } from '../types/course';
import { ROUTE_PATHS } from '../lib/routes';

interface AboutViewProps {
  onNavigate: (tab: ViewTab) => void;
}

export function AboutView({ onNavigate }: AboutViewProps) {
  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, tab: ViewTab) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(tab);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-10 animate-settle">
      <header className="pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
          About CourseDesk
        </h1>
        <p className="mt-3 text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
          CourseDesk is a simple planning helper for Even 2026–27 Term-1 enrollment. It lets you check your batch slot, shortlist courses, save preferred teacher notes, and see what courses other students are picking — all before registration opens.
        </p>
      </header>

      <section className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/30 p-5 flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-100">
            Reference and filtering only
          </h2>
          <p className="text-sm text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
            Adding or dropping a course on CourseDesk does <strong>not</strong> make any official change to your college enrollment. Always confirm and submit your final subjects on <strong>MyCamu</strong>.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-pine-700 dark:text-emerald-400" />
          <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
            How department filtering works
          </h2>
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Your curriculum list is selected automatically from your Register Number so you cannot accidentally browse the wrong department&apos;s category rules. If your batch is allotted only <strong>SBC</strong>, FC courses are automatically hidden — and if allotted only <strong>FC</strong>, SBC courses are hidden.
        </p>

        <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-[#12181C]">
          <table className="w-full text-left text-sm border-collapse">
            <thead className="bg-zinc-50 dark:bg-[#171E23] border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
              <tr>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Courses Shown</th>
                <th className="py-3 px-4">How It Is Filtered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-zinc-700 dark:text-zinc-300">
              <tr>
                <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-100">CSE</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">63</td>
                <td className="py-3 px-4">CSE curriculum matched with the 204 SBC/FC list</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-100">CSE(CS)</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">99</td>
                <td className="py-3 px-4">CSE(CS) curriculum matched with the 204 SBC/FC list</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-100">AIDS</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">105</td>
                <td className="py-3 px-4">AIDS curriculum matched with the 204 SBC/FC list</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-100">AIML</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">103</td>
                <td className="py-3 px-4">AIML curriculum matched with the 204 SBC/FC list</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-semibold text-zinc-900 dark:text-zinc-100">Other departments</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">204</td>
                <td className="py-3 px-4">
                  Full SBC/FC list shown. Verify against MyCamu → Curriculum or share your list on the Help page.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-pine-700 dark:text-emerald-400" />
          <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
            Privacy &amp; data
          </h2>
        </div>
        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
          You can browse the full course catalog without signing in. When you sign in with Google, your shortlisted courses, personal teacher/slot notes, and linked register number are saved privately to your account. Other students only see anonymous total counts per course.
        </p>
      </section>

      <section className="pt-6 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="text-sm text-zinc-600 dark:text-zinc-400">
          Built and powered by{' '}
          <a
            href="https://crafthub.ai.studio"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-pine-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
          >
            Craft Hub
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={ROUTE_PATHS.help}
            onClick={(e) => handleLink(e, 'help')}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center transition-colors"
          >
            Read the Guide
          </a>
          <a
            href={ROUTE_PATHS.catalog}
            onClick={(e) => handleLink(e, 'catalog')}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            Open Course Catalog
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </section>
    </div>
  );
}
