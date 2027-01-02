import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Check,
  Plus,
  Loader2,
  Sun,
  Moon,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  RotateCcw,
  CalendarClock,
  IdCard,
  Bell,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import {
  COURSES,
  COURSE_MAP,
  CATEGORY_TEXT_COLORS,
  formatCategory,
  getCourseCategoryForDept,
  getRestrictedDeptList,
  isCourseEligibleForDept,
  parseRequisiteCodes,
  resolveCurriculumDept,
} from './data/courses';
import { useFirebaseAuth } from './context/FirebaseContext';
import {
  dropCourse,
  enrollInCourse,
  loadStudentProfile,
  subscribeCourseStats,
  subscribeUserEnrollments,
} from './lib/enrollmentService';
import {
  getEnrollmentWindowInfo,
  type StudentAllocation,
} from './lib/studentLookup';
import { TRACK_TEXT_COLORS } from './data/sbcFc';
import type {
  Course,
  CourseStat,
  CurriculumDept,
  Enrollment,
  EnrollmentFilter,
  SortDir,
  SortKey,
  StudentProfile,
  TrackFilter,
  ViewTab,
} from './types/course';
import { Header } from './components/Header';
import { CourseDrawer } from './components/CourseDrawer';
import { MyCoursesView } from './components/MyCoursesView';
import { PopularView } from './components/PopularView';
import { RegisterNumberModal } from './components/RegisterNumberModal';
import { EnrollmentNotificationBar } from './components/EnrollmentNotificationBar';
import { ReminderModal } from './components/ReminderModal';
import { LoadingScreen } from './components/LoadingScreen';
import { AdminStudentLookupModal } from './components/AdminStudentLookupModal';
import { isAdminUser } from './lib/admin';
import {
  formatCountdown,
  getBrowserNotificationPermission,
  loadReminderPrefs,
  saveReminderPrefs,
  sendBrowserEnrollmentNotification,
  type ReminderPrefs,
} from './lib/notifications';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

const THEME_STORAGE_KEY = 'coursedesk-theme';

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

