import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  BookmarkCheck,
  TrendingUp,
  Bell,
  CalendarClock,
  IdCard,
  Lock,
  Inbox,
  Sun,
  Moon,
  LogOut,
  ChevronUp,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ViewTab } from '../types/course';
import type { EnrollmentWindowInfo } from '../lib/studentLookup';

interface SidebarProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  enrolledCount: number;
  deptCount: number;
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  isAdmin: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  reminderEnabled: boolean;
  reminderLeadMinutes: number;
  onOpenReminder: () => void;
  onOpenRegisterModal: () => void;
  onOpenAdminLookup: () => void;
  onOpenAdminSubmissions: () => void;
  profileLoading: boolean;
  hasBatch: boolean;
  activeWinInfo: EnrollmentWindowInfo | null;
  activeName: string;
  activeRegn: string;
  activeDept: string;
  activeYear: string;
  onShowTrackCourses?: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  enrolledCount,
  deptCount,
  user,
  authReady,
  signingIn,
  isAdmin,
  theme,
  onToggleTheme,
  onSignIn,
  onSignOut,
  reminderEnabled,
  reminderLeadMinutes,
  onOpenReminder,
  onOpenRegisterModal,
  onOpenAdminLookup,
  onOpenAdminSubmissions,
  profileLoading,
  hasBatch,
  activeWinInfo,
  activeName,
  activeRegn,
  activeDept,
  activeYear,
  onShowTrackCourses,
}: SidebarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const navItems: {
    id: ViewTab;
    label: string;
    icon: typeof BookOpen;
    count?: number;
  }[] = [
    { id: 'catalog', label: 'Course Catalog', icon: BookOpen, count: deptCount },
    { id: 'enrolled', label: 'My Courses', icon: BookmarkCheck, count: enrolledCount },
    { id: 'popular', label: 'Most Enrolled', icon: TrendingUp },
  ];

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Student';
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white dark:bg-[#121715] border-r border-[#E3E6E2] dark:border-[#242B28] select-none">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-[#E3E6E2] dark:border-[#242B28]">
        <button
          type="button"
          onClick={() => onSelectTab('catalog')}
          className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine-700 rounded"
        >
          <span className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 block leading-none">
            CourseDesk
          </span>
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-400" />}
        </button>
      </div>

      {/* Scrollable middle */}
      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6 table-scroll">
        {/* Primary Navigation */}
        <nav aria-label="Primary" className="space-y-1">
          <p className="px-2.5 pb-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Workspace
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-pine-50 text-pine-800 dark:bg-emerald-950/50 dark:text-emerald-300 font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active
                        ? 'text-pine-700 dark:text-emerald-400'
                        : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono tabular-nums text-xs ${
                      active
                        ? 'text-pine-700 dark:text-emerald-300'
                        : 'text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Student Batch Panel */}
        <div className="pt-5 border-t border-[#E3E6E2] dark:border-[#242B28] px-1">
          <p className="px-1.5 pb-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Student Batch
          </p>
          {hasBatch && activeWinInfo ? (
            <div className="px-2.5 py-2 space-y-2">
              <div className="flex items-start gap-2">
                <CalendarClock className="w-4 h-4 text-pine-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {activeName || 'Student'}
                  </p>
                  <p className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
                    {activeRegn}
                  </p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-1">
                    {[activeYear, activeDept].filter(Boolean).join(' · ')}
                  </p>
                  <p className="text-[11px] font-semibold text-pine-700 dark:text-emerald-400 mt-1">
                    {activeWinInfo.batchLabel} ({activeWinInfo.trackShort})
                  </p>
                  {activeWinInfo.isScheduled && (
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 leading-snug">
                      {activeWinInfo.date} · {activeWinInfo.timeSlot}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-col gap-1.5 pt-1">
                {onShowTrackCourses && (
                  <button
                    type="button"
                    onClick={onShowTrackCourses}
                    className="w-full h-8 px-2.5 rounded-md bg-pine-50 hover:bg-pine-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-950/80 text-xs font-semibold text-pine-800 dark:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Show {activeWinInfo.trackShort} Courses
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenRegisterModal}
                  className="w-full h-8 px-2.5 rounded-md border border-[#DCE0DC] dark:border-[#2C3430] hover:bg-zinc-50 dark:hover:bg-zinc-800/60 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Change Register No.
                </button>
              </div>
            </div>
          ) : (
            <div className="px-2.5 py-2 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                <IdCard className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <span>
                  {profileLoading
                    ? 'Checking batch allocation...'
                    : 'Link your Register No. to auto-load your department list and slot.'}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenRegisterModal}
                className="w-full h-9 px-3 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                {activeRegn ? 'Change Register No.' : 'Check My Batch'}
              </button>
            </div>
          )}
        </div>

        {/* Tools */}
        <div className="pt-5 border-t border-[#E3E6E2] dark:border-[#242B28] space-y-1">
          <p className="px-2.5 pb-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Tools
          </p>
          <button
            type="button"
            onClick={onOpenReminder}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
              Reminder
            </span>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400">
              {reminderEnabled ? `${reminderLeadMinutes}m` : 'Off'}
            </span>
          </button>

          {isAdmin && (
            <>
              <p className="px-2.5 pt-4 pb-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Admin
              </p>
              <button
                type="button"
                onClick={onOpenAdminLookup}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-4 h-4 text-pine-700 dark:text-emerald-400" />
                Student Lookup
              </button>
              <button
                type="button"
                onClick={onOpenAdminSubmissions}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Inbox className="w-4 h-4 text-pine-700 dark:text-emerald-400" />
                Submissions
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom account & attribution */}
      <div className="p-3 border-t border-[#E3E6E2] dark:border-[#242B28] space-y-3">
        {!authReady ? (
          <div className="h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800/60" />
        ) : user ? (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-pine-700 text-white text-xs font-semibold inline-flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                )}
                <span className="text-left min-w-0">
                  <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {displayName}
                  </span>
                  {user.email && (
                    <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {user.email}
                    </span>
                  )}
                </span>
              </span>
              <ChevronUp
                className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${
                  menuOpen ? '' : 'rotate-180'
                }`}
              />
            </button>

            {menuOpen && (
              <div className="absolute bottom-full left-0 right-0 mb-2 rounded-xl border border-[#E3E6E2] dark:border-[#2C3430] bg-white dark:bg-[#171D1A] shadow-lg py-1.5 z-40">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-zinc-500" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="w-full min-h-[40px] px-4 py-2 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {signingIn ? 'Signing in...' : 'Sign in with Google'}
          </button>
        )}

        <p className="px-2 text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
          Powered by{' '}
          <a
            href="https://crafthub.ai.studio"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-zinc-700 dark:text-zinc-300 hover:text-pine-700 dark:hover:text-emerald-400 transition-colors"
          >
            Craft Hub
          </a>
        </p>
      </div>
    </aside>
  );
}
