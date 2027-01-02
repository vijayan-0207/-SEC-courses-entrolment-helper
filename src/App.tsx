import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Check,
  Plus,
  Loader2,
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
  Upload,
  Inbox,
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
import { Sidebar } from './components/Sidebar';
import { CourseDrawer } from './components/CourseDrawer';
import { MyCoursesView } from './components/MyCoursesView';
import { PopularView } from './components/PopularView';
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

  // Drawer, Admin Lookup, Upload & Toast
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

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const handleShowTrackCourses = useCallback(() => {
    const normalized = activeTrack.trim().toUpperCase();
    if (normalized === 'SBC') setTrackFilter('SBC');
    else if (normalized === 'FC') setTrackFilter('FC');
    else setTrackFilter('SBC_OR_FC');
    setActiveTab('catalog');
  }, [activeTrack]);

  return (
    <div className="min-h-screen bg-[#F5F6F4] dark:bg-[#0C100F] text-zinc-900 dark:text-zinc-100 flex">
      <LoadingScreen visible={showLoadingScreen} />

      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        enrolledCount={enrolledList.length}
        deptCount={deptCourses.length}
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
        reminderEnabled={reminderPrefs.enabled}
        reminderLeadMinutes={reminderPrefs.leadMinutes}
        onOpenReminder={() => setReminderModalOpen(true)}
        onOpenRegisterModal={() => setRegnModalOpen(true)}
        onOpenAdminLookup={() => setAdminLookupOpen(true)}
        onOpenAdminSubmissions={() => setAdminSubmissionsOpen(true)}
        profileLoading={profileLoading}
        hasBatch={hasBatch}
        activeWinInfo={activeWinInfo}
        activeName={activeName}
        activeRegn={activeRegn}
        activeDept={activeDept}
        activeYear={activeYear}
        onShowTrackCourses={hasBatch && activeWinInfo ? handleShowTrackCourses : undefined}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          user={user}
          authReady={authReady}
          signingIn={signingIn}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onSignIn={() => {
            void signInWithGoogle();
          }}
          onSignOut={() => {
            void signOutUser();
          }}
          activeDept={activeDept}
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

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* Mobile navigation switcher */}
          <div className="no-print lg:hidden mb-4 flex items-center gap-1 p-1 rounded-lg bg-[#E9ECE8] dark:bg-[#19201D]">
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
                className={`flex-1 py-2 px-2 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-[#101513] text-zinc-900 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Mobile compact batch & actions strip */}
          <div className="no-print lg:hidden mb-5 bg-white dark:bg-[#141917] border border-[#E3E6E2] dark:border-[#242B28] rounded-xl p-3.5 space-y-3">
            {hasBatch && activeWinInfo ? (
              <div className="flex items-start gap-2.5 min-w-0">
                <CalendarClock className="w-4 h-4 text-pine-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex flex-wrap items-center gap-x-1.5">
                    {activeName && <span>{activeName}</span>}
                    {activeRegn && (
                      <span className="font-mono text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
                        {activeRegn}
                      </span>
                    )}
                    <span className="text-pine-700 dark:text-emerald-400 font-bold">
                      {activeWinInfo.batchLabel} ({activeWinInfo.trackShort})
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {activeWinInfo.isScheduled
                      ? `${activeWinInfo.date} · ${activeWinInfo.timeSlot}`
                      : activeWinInfo.startHeadline}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                <IdCard className="w-4 h-4 text-zinc-400 shrink-0" />
                <span>
                  {profileLoading
                    ? 'Checking batch allocation...'
                    : 'Enter Register No. to see your batch and dept course list.'}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {hasBatch && activeWinInfo && (
                <button
                  type="button"
                  onClick={handleShowTrackCourses}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-pine-50 dark:bg-emerald-950/50 text-xs font-semibold text-pine-800 dark:text-emerald-300 cursor-pointer whitespace-nowrap"
                >
                  {activeWinInfo.trackShort} Courses
                </button>
              )}
              <button
                type="button"
                onClick={() => setReminderModalOpen(true)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                {reminderPrefs.enabled ? `${reminderPrefs.leadMinutes}m` : 'Reminder'}
              </button>
              {isAdminUser(user) && (
                <>
                  <button
                    type="button"
                    onClick={() => setAdminLookupOpen(true)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-3 h-3" />
                    Lookup
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminSubmissionsOpen(true)}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Inbox className="w-3 h-3" />
                    Submissions
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setRegnModalOpen(true)}
                className="min-h-[34px] px-3 py-1 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-zinc-50 dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-100 cursor-pointer whitespace-nowrap"
              >
                {hasBatch || activeRegn ? 'Change Regn' : 'Check Batch'}
              </button>
            </div>
          </div>

          {/* Open editorial header & hairline KPI ledger */}
          {activeTab === 'catalog' && (
            <section className="no-print mb-7 animate-settle">
              <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
                    Course Catalog
                  </h1>
                  <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
                    Shortlist subjects for reference and track live student interest across your department&apos;s eligible list.
                  </p>
                </div>

                {restrictedDept && (
                  <p className="text-xs font-medium text-pine-800 dark:text-emerald-300 bg-pine-50 dark:bg-emerald-950/45 border border-pine-200 dark:border-emerald-900/60 px-3 py-1.5 rounded-lg self-start lg:self-auto whitespace-nowrap">
                    Auto-filtered for {restrictedDept} ({deptCourses.length} courses)
                  </p>
                )}
              </div>

              <div
                role="note"
                className="mt-4 inline-flex items-start sm:items-center gap-2 px-3.5 py-2 rounded-lg border border-amber-300/90 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/35 text-xs sm:text-sm font-medium text-amber-950 dark:text-amber-100"
              >
                <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  Enrolling on this website will <strong>not</strong> make any official changes — it is strictly for reference and filtering only. Please enroll officially on MyCamu.
                </span>
              </div>

              {/* Open hairline KPI strip */}
              <div className="mt-6 pt-5 pb-5 border-y border-[#E3E6E2] dark:border-[#242B28] grid grid-cols-2 lg:grid-cols-4 gap-y-5 divide-x-0 lg:divide-x divide-[#E3E6E2] dark:divide-[#242B28]">
                <div className="lg:pr-6">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Catalog Courses
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50 leading-none">
                    {deptCourses.length}
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {restrictedDept
                      ? `${restrictedDept} ∩ 204 SBC/FC list`
                      : `Across ${deptCategories.length} categories`}
                  </p>
                </div>
                <div className="lg:px-6">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Total Enrollments
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold tabular-nums text-pine-700 dark:text-emerald-400 leading-none">
                    {loadingStats ? '—' : totalCatalogEnrollments}
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Live across all students
                  </p>
                </div>
                <div className="lg:px-6">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    My Shortlisted
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50 leading-none">
                    {user ? activeEnrollments.length : '—'}
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {user
                      ? removedEnrollments.length > 0
                        ? `${removedEnrollments.length} removed — drop needed`
                        : 'Saved to your account'
                      : 'Sign in to shortlist'}
                  </p>
                </div>
                <div className="lg:pl-6">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Credits Selected
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50 leading-none">
                    {user ? myTotalCredits : '—'}
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {user ? 'Combined credit load' : 'Tracks as you select'}
                  </p>
                </div>
              </div>
            </section>
          )}

        {activeDept && !restrictedDept && (
          <div
            role="note"
            className="no-print mb-5 px-4 py-3.5 rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/35 text-xs sm:text-sm text-amber-950 dark:text-amber-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">
                  This course list is not filtered for {activeDept} yet.
                </p>
                <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                  Please manually filter and verify your eligible courses using{' '}
                  <span className="font-semibold">MyCamu → Curriculum</span>.
                </p>
                <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                  To help us add <span className="font-semibold">{activeDept}</span>, please share your department&apos;s course list using a{' '}
                  <span className="font-semibold">laptop</span>:{' '}
                  <span className="font-mono font-medium">
                    Menu → Enrollment → Curriculum → Copy all courses
                  </span>
                  .
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="self-start sm:self-center min-h-[38px] px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload / Paste {activeDept} List
            </button>
          </div>
        )}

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
            <section className="bg-white dark:bg-[#141917] border border-[#E3E6E2] dark:border-[#242B28] rounded-xl p-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-3 relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search code, title, SBC/FC..."
                    aria-label="Search courses"
                    className="w-full h-10 pl-9 pr-8 text-sm rounded-lg bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700 transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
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
                    className="w-full h-10 px-3 text-sm rounded-lg bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700 cursor-pointer"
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
                    className="w-full h-10 px-3 text-sm rounded-lg bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700 cursor-pointer"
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
                    className="w-full h-10 px-3 text-sm rounded-lg bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700 cursor-pointer"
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
                    className="w-full h-10 px-3 text-sm rounded-lg bg-[#F7F8F7] dark:bg-[#0E1311] border border-[#DCE0DC] dark:border-[#2C3430] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-pine-700/25 focus:border-pine-700 cursor-pointer"
                  >
                    <option value="all">All Statuses</option>
                    <option value="has_students">Has Enrollments</option>
                    <option value="enrolled">My Shortlisted</option>
                    <option value="not_enrolled">Not Shortlisted</option>
                  </select>
                </div>

                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={resetFilters}
                    disabled={!hasActiveFilters && sortKey === 'code' && sortDir === 'asc'}
                    title="Reset filters"
                    className="w-full md:w-auto h-10 px-3 rounded-lg border border-[#DCE0DC] dark:border-[#2C3430] bg-white dark:bg-[#141917] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="md:hidden lg:inline">Reset</span>
                  </button>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-[#EBEEEA] dark:border-[#202623] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-zinc-600 dark:text-zinc-400">
                  {restrictedDept ? (
                    <>
                      Showing{' '}
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {deptCourses.length} courses
                      </span>{' '}
                      ({restrictedDept} curriculum ∩ 204 SBC/FC list) · Auto-selected from Register No.
                    </>
                  ) : activeDept ? (
                    <>
                      Showing all {deptCourses.length} SBC/FC courses — not filtered for{' '}
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {activeDept}
                      </span>{' '}
                      (check MyCamu → Curriculum)
                    </>
                  ) : (
                    'Enter your Register No. to auto-load your department’s course list & categories.'
                  )}
                </span>
                <span className="text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                  CSE: 63 · CSE(CS): 99
                </span>
              </div>
            </section>

            {/* Desktop table */}
            <section className="hidden md:block bg-white dark:bg-[#141917] border border-[#E3E6E2] dark:border-[#242B28] rounded-xl overflow-hidden">
              <div className="table-scroll overflow-x-auto max-h-[68vh]">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#F7F9F7]/95 dark:bg-[#19201D]/95 backdrop-blur border-b border-[#E3E6E2] dark:border-[#242B28] text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('code')}
                          className="inline-flex items-center gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Code
                          {renderSortIcon('code')}
                        </button>
                      </th>
                      <th className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleSort('name')}
                          className="inline-flex items-center gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Course Title
                          {renderSortIcon('name')}
                        </button>
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('track')}
                          className="inline-flex items-center gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Type
                          {renderSortIcon('track')}
                        </button>
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('category')}
                          className="inline-flex items-center gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Category
                          {renderSortIcon('category')}
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort('credits')}
                          className="inline-flex items-center justify-end gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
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
                          className="inline-flex items-center justify-end gap-1.5 hover:text-pine-700 dark:hover:text-emerald-400 cursor-pointer whitespace-nowrap"
                        >
                          Enrolled
                          {renderSortIcon('enrolled')}
                        </button>
                      </th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBEEEA] dark:divide-[#202623] text-sm">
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
                              : 'hover:bg-[#F7F9F7] dark:hover:bg-[#19201D]'
                          }`}
                        >
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {course.code}
                          </td>
                          <td className="py-3 px-4 max-w-md">
                            <button
                              type="button"
                              onClick={() => setSelectedCourse(course)}
                              className="text-left font-medium text-zinc-900 dark:text-zinc-100 hover:text-pine-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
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
                              <span className="text-zinc-400 dark:text-zinc-600 font-normal">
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
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                            {course.creditsKnown === false ? '—' : course.credits}
                          </td>
                          <td className="py-3 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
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
                          <td className="py-3 px-4 text-right whitespace-nowrap">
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
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                void handleToggleEnroll(course);
                              }}
                              className={`min-h-[34px] min-w-[94px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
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

              <div className="px-4 py-3 bg-[#F7F9F7] dark:bg-[#19201D] border-t border-[#E3E6E2] dark:border-[#242B28] flex items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                <span>
                  Showing{' '}
                  <span className="font-mono tabular-nums font-semibold text-zinc-800 dark:text-zinc-200">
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
                <div className="bg-white dark:bg-[#141917] border border-[#E3E6E2] dark:border-[#242B28] rounded-xl px-6 py-12 text-center">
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
                      className={`bg-white dark:bg-[#141917] border rounded-xl p-4 ${
                        isEnrolled
                          ? 'border-pine-200 dark:border-emerald-800'
                          : 'border-[#E3E6E2] dark:border-[#242B28]'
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
                      <div className="mt-4 pt-3 border-t border-[#EBEEEA] dark:border-[#202623] flex items-center justify-between gap-3">
                        <span className="text-xs text-zinc-600 dark:text-zinc-400">
                          <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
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
                              ? 'bg-pine-50 text-pine-800 border border-pine-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-pine-700 text-white dark:bg-emerald-500 dark:text-zinc-950'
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

      <footer className="no-print border-t border-[#E3E6E2] dark:border-[#242B28] bg-white dark:bg-[#121715]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>CourseDesk · College Course Registration</span>
            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
              ·
            </span>
            <span>
              Powered by{' '}
              <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                Craft Hub
              </span>{' '}
              (
              <a
                href="https://crafthub.ai.studio"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-pine-700 dark:text-emerald-400 hover:underline"
              >
                crafthub.ai.studio
              </a>
              )
            </span>
          </div>
          <span>For reference and filtering only — enroll officially on MyCamu.</span>
        </div>
      </footer>
      </div>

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
              ? 'bg-white dark:bg-[#141917] border-pine-300 dark:border-emerald-700 text-pine-800 dark:text-emerald-300'
              : toast.tone === 'error'
              ? 'bg-white dark:bg-[#141917] border-red-300 dark:border-red-800 text-red-700 dark:text-red-300'
              : 'bg-white dark:bg-[#141917] border-[#DCE0DC] dark:border-[#2C3430] text-zinc-800 dark:text-zinc-200'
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