export default function App() {
  const {
    user,
    authReady,
    authError,
    signingIn,
    signInWithGoogle,
    signOutUser,
    clearAuthError,
  } = useFirebaseAuth();

  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [activeTab, setActiveTab] = useState<ViewTab>('catalog');

  // Live Firestore state
  const [statsMap, setStatsMap] = useState<Record<string, CourseStat>>({});
  const [loadingStats, setLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [userEnrollments, setUserEnrollments] = useState<Record<string, Enrollment>>({});
  const [mutatingCodes, setMutatingCodes] = useState<Set<string>>(new Set());

  // Catalog filters & sort
  const [searchQuery, setSearchQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [creditsFilter, setCreditsFilter] = useState<string>('ALL');
  const [enrollmentFilter, setEnrollmentFilter] = useState<EnrollmentFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('enrolled');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  // Student profile & register number / batch lookup modal
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [guestAllocation, setGuestAllocation] = useState<StudentAllocation | null>(null);
  const [regnModalOpen, setRegnModalOpen] = useState(false);
  const autoPromptedUidRef = useRef<string | null>(null);

  // Enrollment reminder notification state (local device prefs)
  const [reminderPrefs, setReminderPrefs] = useState<ReminderPrefs>(loadReminderPrefs);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [notificationBarOpen, setNotificationBarOpen] = useState(false);
  const [notificationBarIsTest, setNotificationBarIsTest] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Initial loading page (waits for auth ready + brief minimum display)
  const [minSplashDone, setMinSplashDone] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setMinSplashDone(true), 850);
    return () => window.clearTimeout(timer);
  }, []);
  const showLoadingScreen = !authReady || !minSplashDone;

  // Drawer, Admin Lookup & Toast
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [adminLookupOpen, setAdminLookupOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: ToastState['tone'] = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3200);
  }, []);

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  // Subscribe to public aggregate enrollment counts for all visitors
  useEffect(() => {
    setLoadingStats(true);
    setStatsError(null);
    const unsubscribe = subscribeCourseStats(
      (nextMap) => {
        setStatsMap(nextMap);
        setLoadingStats(false);
      },
      (err) => {
        setStatsError(err.message);
        setLoadingStats(false);
      },
    );
    return unsubscribe;
  }, []);

  // Subscribe to the signed-in student's private enrollments
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setUserEnrollments({});
      return;
    }
    const unsubscribe = subscribeUserEnrollments(uid, (nextMap) => {
      setUserEnrollments(nextMap);
    });
    return unsubscribe;
  }, [authReady, uid]);

  // Load student profile on sign-in & prompt for Register Number if not yet linked
  useEffect(() => {
    if (!authReady || !uid) {
      setStudentProfile(null);
      setProfileLoading(false);
      autoPromptedUidRef.current = null;
      return;
    }
    let active = true;
    setProfileLoading(true);
    loadStudentProfile(uid)
      .then((profile) => {
        if (!active) return;
        setStudentProfile(profile);
        if (!profile?.rollNumber && autoPromptedUidRef.current !== uid) {
          autoPromptedUidRef.current = uid;
          setRegnModalOpen(true);
        }
      })
      .catch(() => {
        // Error already logged in service
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, uid]);

  // Show auth popup error cleanly
  useEffect(() => {
    if (authError) {
      showToast(authError, 'error');
      clearAuthError();
    }
  }, [authError, showToast, clearAuthError]);

  const enrolledList = useMemo(
    () => Object.values(userEnrollments),
    [userEnrollments],
  );

  // Active student batch & reminder target timestamp
  const activeBatch = studentProfile?.batch || guestAllocation?.batch || '';
  const activeTrack = studentProfile?.termType || guestAllocation?.termType || '';
  const activeYear = studentProfile?.year || guestAllocation?.year || '';
  const activeDept = studentProfile?.department || guestAllocation?.dept || '';
  const activeRegn = studentProfile?.rollNumber || guestAllocation?.regnNo || '';
  const activeName = studentProfile?.studentName || guestAllocation?.name || '';
  const hasBatch = Boolean(activeBatch);
  const curriculumDept: CurriculumDept = resolveCurriculumDept(activeDept);
  const restrictedDept = getRestrictedDeptList(activeDept);

  const deptCourses = useMemo(
    () => COURSES.filter((course) => isCourseEligibleForDept(course, activeDept)),
    [activeDept],
  );

  const deptCodeSet = useMemo(
    () => new Set(deptCourses.map((c) => c.code)),
    [deptCourses],
  );

  const deptCategories = useMemo(
    () =>
      Array.from(
        new Set(deptCourses.map((c) => getCourseCategoryForDept(c, curriculumDept))),
      ).sort(),
    [deptCourses, curriculumDept],
  );

  const deptCreditOptions = useMemo(
    () =>
      Array.from(
        new Set(
          deptCourses
            .filter((c) => c.creditsKnown !== false)
            .map((c) => c.credits),
        ),
      ).sort((a, b) => a - b),
    [deptCourses],
  );

  const activeWinInfo = useMemo(
    () =>
      hasBatch
        ? getEnrollmentWindowInfo(activeBatch, activeTrack, activeYear)
        : null,
    [hasBatch, activeBatch, activeTrack, activeYear],
  );

  const effectiveTargetMs = useMemo(() => {
    if (reminderPrefs.customStartLocal) {
      const parsed = new Date(reminderPrefs.customStartLocal).getTime();
      if (Number.isFinite(parsed)) return parsed;
    }
    if (activeWinInfo?.startIso) {
      const parsed = new Date(activeWinInfo.startIso).getTime();
      if (Number.isFinite(parsed)) return parsed;
    }
    return null;
  }, [reminderPrefs.customStartLocal, activeWinInfo]);

  const effectiveSlotLabel = useMemo(() => {
    if (reminderPrefs.customStartLocal) {
      const parsed = new Date(reminderPrefs.customStartLocal);
      if (Number.isFinite(parsed.getTime())) {
        return parsed.toLocaleString(undefined, {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });
      }
    }
    if (activeWinInfo?.isScheduled) {
      return activeWinInfo.startHeadline;
    }
    return '';
  }, [reminderPrefs.customStartLocal, activeWinInfo]);

  // Keep clock updated for reminder trigger & live countdown
  useEffect(() => {
    const shouldTickFast =
      notificationBarOpen ||
      (reminderPrefs.enabled &&
        effectiveTargetMs !== null &&
        effectiveTargetMs - Date.now() <= 2 * 60 * 60_000);
    if (!notificationBarOpen && (!reminderPrefs.enabled || effectiveTargetMs === null)) {
      return;
    }
    setNowMs(Date.now());
    const intervalMs = shouldTickFast ? 1000 : 15_000;
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [notificationBarOpen, reminderPrefs.enabled, effectiveTargetMs]);

  // Fire customizable pre-enrollment reminder (browser notification + copyable bar)
  useEffect(() => {
    if (!reminderPrefs.enabled || effectiveTargetMs === null) return;
    const msLeft = effectiveTargetMs - nowMs;
    const triggerMs = reminderPrefs.leadMinutes * 60_000;
    const notifyKey = `${effectiveTargetMs}_${reminderPrefs.leadMinutes}`;

    // Trigger when within lead window (and not more than 60 min past start)
    if (msLeft <= triggerMs && msLeft > -60 * 60_000) {
      if (reminderPrefs.lastNotifiedKey === notifyKey) return;

      const updated: ReminderPrefs = {
        ...reminderPrefs,
        lastNotifiedKey: notifyKey,
      };
      setReminderPrefs(updated);
      saveReminderPrefs(updated);

      setNotificationBarIsTest(false);
      setNotificationBarOpen(true);

      const title =
        msLeft > 0
          ? `Course Enrollment starts in ${formatCountdown(msLeft)}`
          : 'Course Enrollment window is open now';
      sendBrowserEnrollmentNotification({
        title,
        enrollments: enrolledList,
        onClick: () => {
          setNotificationBarIsTest(false);
          setNotificationBarOpen(true);
        },
      });
    }
  }, [reminderPrefs, effectiveTargetMs, nowMs, enrolledList]);

  const handleSaveReminderPrefs = useCallback(
    (next: ReminderPrefs) => {
      setReminderPrefs(next);
      saveReminderPrefs(next);
      showToast(
        next.enabled
          ? `Reminder set for ${next.leadMinutes} min before enrollment`
          : 'Enrollment reminder turned off',
        'info',
      );
    },
    [showToast],
  );

  const handleSendTestNotification = useCallback(
    (leadMinutes: number) => {
      setNowMs(Date.now());
      setNotificationBarIsTest(true);
      setNotificationBarOpen(true);

      const perm = getBrowserNotificationPermission();
      const sentOs =
        perm === 'granted'
          ? sendBrowserEnrollmentNotification({
              title: `Test: Enrollment starts in ${leadMinutes} min`,
              enrollments: enrolledList,
              onClick: () => {
                setNotificationBarIsTest(true);
                setNotificationBarOpen(true);
              },
            })
          : false;

      if (sentOs) {
        showToast('Sent browser notification and opened copyable course bar.', 'success');
      } else {
        showToast('Opened copyable course notification bar below the header.', 'info');
      }
    },
    [enrolledList, showToast],
  );

  const activeEnrollments = useMemo(
    () => enrolledList.filter((item) => COURSE_MAP.has(item.courseCode)),
    [enrolledList],
  );

  const removedEnrollments = useMemo(
    () => enrolledList.filter((item) => !COURSE_MAP.has(item.courseCode)),
    [enrolledList],
  );

  const removedNoticeSignature = useMemo(
    () =>
      removedEnrollments
        .map((c) => c.courseCode)
        .sort()
        .join(','),
    [removedEnrollments],
  );

  const notifiedRemovedRef = useRef<string>('');
  useEffect(() => {
    if (!removedNoticeSignature || notifiedRemovedRef.current === removedNoticeSignature) {
      return;
    }
    notifiedRemovedRef.current = removedNoticeSignature;
    const label =
      removedEnrollments.length === 1
        ? `${removedEnrollments[0].courseCode} — ${removedEnrollments[0].courseName}`
        : removedEnrollments.map((c) => c.courseCode).join(', ');
    showToast(`${label} has been removed`, 'error');
  }, [removedNoticeSignature, removedEnrollments, showToast]);

  const myTotalCredits = useMemo(
    () =>
      activeEnrollments.reduce((sum, item) => {
        const course = COURSE_MAP.get(item.courseCode);
        if (!course || course.creditsKnown === false) return sum;
        return sum + course.credits;
      }, 0),
    [activeEnrollments],
  );

  const totalCatalogEnrollments = useMemo(
    () =>
      Object.values(statsMap)
        .filter((item) => deptCodeSet.has(item.courseCode))
        .reduce((sum, item) => sum + item.enrolledCount, 0),
    [statsMap, deptCodeSet],
  );

  const maxEnrolledInCatalog = useMemo(
    () =>
      Object.values(statsMap)
        .filter((item) => deptCodeSet.has(item.courseCode))
        .reduce((max, item) => Math.max(max, item.enrolledCount), 0),
    [statsMap, deptCodeSet],
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    trackFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    creditsFilter !== 'ALL' ||
    enrollmentFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setTrackFilter('ALL');
    setCategoryFilter('ALL');
    setCreditsFilter('ALL');
    setEnrollmentFilter('all');
    setSortKey('code');
    setSortDir('asc');
  };

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = deptCourses.filter((course) => {
      if (q) {
        const matchCode = course.code.toLowerCase().includes(q);
        const matchName = course.name.toLowerCase().includes(q);
        const matchCat = course.category.toLowerCase().includes(q);
        const matchReq = course.req.toLowerCase().includes(q);
        const matchTrack = course.track?.toLowerCase().includes(q) ?? false;
        if (!matchCode && !matchName && !matchCat && !matchReq && !matchTrack) {
          return false;
        }
      }
      if (trackFilter === 'SBC' && course.track !== 'SBC') {
        return false;
      }
      if (trackFilter === 'FC' && course.track !== 'FC') {
        return false;
      }
      if (trackFilter === 'SBC_OR_FC' && !course.track) {
        return false;
      }
      if (categoryFilter !== 'ALL' && getCourseCategoryForDept(course, curriculumDept) !== categoryFilter) {
        return false;
      }
      if (creditsFilter !== 'ALL') {
        if (course.creditsKnown === false || course.credits !== Number(creditsFilter)) {
          return false;
        }
      }
      const enrolled = Boolean(userEnrollments[course.code]);
      const count = statsMap[course.code]?.enrolledCount ?? 0;
      if (enrollmentFilter === 'enrolled' && !enrolled) return false;
      if (enrollmentFilter === 'not_enrolled' && enrolled) return false;
      if (enrollmentFilter === 'has_students' && count === 0) return false;
      return true;
    });

    return list.sort((a, b) => {
      if (sortKey === 'enrolled') {
        const countA = statsMap[a.code]?.enrolledCount ?? 0;
        const countB = statsMap[b.code]?.enrolledCount ?? 0;
        if (countA !== countB) {
          return sortDir === 'asc' ? countA - countB : countB - countA;
        }
        return a.code.localeCompare(b.code);
      }
      if (sortKey === 'credits') {
        const crA = a.creditsKnown === false ? -1 : a.credits;
        const crB = b.creditsKnown === false ? -1 : b.credits;
        if (crA !== crB) {
          return sortDir === 'asc' ? crA - crB : crB - crA;
        }
        return a.code.localeCompare(b.code);
      }
      if (sortKey === 'track') {
        const tA = a.track ?? 'ZZZ';
        const tB = b.track ?? 'ZZZ';
        if (tA !== tB) {
          return sortDir === 'asc' ? tA.localeCompare(tB) : tB.localeCompare(tA);
        }
        return a.code.localeCompare(b.code);
      }
      if (sortKey === 'category') {
        const cA = getCourseCategoryForDept(a, curriculumDept).toLowerCase();
        const cB = getCourseCategoryForDept(b, curriculumDept).toLowerCase();
        if (cA < cB) return sortDir === 'asc' ? -1 : 1;
        if (cA > cB) return sortDir === 'asc' ? 1 : -1;
        return a.code.localeCompare(b.code);
      }
      const valA = a[sortKey].toLowerCase();
      const valB = b[sortKey].toLowerCase();
      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [
    deptCourses,
    searchQuery,
    trackFilter,
    categoryFilter,
    creditsFilter,
    enrollmentFilter,
    curriculumDept,
    sortKey,
    sortDir,
    userEnrollments,
    statsMap,
  ]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'enrolled' || key === 'credits' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
    );
  };

  const handleToggleEnroll = useCallback(
    async (course: Course) => {
      let currentUser = user;
      if (!currentUser) {
        currentUser = await signInWithGoogle();
        if (!currentUser) return;
      }

      const activeUid = currentUser.uid;
      const alreadyEnrolled = Boolean(userEnrollments[course.code]);

      setMutatingCodes((prev) => {
        const next = new Set(prev);
        next.add(course.code);
        return next;
      });

      try {
        if (alreadyEnrolled) {
          await dropCourse(activeUid, course.code);
          showToast(`Dropped ${course.code} — ${course.name}`, 'info');
        } else {
          await enrollInCourse(activeUid, course);
          showToast(`Enrolled in ${course.code} — ${course.name}`, 'success');
        }
      } catch (err) {
        let message = 'Could not update enrollment. Please try again.';
        if (err instanceof Error && err.message.includes('Quota exceeded')) {
          message = 'Daily database quota exceeded. Please try again tomorrow.';
        }
        showToast(message, 'error');
      } finally {
        setMutatingCodes((prev) => {
          const next = new Set(prev);
          next.delete(course.code);
          return next;
        });
      }
    },
    [user, userEnrollments, signInWithGoogle, showToast],
  );

  const handleDropByCode = useCallback(
    async (courseCode: string) => {
      if (!user) return;
      setMutatingCodes((prev) => {
        const next = new Set(prev);
        next.add(courseCode);
        return next;
      });
      try {
        await dropCourse(user.uid, courseCode);
        const name = COURSE_MAP.get(courseCode)?.name ?? courseCode;
        showToast(`Dropped ${courseCode} — ${name}`, 'info');
      } catch {
        showToast('Could not drop course. Please try again.', 'error');
      } finally {
        setMutatingCodes((prev) => {
          const next = new Set(prev);
          next.delete(courseCode);
          return next;
        });
      }
    },
    [user, showToast],
  );

  const handleDropRemovedCourses = useCallback(
    async (courseCodes: string[]) => {
      if (!user || courseCodes.length === 0) return;
      setMutatingCodes((prev) => {
        const next = new Set(prev);
        for (const code of courseCodes) next.add(code);
        return next;
      });
      try {
        for (const code of courseCodes) {
          await dropCourse(user.uid, code);
        }
        showToast(
          `Removed ${courseCodes.length} unavailable ${courseCodes.length === 1 ? 'course' : 'courses'} from your list.`,
          'info',
        );
      } catch {
        showToast('Could not drop all removed courses. Please try again.', 'error');
      } finally {
        setMutatingCodes((prev) => {
          const next = new Set(prev);
          for (const code of courseCodes) next.delete(code);
          return next;
        });
      }
    },
    [user, showToast],
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <LoadingScreen visible={showLoadingScreen} />
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        enrolledCount={enrolledList.length}
        user={user}
        authReady={authReady}
        signingIn={signingIn}
        onSignIn={() => {
          void signInWithGoogle();
        }}
        onSignOut={() => {
          void signOutUser();
        }}
      />

      <EnrollmentNotificationBar
        open={notificationBarOpen}
        isTest={notificationBarIsTest}
        leadMinutes={reminderPrefs.leadMinutes}
        targetMs={effectiveTargetMs}
        nowMs={nowMs}
        slotLabel={effectiveSlotLabel}
        enrollments={enrolledList}
        onDismiss={() => setNotificationBarOpen(false)}
        onOpenSettings={() => setReminderModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Mobile navigation switcher */}
        <div className="no-print sm:hidden mb-5 flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          {(
            [
              { id: 'catalog', label: 'Catalog' },
              {
                id: 'enrolled',
                label: enrolledList.length > 0 ? `My (${enrolledList.length})` : 'My Courses',
              },
              { id: 'popular', label: 'Popular' },
            ] as { id: ViewTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 py-2 px-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Page title & live 4-column summary strip */}
        <section className="no-print mb-6">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                College Course Enrollment
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Select courses from the catalog to shortlist and see live student counts across every subject.
              </p>
              <div
                role="note"
                className="mt-3 inline-flex items-start sm:items-center gap-2 px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 text-xs sm:text-sm font-medium text-amber-900 dark:text-amber-200"
              >
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Enrolling on this website will <strong>not</strong> make any official changes — it is strictly for reference and filtering only. Please enroll officially on MyCamu.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="self-start sm:self-auto inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-4 h-4 text-slate-500" />
                  Dark Mode
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  Light Mode
                </>
              )}
            </button>
          </div>

          <div className="mt-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-200 dark:divide-slate-800">
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Catalog Courses
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {deptCourses.length}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {restrictedDept
                  ? `${restrictedDept} ∩ 204 SBC/FC list`
                  : `Across ${deptCategories.length} categories`}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Enrollments
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {loadingStats ? '—' : totalCatalogEnrollments}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Live across all students
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                My Enrolled Courses
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {user ? activeEnrollments.length : '—'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {user
                  ? removedEnrollments.length > 0
                    ? `${removedEnrollments.length} removed — drop needed`
                    : 'Saved to your account'
                  : 'Sign in to enroll'}
              </p>
            </div>
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                My Credits Selected
              </p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {user ? myTotalCredits : '—'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {user ? 'Combined credit load' : 'Tracks as you enroll'}
              </p>
            </div>
          </div>
          {/* Batch allocation & enrollment window strip */}
          <div className="mt-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-5 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            {hasBatch && activeWinInfo ? (
              <div className="flex items-start gap-3 min-w-0">
                <CalendarClock className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm text-slate-900 dark:text-white flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    {activeName && <span className="font-semibold">{activeName}</span>}
                    {activeRegn && (
                      <span className="font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                        {activeRegn}
                      </span>
                    )}
                    {(activeYear || activeDept) && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {activeYear}
                        {activeYear && activeDept ? ' · ' : ''}
                        {activeDept}
                      </span>
                    )}
                    <span className="text-xs font-bold text-blue-700 dark:text-blue-400">
                      {activeWinInfo.batchLabel} ({activeWinInfo.trackShort})
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {activeWinInfo.isScheduled ? (
                      <>
                        Enrollment starts:{' '}
                        <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                          {activeWinInfo.date}
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {activeWinInfo.timeSlot}
                        </span>
                      </>
                    ) : (
                      <>
                        Enrollment start: {activeWinInfo.startHeadline}. Confirm exact time slot with your department circular.
                      </>
                    )}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3 min-w-0">
                <IdCard className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  {profileLoading
                    ? 'Checking your batch allocation...'
                    : 'Enter your Register Number to see your Even 2026–27 Term-1 batch and when enrollment starts.'}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0">
              {hasBatch && activeWinInfo && (
                <button
                  type="button"
                  onClick={() => {
                    const normalized = activeTrack.trim().toUpperCase();
                    if (normalized === 'SBC') setTrackFilter('SBC');
                    else if (normalized === 'FC') setTrackFilter('FC');
                    else setTrackFilter('SBC_OR_FC');
                    setActiveTab('catalog');
                  }}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/70 text-xs font-semibold text-indigo-700 dark:text-indigo-300 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Show {activeWinInfo.trackShort} Courses
                </button>
              )}
              <button
                type="button"
                onClick={() => setReminderModalOpen(true)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800/80 bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/80 dark:hover:bg-blue-950/70 text-xs font-semibold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                {reminderPrefs.enabled ? `Remind ${reminderPrefs.leadMinutes}m before` : 'Reminder Off'}
              </button>
              {isAdminUser(user) && (
                <button
                  type="button"
                  onClick={() => setAdminLookupOpen(true)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-xs font-semibold text-white dark:text-slate-900 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Student Lookup
                </button>
              )}
              <button
                type="button"
                onClick={() => setRegnModalOpen(true)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                {hasBatch || activeRegn ? 'Change Register No.' : 'Check My Batch'}
              </button>
            </div>
          </div>
        </section>

        {statsError && (
          <div className="mb-5 px-4 py-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-sm text-amber-800 dark:text-amber-300">
            Live enrollment counts are temporarily unavailable. Showing catalog details while reconnecting.
          </div>
        )}

        {removedEnrollments.length > 0 && activeTab !== 'enrolled' && (
          <div
            role="alert"
            className="no-print mb-5 px-4 py-3.5 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  {removedEnrollments.length === 1
                    ? `${removedEnrollments[0].courseCode} — ${removedEnrollments[0].courseName} has been removed`
                    : `${removedEnrollments.map((c) => c.courseCode).join(', ')} has been removed`}
                </p>
                <p className="mt-0.5 text-xs text-red-700/90 dark:text-red-300/80">
                  Only the 204 listed courses are currently available for enrollment.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('enrolled')}
                className="min-h-[34px] px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer whitespace-nowrap"
              >
                View in My Courses
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleDropRemovedCourses(removedEnrollments.map((c) => c.courseCode));
                }}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Drop Removed
              </button>
            </div>
          </div>
        )}

        {activeTab === 'enrolled' ? (
          <MyCoursesView
            user={user}
            curriculumDept={curriculumDept}
            enrollments={enrolledList}
            statsMap={statsMap}
            mutatingCodes={mutatingCodes}
            studentProfile={studentProfile}
            profileLoading={profileLoading}
            onProfileUpdated={(updated) => setStudentProfile(updated)}
            onOpenRegisterModal={() => setRegnModalOpen(true)}
            onSignIn={() => {
              void signInWithGoogle();
            }}
            onBrowseCatalog={() => setActiveTab('catalog')}
            onSelectCourse={(course) => setSelectedCourse(course)}
            onDropCourse={(code) => {
              void handleDropByCode(code);
            }}
            onDropRemovedCourses={(codes) => {
              void handleDropRemovedCourses(codes);
            }}
          />
        ) : activeTab === 'popular' ? (
          <PopularView
            curriculumDept={curriculumDept}
            availableCourses={deptCourses}
            statsMap={statsMap}
            userEnrollments={userEnrollments}
            mutatingCodes={mutatingCodes}
            loadingStats={loadingStats}
            onSelectCourse={(course) => setSelectedCourse(course)}
            onToggleEnroll={(course) => {
              void handleToggleEnroll(course);
            }}
          />
        ) : (
          <div className="space-y-4">
            {/* Search & filter toolbar */}
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-3 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search code, title, SBC/FC..."
                    aria-label="Search courses"
                    className="w-full h-10 pl-9 pr-8 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="md:col-span-2">
                  <select
                    value={trackFilter}
                    onChange={(e) => setTrackFilter(e.target.value as TrackFilter)}
                    aria-label="Filter by SBC or FC type"
                    className="w-full h-10 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 cursor-pointer"
                  >
                    <option value="ALL">All Types ({deptCourses.length})</option>
                    <option value="SBC">SBC Only</option>
                    <option value="FC">FC Only</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filter by category"
                    className="w-full h-10 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 cursor-pointer"
                  >
                    <option value="ALL">All Categories</option>
                    {deptCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {formatCategory(cat)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={creditsFilter}
                    onChange={(e) => setCreditsFilter(e.target.value)}
                    aria-label="Filter by credits"
                    className="w-full h-10 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 cursor-pointer"
                  >
                    <option value="ALL">All Credits</option>
                    {deptCreditOptions.map((credit) => (
                      <option key={credit} value={String(credit)}>
                        {credit} {credit === 1 ? 'Credit' : 'Credits'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <select
                    value={enrollmentFilter}
                    onChange={(e) => setEnrollmentFilter(e.target.value as EnrollmentFilter)}
                    aria-label="Filter by enrollment status"
                    className="w-full h-10 px-3 text-sm rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 cursor-pointer"
                  >
                    <option value="all">All Statuses</option>
                    <option value="has_students">Has Enrollments</option>
                    <option value="enrolled">My Enrolled</option>
                    <option value="not_enrolled">Not Enrolled</option>
                  </select>
                </div>

                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={resetFilters}
                    disabled={!hasActiveFilters && sortKey === 'code' && sortDir === 'asc'}
                    title="Reset filters"
                    className="w-full md:w-auto h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="md:hidden lg:inline">Reset</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-600 dark:text-slate-400">
                  {restrictedDept ? (
                    <>
                      Showing{' '}
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {deptCourses.length} courses
                      </span>{' '}
                      ({restrictedDept} curriculum ∩ 204 SBC/FC list) · Auto-selected from Register No.
                    </>
                  ) : activeDept ? (
                    <>
                      Showing all {deptCourses.length} SBC/FC courses ({activeDept} curriculum sheet not uploaded yet)
                    </>
                  ) : (
                    'Enter your Register No. to auto-load your department’s course list & categories.'
                  )}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  CSE: 63 courses · CSE(CS): 99 courses
                </span>
              </div>
            </section>

            {/* Desktop table */}
            <section className="hidden md:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="table-scroll overflow-x-auto max-h-[68vh]">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800/95 backdrop-blur border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('code')}
                          className="inline-flex items-center gap-1.5 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
                        >
                          Code
                          {renderSortIcon('code')}
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleSort('name')}
                          className="inline-flex items-center gap-1.5 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
                        >
                          Course Title
                          {renderSortIcon('name')}
                        </button>
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('track')}
                          className="inline-flex items-center gap-1.5 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
                        >
                          Type
                          {renderSortIcon('track')}
                        </button>
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('category')}
                          className="inline-flex items-center gap-1.5 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
                        >
                          Category
                          {renderSortIcon('category')}
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('credits')}
                          className="inline-flex items-center justify-end gap-1.5 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
                        >
                          Credits
                          {renderSortIcon('credits')}
                        </button>
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">Requisites</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('enrolled')}
                          className="inline-flex items-center justify-end gap-1.5 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
                        >
                          Enrolled
                          {renderSortIcon('enrolled')}
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {filteredCourses.map((course) => {
                      const count = statsMap[course.code]?.enrolledCount ?? 0;
                      const isEnrolled = Boolean(userEnrollments[course.code]);
                      const isBusy = mutatingCodes.has(course.code);
                      const reqCodes = parseRequisiteCodes(course.req);
                      const fillPct =
                        count > 0 && maxEnrolledInCatalog > 0
                          ? Math.max(8, Math.round((count / maxEnrolledInCatalog) * 100))
                          : 0;

                      return (
                        <tr
                          key={course.code}
                          className={`transition-colors ${
                            isEnrolled
                              ? 'bg-emerald-50/40 dark:bg-emerald-950/15 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/25'
                              : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {course.code}
                          </td>
                          <td className="py-3 px-4 max-w-md">
                            <button
                              type="button"
                              onClick={() => setSelectedCourse(course)}
                              className="text-left font-medium text-slate-900 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer"
                            >
                              {course.name}
                            </button>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-xs font-bold">
                            {course.track ? (
                              <span className={TRACK_TEXT_COLORS[course.track]}>
                                {course.track}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-600 font-normal">
                                —
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                            <span
                              className={
                                CATEGORY_TEXT_COLORS[getCourseCategoryForDept(course, curriculumDept)]
                              }
                            >
                              {course.creditsKnown === false
                                ? '—'
                                : formatCategory(getCourseCategoryForDept(course, curriculumDept))}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {course.creditsKnown === false ? '—' : course.credits}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {reqCodes.length === 0 ? (
                              '—'
                            ) : (
                              <span className="inline-flex items-center gap-1 font-mono">
                                {reqCodes.slice(0, 2).map((code, i) => {
                                  const match = COURSE_MAP.get(code);
                                  return (
                                    <span key={code} className="inline-flex items-center">
                                      {i > 0 && <span className="mr-1 text-slate-300 dark:text-slate-600">,</span>}
                                      {match ? (
                                        <button
                                          type="button"
                                          onClick={() => setSelectedCourse(match)}
                                          className="text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                                        >
                                          {code}
                                        </button>
                                      ) : (
                                        <span>{code}</span>
                                      )}
                                    </span>
                                  );
                                })}
                                {reqCodes.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedCourse(course)}
                                    className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                                  >
                                    +{reqCodes.length - 2}
                                  </button>
                                )}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex flex-col items-end">
                              <span
                                className={`font-mono tabular-nums text-sm font-semibold ${
                                  count > 0
                                    ? 'text-slate-900 dark:text-white'
                                    : 'text-slate-400 dark:text-slate-500'
                                }`}
                              >
                                {loadingStats ? '—' : count}
                              </span>
                              <div className="mt-1 w-14 h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-blue-600 dark:bg-blue-400 transition-all duration-300"
                                  style={{ width: `${fillPct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                void handleToggleEnroll(course);
                              }}
                              className={`min-h-[34px] min-w-[94px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                                isEnrolled
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 dark:hover:bg-emerald-950'
                                  : 'bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white'
                              }`}
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : isEnrolled ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Plus className="w-3.5 h-3.5" />
                              )}
                              {isEnrolled ? 'Enrolled' : 'Enroll'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {filteredCourses.length === 0 && (
                <div className="px-6 py-14 text-center">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    No courses match your current search or filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-3 min-h-[38px] px-4 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Clear Filters
                  </button>
                </div>
              )}

              <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Showing{' '}
                  <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                    {filteredCourses.length}
                  </span>{' '}
                  of {deptCourses.length} courses
                </span>
                <span>Click any course title for requisites and details</span>
              </div>
            </section>

            {/* Mobile card list */}
            <section className="md:hidden space-y-3">
              {filteredCourses.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-6 py-12 text-center">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    No courses match your filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-3 min-h-[40px] px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                filteredCourses.map((course) => {
                  const count = statsMap[course.code]?.enrolledCount ?? 0;
                  const isEnrolled = Boolean(userEnrollments[course.code]);
                  const isBusy = mutatingCodes.has(course.code);

                  return (
                    <div
                      key={course.code}
                      className={`bg-white dark:bg-slate-900 border rounded-xl p-4 ${
                        isEnrolled
                          ? 'border-emerald-300 dark:border-emerald-800'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-slate-600 dark:text-slate-400 inline-flex items-center gap-2">
                          {course.code}
                          {course.track && (
                            <span className={`font-sans font-bold ${TRACK_TEXT_COLORS[course.track]}`}>
                              {course.track}
                            </span>
                          )}
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {course.creditsKnown === false
                            ? '— cr'
                            : `${course.credits} ${course.credits === 1 ? 'cr' : 'crs'}`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedCourse(course)}
                        className="mt-1.5 text-left text-base font-semibold text-slate-900 dark:text-white leading-snug cursor-pointer"
                      >
                        {course.name}
                      </button>
                      <p
                        className={`mt-1 text-xs font-medium ${
                          CATEGORY_TEXT_COLORS[getCourseCategoryForDept(course, curriculumDept)]
                        }`}
                      >
                        {course.creditsKnown === false
                          ? 'Term-1 SBC / FC List'
                          : formatCategory(getCourseCategoryForDept(course, curriculumDept))}
                      </p>
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                            {loadingStats ? '—' : count}
                          </span>{' '}
                          {count === 1 ? 'student enrolled' : 'students enrolled'}
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            void handleToggleEnroll(course);
                          }}
                          className={`min-h-[40px] min-w-[100px] px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                            isEnrolled
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-blue-700 text-white dark:bg-blue-600'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isEnrolled ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          {isEnrolled ? 'Enrolled' : 'Enroll'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          </div>
        )}
      </main>

      <footer className="no-print border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>CourseDesk · College Course Registration</span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
              ·
            </span>
            <span>
              Powered by{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Craft Hub
              </span>{' '}
              (
              <a
                href="https://crafthub.ai.studio"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-blue-700 dark:text-blue-400 hover:underline"
              >
                crafthub.ai.studio
              </a>
              )
            </span>
          </div>
          <span>For reference and filtering only — enroll officially on MyCamu.</span>
        </div>
      </footer>

      <CourseDrawer
        course={selectedCourse}
        curriculumDept={curriculumDept}
        enrolledCount={selectedCourse ? (statsMap[selectedCourse.code]?.enrolledCount ?? 0) : 0}
        isEnrolled={selectedCourse ? Boolean(userEnrollments[selectedCourse.code]) : false}
        isMutating={selectedCourse ? mutatingCodes.has(selectedCourse.code) : false}
        isAdmin={isAdminUser(user)}
        maxEnrolledInCatalog={maxEnrolledInCatalog}
        onClose={() => setSelectedCourse(null)}
        onToggleEnroll={(course) => {
          void handleToggleEnroll(course);
        }}
        onSelectCourse={(course) => setSelectedCourse(course)}
      />

      <RegisterNumberModal
        open={regnModalOpen}
        user={user}
        initialRegnNo={studentProfile?.rollNumber || guestAllocation?.regnNo || ''}
        initialProfile={studentProfile}
        onClose={() => setRegnModalOpen(false)}
        onSaved={(updated) => {
          setStudentProfile(updated);
          setGuestAllocation(null);
          showToast(
            updated.batch
              ? `Saved ${updated.rollNumber} · ${updated.batch} (${updated.termType})`
              : `Saved register number ${updated.rollNumber}`,
            'success',
          );
        }}
        onGuestMatched={(allocation) => {
          setGuestAllocation(allocation);
          showToast(`Found ${allocation.regnNo} · ${allocation.batch}`, 'info');
        }}
        onRequestSignIn={() => {
          void signInWithGoogle();
        }}
      />

      <ReminderModal
        open={reminderModalOpen}
        prefs={reminderPrefs}
        scheduledLabel={activeWinInfo?.isScheduled ? activeWinInfo.startHeadline : null}
        scheduledIso={activeWinInfo?.startIso ?? null}
        enrollments={enrolledList}
        onClose={() => setReminderModalOpen(false)}
        onSavePrefs={handleSaveReminderPrefs}
        onSendTest={handleSendTestNotification}
      />

      {isAdminUser(user) && (
        <AdminStudentLookupModal
          open={adminLookupOpen}
          onClose={() => setAdminLookupOpen(false)}
          onSelectCourse={(course) => setSelectedCourse(course)}
        />
      )}

      {/* Non-blocking status toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border shadow-lg text-sm font-medium flex items-center gap-3 ${
            toast.tone === 'success'
              ? 'bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
              : toast.tone === 'error'
              ? 'bg-white dark:bg-slate-900 border-red-300 dark:border-red-700 text-red-700 dark:text-red-300'
              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
          }`}
        >
          <span className="truncate">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
