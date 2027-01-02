import { useEffect, useRef, useState } from 'react';
import {
  LogOut,
  ChevronDown,
  Sun,
  Moon,
  Menu,
  X,
  Lock,
  Inbox,
  Bell,
  IdCard,
  TrendingUp,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ViewTab } from '../types/course';
import { ROUTE_PATHS } from '../lib/routes';

interface HeaderProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  enrolledCount: number;
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  isAdmin: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenRegisterModal: () => void;
  onOpenReminder: () => void;
  onOpenAdminLookup: () => void;
  onOpenAdminSubmissions: () => void;
}

const PRIMARY_NAV: { id: ViewTab; label: string }[] = [
  { id: 'catalog', label: 'Course Catalog' },
  { id: 'enrolled', label: 'My Courses' },
  { id: 'about', label: 'About' },
  { id: 'help', label: 'Help' },
];

export function Header({
  activeTab,
  onSelectTab,
  enrolledCount,
  user,
  authReady,
  signingIn,
  isAdmin,
  theme,
  onToggleTheme,
  onSignIn,
  onSignOut,
  onOpenRegisterModal,
  onOpenReminder,
  onOpenAdminLookup,
  onOpenAdminSubmissions,
}: HeaderProps) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    }
    if (accountMenuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [accountMenuOpen]);

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    tab: ViewTab,
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    onSelectTab(tab);
  };

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Student';
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="no-print sticky top-0 z-30 bg-white/92 dark:bg-[#0B0F12]/92 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80">
      <div className="max-w-6xl mx-auto h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href={ROUTE_PATHS.catalog}
          onClick={(e) => handleLinkClick(e, 'catalog')}
          className="font-display text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine-700 rounded"
        >
          CourseDesk
        </a>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium h-full"
        >
          {PRIMARY_NAV.map((item) => {
            const isActive =
              activeTab === item.id ||
              (item.id === 'catalog' && activeTab === 'popular');
            return (
              <a
                key={item.id}
                href={ROUTE_PATHS[item.id]}
                onClick={(e) => handleLinkClick(e, item.id)}
                aria-current={activeTab === item.id ? 'page' : undefined}
                className={`relative h-full inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-zinc-950 dark:text-white font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'enrolled' && enrolledCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-pine-700 dark:text-emerald-400">
                    ({enrolledCount})
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-pine-700 dark:bg-emerald-400"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Single compact primary action / account menu */}
        <div className="flex items-center gap-2 shrink-0">
          {!authReady ? (
            <div className="h-9 w-20 rounded-lg bg-zinc-100 dark:bg-zinc-800/70" />
          ) : user ? (
            <div className="relative" ref={accountMenuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-label="Account menu"
                className="inline-flex items-center gap-2 h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#12181C] hover:bg-zinc-50 dark:hover:bg-zinc-800/70 text-xs font-medium text-zinc-900 dark:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-pine-700 text-white text-[10px] font-semibold inline-flex items-center justify-center shrink-0">
                    {initials}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[110px] truncate">{displayName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#12181C] shadow-xl py-1.5 z-50">
                  <div className="px-3.5 py-2.5 border-b border-zinc-100 dark:border-zinc-800">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {displayName}
                    </p>
                    {user.email && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {user.email}
                      </p>
                    )}
                  </div>

                  <div className="py-1 border-b border-zinc-100 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenRegisterModal();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <IdCard className="w-3.5 h-3.5 text-zinc-500" />
                      My Register Number
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenReminder();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Bell className="w-3.5 h-3.5 text-zinc-500" />
                      Enrollment Reminder
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onToggleTheme();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      {theme === 'light' ? (
                        <>
                          <Moon className="w-3.5 h-3.5 text-zinc-500" />
                          Dark mode
                        </>
                      ) : (
                        <>
                          <Sun className="w-3.5 h-3.5 text-amber-400" />
                          Light mode
                        </>
                      )}
                    </button>
                  </div>

                  {isAdmin && (
                    <div className="py-1 border-b border-zinc-100 dark:border-zinc-800">
                      <p className="px-3.5 pt-1.5 pb-1 text-[11px] font-medium text-zinc-400">
                        Admin tools
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenAdminLookup();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-pine-800 dark:text-emerald-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        Student Lookup
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenAdminSubmissions();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-pine-800 dark:text-emerald-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Inbox className="w-3.5 h-3.5" />
                        Curriculum Submissions
                      </button>
                    </div>
                  )}

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onSignOut();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800/70 inline-flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 text-zinc-500" />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="h-9 px-4 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {signingIn ? 'Signing in...' : 'Sign in'}
            </button>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden h-9 w-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#12181C] flex items-center justify-center text-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Clean mobile dropdown menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0F1418] px-4 py-3 space-y-1 shadow-lg">
          {PRIMARY_NAV.map((item) => {
            const active = activeTab === item.id;
            return (
              <a
                key={item.id}
                href={ROUTE_PATHS[item.id]}
                onClick={(e) => handleLinkClick(e, item.id)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-pine-50 text-pine-800 dark:bg-emerald-950/50 dark:text-emerald-300 font-semibold'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'enrolled' && enrolledCount > 0 && (
                  <span className="font-mono text-xs tabular-nums">{enrolledCount}</span>
                )}
              </a>
            );
          })}

          <a
            href={ROUTE_PATHS.popular}
            onClick={(e) => handleLinkClick(e, 'popular')}
            className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              activeTab === 'popular'
                ? 'bg-pine-50 text-pine-800 dark:bg-emerald-950/50 dark:text-emerald-300 font-semibold'
                : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-zinc-400" />
            Most Enrolled
          </a>

          <div className="pt-2 mt-2 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenRegisterModal();
              }}
              className="h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <IdCard className="w-3.5 h-3.5" />
              Check Batch
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onToggleTheme();
              }}
              className="h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  Dark mode
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  Light mode
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
