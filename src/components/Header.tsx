import { useState, useRef, useEffect } from 'react';
import { LogOut, ChevronDown, Sun, Moon } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ViewTab } from '../types/course';

interface HeaderProps {
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  activeDept: string;
}

const TAB_LABELS: Record<ViewTab, string> = {
  catalog: 'Course Catalog',
  enrolled: 'My Courses',
  popular: 'Most Enrolled',
};

export function Header({
  activeTab,
  onSelectTab,
  user,
  authReady,
  signingIn,
  theme,
  onToggleTheme,
  onSignIn,
  onSignOut,
  activeDept,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuOpen]);

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Student';
  const initials = displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="no-print sticky top-0 z-30 bg-[#F5F6F4]/92 dark:bg-[#0C100F]/92 backdrop-blur-md border-b border-[#E3E6E2] dark:border-[#242B28]">
      <div className="h-14 lg:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
        {/* Mobile wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('catalog')}
          className="lg:hidden font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          CourseDesk
        </button>

        {/* Desktop breadcrumb */}
        <div className="hidden lg:flex items-center gap-2 text-sm min-w-0">
          <span className="text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
            Even 2026–27 Term-1
          </span>
          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
            /
          </span>
          <span className="font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
            {TAB_LABELS[activeTab]}
          </span>
          {activeDept && (
            <>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                /
              </span>
              <span className="font-mono text-xs font-medium text-pine-700 dark:text-emerald-400 whitespace-nowrap">
                {activeDept}
              </span>
            </>
          )}
        </div>

        {/* Right zone */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="lg:hidden h-9 w-9 rounded-lg flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-400" />}
          </button>

          {!authReady ? (
            <div className="h-9 w-20 rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70" />
          ) : user ? (
            <div className="relative lg:hidden" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 h-9 px-2.5 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-white dark:bg-[#141917] text-xs font-medium text-zinc-900 dark:text-zinc-100 cursor-pointer whitespace-nowrap shrink-0"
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
                <span className="max-w-[96px] truncate">{displayName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E3E6E2] dark:border-[#2C3430] bg-white dark:bg-[#141917] shadow-lg py-1.5 z-40">
                  <div className="px-3.5 py-2 border-b border-[#E3E6E2] dark:border-[#242B28]">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {displayName}
                    </p>
                    {user.email && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                        {user.email}
                      </p>
                    )}
                  </div>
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
              className="lg:hidden h-9 px-3.5 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:text-zinc-950 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {signingIn ? 'Signing in...' : 'Sign in'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
