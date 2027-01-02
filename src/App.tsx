import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Check,
  Plus,
  Loader2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  X,
  RotateCcw,
  CalendarClock,
  IdCard,
  Bell,
  AlertTriangle,
  Upload,
  SlidersHorizontal,
} from 'lucide-react';
import {
  COURSES,
  COURSE_MAP,
  CATEGORY_TEXT_COLORS,
  formatCategory,
  getCourseCategoryForDept,
  getRestrictedDeptList,
  getRestrictedTrack,
  isCourseEligibleForDept,
  isCourseEligibleForTrack,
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
  updateEnrollmentNote,
} from './lib/enrollmentService';
import {
  getEnrollmentWindowInfo,
  type StudentAllocation,
} from './lib/studentLookup';
import {
  getInitialTabFromLocation,
  navigateToTab,
  parseRoutePath,
  ROUTE_PATHS,
  ROUTE_TITLES,
} from './lib/routes';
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
import { AboutView } from './components/AboutView';
import { HelpView } from './components/HelpView';
import { RegisterNumberModal } from './components/RegisterNumberModal';
import { EnrollmentNotificationBar } from './components/EnrollmentNotificationBar';
import { ReminderModal } from './components/ReminderModal';
import { LoadingScreen } from './components/LoadingScreen';
import { AdminStudentLookupModal } from './components/AdminStudentLookupModal';
import { AdminSubmissionsModal } from './components/AdminSubmissionsModal';
import { CurriculumUploadModal } from './components/CurriculumUploadModal';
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
  const [activeTab, setActiveTabState] = useState<ViewTab>(getInitialTabFromLocation);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Sync URL cleanly on initial load & browser back/forward
  useEffect(() => {
    const initial = parseRoutePath(window.location.pathname);
    if (initial.needsCanonicalRedirect) {
      navigateToTab(initial.tab, true);
    }
    setActiveTabState(initial.tab);

    const onPopState = () => {
      const next = parseRoutePath(window.location.pathname);
      setActiveTabState(next.tab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keep page <title> aligned with the active route
  useEffect(() => {
    document.title = ROUTE_TITLES[activeTab];
  }, [activeTab]);

  const setActiveTab = useCallback((tab: ViewTab) => {
    setActiveTabState(tab);
    navigateToTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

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

  // Initial loading screen
  const [minSplashDone, setMinSplashDone] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setMinSplashDone(true), 700);
    return () => window.clearTimeout(timer);
  }, []);
  const showLoadingScreen = !authReady || !minSplashDone;

  // Drawer, Admin Modals, Upload & Toast
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [adminLookupOpen, setAdminLookupOpen] = useState(false);
  const [adminSubmissionsOpen, setAdminSubmissionsOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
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

  // Subscribe to public aggregate enrollment counts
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

  // Subscribe to signed-in student's private enrollments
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

  // Load student profile on sign-in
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

  // Active student batch & dept auto-selection
  const activeBatch = studentProfile?.batch || guestAllocation?.batch || '';
  const activeTrack = studentProfile?.termType || guestAllocation?.termType || '';
  const activeYear = studentProfile?.year || guestAllocation?.year || '';
  const activeDept = studentProfile?.department || guestAllocation?.dept || '';
  const activeRegn = studentProfile?.rollNumber || guestAllocation?.regnNo || '';
  const activeName = studentProfile?.studentName || guestAllocation?.name || '';
  const hasBatch = Boolean(activeBatch);
  const curriculumDept: CurriculumDept = resolveCurriculumDept(activeDept);
  const restrictedDept = getRestrictedDeptList(activeDept);
  const restrictedTrack = getRestrictedTrack(activeTrack);

  useEffect(() => {
    if (restrictedTrack) {
      setTrackFilter('ALL');
    }
  }, [restrictedTrack]);

  const deptCourses = useMemo(
    () =>
      COURSES.filter(
        (course) =>
          isCourseEligibleForDept(course, activeDept) &&
          isCourseEligibleForTrack(course, activeTrack),
      ),
    [activeDept, activeTrack],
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

  // Reminder clock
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

  useEffect(() => {
    if (!reminderPrefs.enabled || effectiveTargetMs === null) return;
    const msLeft = effectiveTargetMs - nowMs;
    const triggerMs = reminderPrefs.leadMinutes * 60_000;
    const notifyKey = `${effectiveTargetMs}_${reminderPrefs.leadMinutes}`;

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

  const activeFilterCount =
    (trackFilter !== 'ALL' ? 1 : 0) +
    (categoryFilter !== 'ALL' ? 1 : 0) +
    (creditsFilter !== 'ALL' ? 1 : 0) +
    (enrollmentFilter !== 'all' ? 1 : 0);

  const hasActiveFilters = searchQuery.trim() !== '' || activeFilterCount > 0;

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
      if (trackFilter === 'SBC' && course.track !== 'SBC') return false;
      if (trackFilter === 'FC' && course.track !== 'FC') return false;
      if (trackFilter === 'SBC_OR_FC' && !course.track) return false;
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
      return <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-pine-700 dark:text-emerald-400" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-pine-700 dark:text-emerald-400" />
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

  const handleUpdateEnrollmentNote = useCallback(
    async (courseCode: string, note: string) => {
      if (!user) return;
      try {
        const saved = await updateEnrollmentNote(user.uid, courseCode, note);
        showToast(
          saved
            ? `Saved note for ${courseCode}`
            : `Cleared note for ${courseCode}`,
          'success',
        );
      } catch (err) {
        let message = 'Could not save note. Please try again.';
        if (err instanceof Error && err.message.includes('Quota exceeded')) {
          message = 'Daily database quota exceeded. Please try again tomorrow.';
        }
        showToast(message, 'error');
        throw err;
      }
    },
    [user, showToast],
  );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const handleShowTrackCourses = useCallback(() => {
    if (restrictedTrack) {
      setTrackFilter('ALL');
      setActiveTab('catalog');
      return;
    }
    const normalized = activeTrack.trim().toUpperCase();
    if (normalized === 'SBC') setTrackFilter('SBC');
    else if (normalized === 'FC') setTrackFilter('FC');
    else setTrackFilter('SBC_OR_FC');
    setActiveTab('catalog');
  }, [activeTrack, restrictedTrack, setActiveTab]);

  const handleFooterNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    tab: ViewTab,
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    setActiveTab(tab);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] dark:bg-[#0B0F12] text-zinc-900 dark:text-zinc-100 flex flex-col">
      <LoadingScreen visible={showLoadingScreen} />

      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        enrolledCount={enrolledList.length}
        user={user}
        authReady={authReady}
        signingIn={signingIn}
        isAdmin={isAdminUser(user)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSignIn={() => {
          void signInWithGoogle();
        }}
        onSignOut={() => {
          void signOutUser();
        }}
        onOpenRegisterModal={() => setRegnModalOpen(true)}
        onOpenReminder={() => setReminderModalOpen(true)}
        onOpenAdminLookup={() => setAdminLookupOpen(true)}
        onOpenAdminSubmissions={() => setAdminSubmissionsOpen(true)}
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

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-10">
        {activeTab === 'about' ? (
          <AboutView onNavigate={setActiveTab} />
        ) : activeTab === 'help' ? (
          <HelpView
            activeDept={activeDept}
            onNavigate={setActiveTab}
            onOpenRegisterModal={() => setRegnModalOpen(true)}
            onOpenReminder={() => setReminderModalOpen(true)}
            onOpenUploadModal={() => setUploadModalOpen(true)}
          />
        ) : activeTab === 'enrolled' ? (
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
            onUpdateNote={handleUpdateEnrollmentNote}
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
            onBackToCatalog={() => setActiveTab('catalog')}
          />
        ) : (
          <div className="space-y-6 animate-settle">
            {/* Simple, welcoming hero split */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center">
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
                  Course Catalog
                </h1>
                <p className="mt-2 text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-xl leading-relaxed">
                  Shortlist your Even 2026–27 Term-1 courses, see what classmates are choosing, and save teacher notes before registration opens.
                </p>
                <p className="mt-3 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    For reference and filtering only — always enroll officially on{' '}
                    <strong className="font-semibold">MyCamu</strong>.
                  </span>
                </p>
              </div>

              {/* Right: Clear single-purpose Student Batch card */}
              <div className="lg:col-span-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#12181C] p-5 flex flex-col justify-between gap-4">
                {hasBatch && activeWinInfo ? (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-pine-700 dark:text-emerald-400">
                          {restrictedDept
                            ? `${restrictedDept}${restrictedTrack ? ` · ${restrictedTrack} only` : ''} list auto-loaded`
                            : `${activeDept} · ${
                                restrictedTrack
                                  ? `${deptCourses.length} ${restrictedTrack} courses`
                                  : 'Full 204 list'
                              }`}
                        </p>
                        <h2 className="mt-1 font-display text-lg font-bold text-zinc-900 dark:text-zinc-50 truncate">
                          {activeName || 'Student'}
                        </h2>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                          {activeRegn}
                          {activeYear ? ` · ${activeYear}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 text-right">
                        <span className="block text-xs font-bold text-zinc-900 dark:text-zinc-100">
                          {activeWinInfo.batchLabel}
                        </span>
                        <span className="block text-[11px] font-medium text-pine-700 dark:text-emerald-400">
                          {activeWinInfo.trackShort}
                        </span>
                      </span>
                    </div>

                    <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                        <CalendarClock className="w-3.5 h-3.5 text-pine-700 dark:text-emerald-400 shrink-0" />
                        {activeWinInfo.isScheduled
                          ? `${activeWinInfo.date} · ${activeWinInfo.timeSlot}`
                          : activeWinInfo.startHeadline}
                      </span>
                      <div className="flex items-center gap-3 shrink-0">
                        {restrictedTrack ? (
                          <span className="font-medium text-pine-700 dark:text-emerald-400 whitespace-nowrap">
                            {restrictedTrack === 'SBC' ? 'FC hidden' : 'SBC hidden'}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={handleShowTrackCourses}
                            className="font-semibold text-pine-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                          >
                            {activeWinInfo.trackShort} only
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReminderModalOpen(true)}
                          className="inline-flex items-center gap-1 font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          {reminderPrefs.enabled ? `${reminderPrefs.leadMinutes}m` : 'Remind'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRegnModalOpen(true)}
                          className="font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
                        >
                          Change
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <IdCard className="w-5 h-5 text-pine-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                          {profileLoading ? 'Checking your batch...' : 'Find your batch & eligible courses'}
                        </h2>
                        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          Enter your Register Number to automatically filter courses for CSE, CSE(CS), AIDS, or AIML and match your allotted SBC/FC track.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRegnModalOpen(true)}
                        className="flex-1 min-h-[40px] px-4 py-2 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Enter Register Number
                      </button>
                      <button
                        type="button"
                        onClick={() => setReminderModalOpen(true)}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        Reminder
                      </button>
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Clean quiet summary row */}
            <section className="py-4 border-y border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-y-3 gap-x-6">
              <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
                <div>
                  <span className="font-mono text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {deptCourses.length}
                  </span>
                  <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                    courses available
                  </span>
                </div>
                <div>
                  <span className="font-mono text-xl font-bold tabular-nums text-pine-700 dark:text-emerald-400">
                    {loadingStats ? '—' : totalCatalogEnrollments}
                  </span>
                  <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                    total student picks
                  </span>
                </div>
                {user && (
                  <>
                    <div>
                      <span className="font-mono text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                        {activeEnrollments.length}
                      </span>
                      <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                        in my list
                      </span>
                    </div>
                    <div>
                      <span className="font-mono text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                        {myTotalCredits}
                      </span>
                      <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                        credits selected
                      </span>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('popular')}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-pine-700 dark:text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
              >
                See most enrolled
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </section>

            {/* Non-CSE/CSE(CS) friendly notice */}
            {activeDept && !restrictedDept && (
              <div
                role="note"
                className="px-4 py-3.5 rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/30 text-xs sm:text-sm text-amber-950 dark:text-amber-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <p className="leading-relaxed">
                  <strong>{activeDept} isn&apos;t filtered yet.</strong> Verify your courses in{' '}
                  <strong>MyCamu → Curriculum</strong>. On a laptop, copy all courses from{' '}
                  <span className="font-mono text-xs">Menu → Enrollment → Curriculum</span> to help us add your department.
                </p>
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(true)}
                  className="self-start sm:self-center min-h-[38px] px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload {activeDept} List
                </button>
              </div>
            )}

            {statsError && (
              <div className="px-4 py-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-sm text-amber-800 dark:text-amber-300">
                Live enrollment counts are temporarily unavailable. Showing catalog details while reconnecting.
              </div>
            )}

            {removedEnrollments.length > 0 && (
              <div
                role="alert"
                className="px-4 py-3.5 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/80 dark:bg-red-950/30 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <p className="text-sm text-red-800 dark:text-red-300">
                  <strong>
                    {removedEnrollments.map((c) => c.courseCode).join(', ')}
                  </strong>{' '}
                  {removedEnrollments.length === 1 ? 'has been removed' : 'have been removed'} from the 204-course catalog.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void handleDropRemovedCourses(removedEnrollments.map((c) => c.courseCode));
                  }}
                  className="self-start sm:self-auto min-h-[36px] px-3.5 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  Drop Removed ({removedEnrollments.length})
                </button>
              </div>
            )}

            {/* Simple Search & Collapsible Mobile Filters */}
            <section className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by course code or title (e.g. 19CS404, Python)..."
                    aria-label="Search courses"
                    className="w-full h-11 pl-10 pr-9 text-sm rounded-xl bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pine-700/20 focus:border-pine-700 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((prev) => !prev)}
                  className={`md:hidden h-11 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    mobileFiltersOpen || activeFilterCount > 0
                      ? 'border-pine-300 dark:border-emerald-700 bg-pine-50 dark:bg-emerald-950/50 text-pine-800 dark:text-emerald-300'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#12181C] text-zinc-700 dark:text-zinc-200'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                </button>
              </div>

              <div
                className={`${
                  mobileFiltersOpen ? 'grid' : 'hidden md:grid'
                } grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-2.5 items-center`}
              >
                <div className="md:col-span-3">
                  <select
                    value={restrictedTrack ? 'ALL' : trackFilter}
                    onChange={(e) => setTrackFilter(e.target.value as TrackFilter)}
                    disabled={Boolean(restrictedTrack)}
                    aria-label="Filter by SBC or FC type"
                    className="w-full h-10 px-3 text-xs sm:text-sm rounded-lg bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-pine-700/20 focus:border-pine-700 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
                  >
                    {restrictedTrack ? (
                      <option value="ALL">
                        {restrictedTrack} only ({deptCourses.length})
                      </option>
                    ) : (
                      <>
                        <option value="ALL">All types ({deptCourses.length})</option>
                        <option value="SBC">SBC only</option>
                        <option value="FC">FC only</option>
                      </>
                    )}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    aria-label="Filter by category"
                    className="w-full h-10 px-3 text-xs sm:text-sm rounded-lg bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-pine-700/20 focus:border-pine-700 cursor-pointer"
                  >
                    <option value="ALL">All categories</option>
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
                    className="w-full h-10 px-3 text-xs sm:text-sm rounded-lg bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-pine-700/20 focus:border-pine-700 cursor-pointer"
                  >
                    <option value="ALL">All credits</option>
                    {deptCreditOptions.map((credit) => (
                      <option key={credit} value={String(credit)}>
                        {credit} {credit === 1 ? 'credit' : 'credits'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <select
                    value={enrollmentFilter}
                    onChange={(e) => setEnrollmentFilter(e.target.value as EnrollmentFilter)}
                    aria-label="Filter by enrollment status"
                    className="w-full h-10 px-3 text-xs sm:text-sm rounded-lg bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-pine-700/20 focus:border-pine-700 cursor-pointer"
                  >
                    <option value="all">All statuses</option>
                    <option value="has_students">Has students</option>
                    <option value="enrolled">In my list</option>
                    <option value="not_enrolled">Not in my list</option>
                  </select>
                </div>

                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={resetFilters}
                    disabled={!hasActiveFilters && sortKey === 'code' && sortDir === 'asc'}
                    title="Reset filters"
                    className="w-full md:w-auto h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#12181C] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="md:hidden">Reset</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Desktop table */}
            <section className="hidden md:block bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
              <div className="table-scroll overflow-x-auto max-h-[68vh]">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-zinc-50/95 dark:bg-[#171E23]/95 backdrop-blur border-b border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    <tr>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('code')}
                          className="inline-flex items-center gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Code
                          {renderSortIcon('code')}
                        </button>
                      </th>
                      <th className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => handleSort('name')}
                          className="inline-flex items-center gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Course Title
                          {renderSortIcon('name')}
                        </button>
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('track')}
                          className="inline-flex items-center gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Type
                          {renderSortIcon('track')}
                        </button>
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('category')}
                          className="inline-flex items-center gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Category
                          {renderSortIcon('category')}
                        </button>
                      </th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('credits')}
                          className="inline-flex items-center justify-end gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Credits
                          {renderSortIcon('credits')}
                        </button>
                      </th>
                      <th className="py-3.5 px-4 whitespace-nowrap">Requisites</th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('enrolled')}
                          className="inline-flex items-center justify-end gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Students
                          {renderSortIcon('enrolled')}
                        </button>
                      </th>
                      <th className="py-3.5 px-4 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-sm">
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
                              ? 'bg-pine-50/55 dark:bg-emerald-950/20 hover:bg-pine-50 dark:hover:bg-emerald-950/30'
                              : 'hover:bg-zinc-50/80 dark:hover:bg-[#171E23]'
                          }`}
                        >
                          <td className="py-3.5 px-4 font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {course.code}
                          </td>
                          <td className="py-3.5 px-4 max-w-md">
                            <button
                              type="button"
                              onClick={() => setSelectedCourse(course)}
                              className="text-left font-medium text-zinc-900 dark:text-zinc-100 hover:text-pine-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                            >
                              {course.name}
                            </button>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-xs font-bold">
                            {course.track ? (
                              <span className={TRACK_TEXT_COLORS[course.track]}>
                                {course.track}
                              </span>
                            ) : (
                              <span className="text-zinc-400 dark:text-zinc-600 font-normal">
                                —
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium">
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
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                            {course.creditsKnown === false ? '—' : course.credits}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                            {reqCodes.length === 0 ? (
                              '—'
                            ) : (
                              <span className="inline-flex items-center gap-1 font-mono">
                                {reqCodes.slice(0, 2).map((code, i) => {
                                  const match = COURSE_MAP.get(code);
                                  return (
                                    <span key={code} className="inline-flex items-center">
                                      {i > 0 && <span className="mr-1 text-zinc-300 dark:text-zinc-600">,</span>}
                                      {match ? (
                                        <button
                                          type="button"
                                          onClick={() => setSelectedCourse(match)}
                                          className="text-pine-700 dark:text-emerald-400 hover:underline cursor-pointer"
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
                                    className="text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                                  >
                                    +{reqCodes.length - 2}
                                  </button>
                                )}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex flex-col items-end">
                              <span
                                className={`font-mono tabular-nums text-sm font-semibold ${
                                  count > 0
                                    ? 'text-zinc-900 dark:text-zinc-100'
                                    : 'text-zinc-400 dark:text-zinc-500'
                                }`}
                              >
                                {loadingStats ? '—' : count}
                              </span>
                              <div className="mt-1 w-14 h-1 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-pine-700 dark:bg-emerald-400 transition-all duration-300"
                                  style={{ width: `${fillPct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                void handleToggleEnroll(course);
                              }}
                              className={`min-h-[34px] min-w-[92px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                                isEnrolled
                                  ? 'bg-pine-50 text-pine-800 border border-pine-200 hover:bg-pine-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 dark:hover:bg-emerald-950'
                                  : 'bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white'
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
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    No courses match your current search or filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-3 min-h-[38px] px-4 py-1.5 rounded-lg bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:text-zinc-950 text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Clear Filters
                  </button>
                </div>
              )}

              <div className="px-4 py-3 bg-zinc-50 dark:bg-[#171E23] border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                <span>
                  Showing{' '}
                  <span className="font-mono tabular-nums font-semibold text-zinc-800 dark:text-zinc-200">
                    {filteredCourses.length}
                  </span>{' '}
                  of {deptCourses.length} courses
                </span>
                <span>Click any course title for requisites and notes</span>
              </div>
            </section>

            {/* Mobile card list */}
            <section className="md:hidden space-y-3">
              {filteredCourses.length === 0 ? (
                <div className="bg-white dark:bg-[#12181C] border border-zinc-200 dark:border-zinc-800 rounded-xl px-6 py-12 text-center">
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    No courses match your filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-3 min-h-[40px] px-4 py-2 rounded-lg bg-pine-700 dark:bg-emerald-500 dark:text-zinc-950 text-white text-xs font-semibold cursor-pointer"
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
                      className={`bg-white dark:bg-[#12181C] border rounded-xl p-4 ${
                        isEnrolled
                          ? 'border-pine-200 dark:border-emerald-800'
                          : 'border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-2">
                          {course.code}
                          {course.track && (
                            <span className={`font-sans font-bold ${TRACK_TEXT_COLORS[course.track]}`}>
                              {course.track}
                            </span>
                          )}
                        </span>
                        <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                          {course.creditsKnown === false
                            ? '— cr'
                            : `${course.credits} ${course.credits === 1 ? 'cr' : 'crs'}`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedCourse(course)}
                        className="mt-1.5 text-left text-base font-semibold text-zinc-900 dark:text-zinc-100 leading-snug cursor-pointer"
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
                      <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
                        <span className="text-xs text-zinc-600 dark:text-zinc-400">
                          <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                            {loadingStats ? '—' : count}
                          </span>{' '}
                          {count === 1 ? 'student' : 'students'}
                        </span>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            void handleToggleEnroll(course);
                          }}
                          className={`min-h-[38px] min-w-[100px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                            isEnrolled
                              ? 'bg-pine-50 text-pine-800 border border-pine-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-pine-700 hover:bg-pine-800 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-zinc-950 text-white'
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

      <footer className="no-print border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0D1216]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="space-y-1">
            <p>
              <strong className="font-semibold text-zinc-800 dark:text-zinc-200">CourseDesk</strong>
              <span aria-hidden="true" className="mx-2 text-zinc-300 dark:text-zinc-700">·</span>
              Powered by{' '}
              <a
                href="https://crafthub.ai.studio"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-pine-700 dark:text-emerald-400 hover:underline"
              >
                Craft Hub
              </a>
            </p>
            <p>For reference and filtering only — enroll officially on MyCamu.</p>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2 font-medium">
            <a
              href={ROUTE_PATHS.catalog}
              onClick={(e) => handleFooterNav(e, 'catalog')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Course Catalog
            </a>
            <a
              href={ROUTE_PATHS.enrolled}
              onClick={(e) => handleFooterNav(e, 'enrolled')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              My Courses
            </a>
            <a
              href={ROUTE_PATHS.popular}
              onClick={(e) => handleFooterNav(e, 'popular')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Most Enrolled
            </a>
            <a
              href={ROUTE_PATHS.about}
              onClick={(e) => handleFooterNav(e, 'about')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              About
            </a>
            <a
              href={ROUTE_PATHS.help}
              onClick={(e) => handleFooterNav(e, 'help')}
              className="hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Help
            </a>
          </nav>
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
        note={selectedCourse ? (userEnrollments[selectedCourse.code]?.note ?? '') : ''}
        onClose={() => setSelectedCourse(null)}
        onToggleEnroll={(course) => {
          void handleToggleEnroll(course);
        }}
        onSelectCourse={(course) => setSelectedCourse(course)}
        onSaveNote={handleUpdateEnrollmentNote}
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

      <CurriculumUploadModal
        open={uploadModalOpen}
        user={user}
        defaultDepartment={activeDept}
        rollNumber={activeRegn}
        studentName={activeName}
        onClose={() => setUploadModalOpen(false)}
        onRequestSignIn={() => {
          void signInWithGoogle();
        }}
        onSubmitted={(dept, count) => {
          showToast(
            `Submitted ${dept} curriculum list (${count} ${count === 1 ? 'course' : 'courses'}) for review.`,
            'success',
          );
        }}
      />

      {isAdminUser(user) && (
        <>
          <AdminStudentLookupModal
            open={adminLookupOpen}
            onClose={() => setAdminLookupOpen(false)}
            onSelectCourse={(course) => setSelectedCourse(course)}
          />
          <AdminSubmissionsModal
            open={adminSubmissionsOpen}
            onClose={() => setAdminSubmissionsOpen(false)}
          />
        </>
      )}

      {/* Non-blocking status toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl border shadow-lg text-sm font-medium flex items-center gap-3 animate-settle ${
            toast.tone === 'success'
              ? 'bg-white dark:bg-[#12181C] border-pine-300 dark:border-emerald-700 text-pine-800 dark:text-emerald-300'
              : toast.tone === 'error'
              ? 'bg-white dark:bg-[#12181C] border-red-300 dark:border-red-800 text-red-700 dark:text-red-300'
              : 'bg-white dark:bg-[#12181C] border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200'
          }`}
        >
          <span className="truncate">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
