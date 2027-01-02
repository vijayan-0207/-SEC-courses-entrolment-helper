import { useState } from 'react';
import {
  ChevronDown,
  Upload,
  IdCard,
  Bell,
  ArrowRight,
  Laptop,
} from 'lucide-react';
import type { ViewTab } from '../types/course';
import { ROUTE_PATHS } from '../lib/routes';

interface HelpViewProps {
  activeDept: string;
  onNavigate: (tab: ViewTab) => void;
  onOpenRegisterModal: () => void;
  onOpenReminder: () => void;
  onOpenUploadModal: () => void;
}

const STEPS = [
  {
    number: '01',
    title: 'Check your batch & department',
    description:
      'Click "Check Batch" and enter your Register Number. CourseDesk automatically shows your enrollment slot, filters the catalog for CSE, CSE(CS), AIDS, or AIML, and hides courses outside your allotted SBC/FC track.',
  },
  {
    number: '02',
    title: 'Search and shortlist courses',
    description:
      'Use the search bar or filters on Course Catalog to narrow by SBC/FC type, category, or credits. Click "Enroll" to add a course to your personal reference list.',
  },
  {
    number: '03',
    title: 'Save teacher or slot notes',
    description:
      'Open My Courses and click "Add note" beneath any course to save your preferred teacher, class slot, or reminder. You can edit or clear it anytime.',
  },
  {
    number: '04',
    title: 'Export and enroll on MyCamu',
    description:
      'Download your shortlist as a PDF or CSV (with your notes included) and set a reminder. When your slot opens, submit your final choices on MyCamu.',
  },
];

const FAQS = [
  {
    question: 'Does enrolling here register me officially?',
    answer:
      'No. CourseDesk is strictly a planning and reference tool. It helps you shortlist courses, check live student demand, and save notes before your slot opens. You must still enroll officially on MyCamu.',
  },
  {
    question: 'Can I manually switch between CSE, CSE(CS), AIDS, and AIML?',
    answer:
      'No. To avoid mistakes, your curriculum list, course categories, and allotted SBC/FC track are automatically selected based on your Register Number.',
  },
  {
    question: 'My department is not CSE, CSE(CS), AIDS, or AIML. What should I do?',
    answer:
      'Right now all 204 SBC/FC courses (filtered to your allotted SBC or FC track) are shown for other departments. Please double-check your eligible courses in MyCamu under Curriculum, and help us add your department by uploading your course list from a laptop below.',
  },
  {
    question: 'Where can I write down my preferred teacher for each course?',
    answer:
      'Go to My Courses and click "Add note (teacher / slot)" below any shortlisted course title, or click a course title to open its details panel and save your note there. Notes are private to your account.',
  },
  {
    question: 'Can I view my shortlist on another phone or laptop?',
    answer:
      'Yes. Sign in with the same Google account and your shortlisted courses, notes, and register number will sync automatically.',
  },
  {
    question: 'How do enrollment reminders work?',
    answer:
      'Click "Reminder" to pick how many minutes before your batch opens you want a heads-up. When it triggers, CourseDesk shows a quick copyable bar with your shortlisted course codes.',
  },
];

export function HelpView({
  activeDept,
  onNavigate,
  onOpenRegisterModal,
  onOpenReminder,
  onOpenUploadModal,
}: HelpViewProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, tab: ViewTab) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(tab);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-10 animate-settle">
      <header className="pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
          How to use CourseDesk
        </h1>
        <p className="mt-3 text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Everything you need to shortlist your Term-1 courses quickly and avoid confusion during registration.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenRegisterModal}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <IdCard className="w-4 h-4" />
            Check My Batch
          </button>
          <button
            type="button"
            onClick={onOpenReminder}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#12181C] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-sm font-medium text-zinc-800 dark:text-zinc-200 inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Bell className="w-4 h-4 text-zinc-500" />
            Set Reminder
          </button>
        </div>
      </header>

      {/* 4-step visual guide */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
          Quick 4-step walkthrough
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#12181C] p-5 space-y-2"
            >
              <span className="font-mono text-xs font-semibold text-pine-700 dark:text-emerald-400">
                Step {step.number}
              </span>
              <h3 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
                {step.title}
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Share department curriculum list */}
      <section className="rounded-xl border border-pine-200 dark:border-emerald-900/70 bg-pine-50/60 dark:bg-emerald-950/25 p-5 sm:p-6 space-y-3">
        <div className="flex items-start gap-3">
          <Laptop className="w-5 h-5 text-pine-700 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
              Help add your department&apos;s course list
            </h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
              If your department isn&apos;t auto-filtered yet, open MyCamu on a <strong>laptop</strong> and follow:
            </p>
            <p className="font-mono text-xs sm:text-sm font-medium text-pine-900 dark:text-emerald-200 bg-white/80 dark:bg-[#0B0F12]/60 border border-pine-200/80 dark:border-emerald-900/60 rounded-lg px-3 py-2 inline-block">
              Menu → Enrollment → Curriculum → Copy all courses
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenUploadModal}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                {activeDept ? `Upload / Paste ${activeDept} List` : 'Upload / Paste Department List'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ accordion */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
          Common questions
        </h2>
        <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#12181C] overflow-hidden">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.question}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
                >
                  <span className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.question}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="px-5 pb-4 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {item.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Ready to shortlist your courses?
        </p>
        <a
          href={ROUTE_PATHS.catalog}
          onClick={(e) => handleLink(e, 'catalog')}
          className="text-sm font-semibold text-pine-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          Go to Course Catalog
          <ArrowRight className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}
