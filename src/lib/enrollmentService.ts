import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AdminStudentLookupResult,
  Course,
  CourseStat,
  CurriculumSubmission,
  EnrolledStudentRecord,
  Enrollment,
  StudentProfile,
} from '../types/course';
import { db, handleFirestoreError, OperationType } from './firebase';

// Validation constants synchronized verbatim with firebase-blueprint.json
export const COURSE_CODE_PATTERN = /^[A-Za-z0-9-]+$/;
export const UID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const MAX_COURSE_CODE_LEN = 20;
export const MAX_COURSE_NAME_LEN = 160;
export const MAX_CATEGORY_LEN = 60;
export const MAX_ROLL_NUMBER_LEN = 32;
export const MAX_STUDENT_NAME_LEN = 100;
export const MAX_DEPARTMENT_LEN = 80;
export const MAX_SEMESTER_LEN = 32;
export const MAX_YEAR_LEN = 20;
export const MAX_BATCH_LEN = 20;
export const MAX_TERM_TYPE_LEN = 20;
export const MAX_SUBMISSION_CONTENT_LEN = 250000;
export const MAX_SUBMISSION_COURSES = 2000;
export const MAX_ENROLLMENT_NOTE_LEN = 200;

const COURSE_STATS_COLLECTION = 'courseStats';
const ENROLLMENTS_COLLECTION = 'enrollments';
const STUDENT_PROFILES_COLLECTION = 'studentProfiles';
const CURRICULUM_SUBMISSIONS_COLLECTION = 'curriculumSubmissions';

function sanitizeString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

/**
 * Subscribe to live aggregate enrollment counts across all courses (public, zero PII).
 * Query includes where('enrolledCount', '>=', 0) to satisfy Firestore security rules.
 */
export function subscribeCourseStats(
  onData: (statsMap: Record<string, CourseStat>) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, COURSE_STATS_COLLECTION),
    where('enrolledCount', '>=', 0),
    limit(500),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const next: Record<string, CourseStat> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const code = typeof data.courseCode === 'string' ? data.courseCode : docSnap.id;
        const count = typeof data.enrolledCount === 'number' ? data.enrolledCount : 0;
        const updatedAt =
          data.updatedAt && typeof data.updatedAt.toDate === 'function'
            ? (data.updatedAt.toDate() as Date)
            : null;
        next[code] = {
          courseCode: code,
          enrolledCount: Math.max(0, Math.floor(count)),
          updatedAt,
        };
      });
      onData(next);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
      handleFirestoreError(error, OperationType.LIST, COURSE_STATS_COLLECTION);
    },
  );
}

/**
 * Subscribe to the signed-in student's own enrollment records.
 */
export function subscribeUserEnrollments(
  userId: string,
  onData: (enrollments: Record<string, Enrollment>) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, ENROLLMENTS_COLLECTION),
    where('userId', '==', userId),
    limit(500),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const next: Record<string, Enrollment> = {};
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const courseCode = typeof data.courseCode === 'string' ? data.courseCode : '';
        if (!courseCode) return;
        const enrolledAt =
          data.enrolledAt && typeof data.enrolledAt.toDate === 'function'
            ? (data.enrolledAt.toDate() as Date)
            : null;
        next[courseCode] = {
          id: docSnap.id,
          userId: String(data.userId ?? userId),
          courseCode,
          courseName: String(data.courseName ?? ''),
          category: String(data.category ?? ''),
          credits: typeof data.credits === 'number' ? data.credits : 0,
          enrolledAt,
          note: typeof data.note === 'string' ? data.note : '',
        };
      });
      onData(next);
    },
    (error) => {
      if (onError) {
        onError(error);
      }
      handleFirestoreError(error, OperationType.LIST, ENROLLMENTS_COLLECTION);
    },
  );
}

/**
 * Atomically enrolls the current student in a course and increments its public counter.
 */
export async function enrollInCourse(userId: string, course: Course): Promise<void> {
  if (!UID_PATTERN.test(userId) || userId.length < 1 || userId.length > 128) {
    throw new Error('Invalid user identifier.');
  }
  if (
    !COURSE_CODE_PATTERN.test(course.code) ||
    course.code.length < 2 ||
    course.code.length > MAX_COURSE_CODE_LEN
  ) {
    throw new Error('Invalid course code.');
  }

  const enrollmentId = `${userId}_${course.code}`;
  const enrollmentRef = doc(db, ENROLLMENTS_COLLECTION, enrollmentId);
  const statRef = doc(db, COURSE_STATS_COLLECTION, course.code);

  const safeName = sanitizeString(course.name, MAX_COURSE_NAME_LEN);
  const safeCategory = sanitizeString(course.category, MAX_CATEGORY_LEN);
  const safeCredits = Math.min(12, Math.max(0, Math.round(course.credits)));

  try {
    await runTransaction(db, async (transaction) => {
      const [enrollmentSnap, statSnap] = await Promise.all([
        transaction.get(enrollmentRef),
        transaction.get(statRef),
      ]);

      if (enrollmentSnap.exists()) {
        return; // Already enrolled — no-op
      }

      transaction.set(enrollmentRef, {
        userId,
        courseCode: course.code,
        courseName: safeName,
        category: safeCategory,
        credits: safeCredits,
        enrolledAt: serverTimestamp(),
      });

      if (!statSnap.exists()) {
        transaction.set(statRef, {
          courseCode: course.code,
          enrolledCount: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        const currentCount =
          typeof statSnap.data().enrolledCount === 'number'
            ? statSnap.data().enrolledCount
            : 0;
        transaction.update(statRef, {
          enrolledCount: currentCount + 1,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ENROLLMENTS_COLLECTION}/${enrollmentId}`);
  }
}

/**
 * Atomically drops the current student from a course and decrements its public counter.
 */
export async function dropCourse(userId: string, courseCode: string): Promise<void> {
  if (!UID_PATTERN.test(userId) || userId.length < 1 || userId.length > 128) {
    throw new Error('Invalid user identifier.');
  }
  if (!COURSE_CODE_PATTERN.test(courseCode)) {
    throw new Error('Invalid course code.');
  }

  const enrollmentId = `${userId}_${courseCode}`;
  const enrollmentRef = doc(db, ENROLLMENTS_COLLECTION, enrollmentId);
  const statRef = doc(db, COURSE_STATS_COLLECTION, courseCode);

  try {
    await runTransaction(db, async (transaction) => {
      const [enrollmentSnap, statSnap] = await Promise.all([
        transaction.get(enrollmentRef),
        transaction.get(statRef),
      ]);

      if (!enrollmentSnap.exists()) {
        return; // Not enrolled — no-op
      }

      if (!statSnap.exists()) {
        throw new Error(`Missing enrollment stats record for ${courseCode}.`);
      }

      const currentCount =
        typeof statSnap.data().enrolledCount === 'number'
          ? statSnap.data().enrolledCount
          : 1;
      const nextCount = Math.max(0, currentCount - 1);

      transaction.delete(enrollmentRef);
      transaction.update(statRef, {
        enrolledCount: nextCount,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${ENROLLMENTS_COLLECTION}/${enrollmentId}`);
  }
}

/**
 * Updates the signed-in student's optional personal note (e.g. preferred teacher, slot)
 * on one of their enrolled courses. Persists only on explicit save actions.
 */
export async function updateEnrollmentNote(
  userId: string,
  courseCode: string,
  rawNote: string,
): Promise<string> {
  if (!UID_PATTERN.test(userId) || userId.length < 1 || userId.length > 128) {
    throw new Error('Invalid user identifier.');
  }
  if (!COURSE_CODE_PATTERN.test(courseCode)) {
    throw new Error('Invalid course code.');
  }

  const enrollmentId = `${userId}_${courseCode}`;
  const enrollmentRef = doc(db, ENROLLMENTS_COLLECTION, enrollmentId);
  const sanitized = sanitizeString(rawNote, MAX_ENROLLMENT_NOTE_LEN);

  try {
    await updateDoc(enrollmentRef, {
      note: sanitized,
    });
    return sanitized;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ENROLLMENTS_COLLECTION}/${enrollmentId}`);
  }
}

/**
 * Loads the signed-in student's optional academic profile metadata.
 */
export async function loadStudentProfile(userId: string): Promise<StudentProfile | null> {
  const profileRef = doc(db, STUDENT_PROFILES_COLLECTION, userId);
  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      userId: String(data.userId ?? userId),
      rollNumber: String(data.rollNumber ?? ''),
      studentName: String(data.studentName ?? ''),
      department: String(data.department ?? ''),
      semester: String(data.semester ?? ''),
      year: String(data.year ?? ''),
      batch: String(data.batch ?? ''),
      termType: String(data.termType ?? ''),
      updatedAt:
        data.updatedAt && typeof data.updatedAt.toDate === 'function'
          ? (data.updatedAt.toDate() as Date)
          : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${STUDENT_PROFILES_COLLECTION}/${userId}`);
  }
}

/**
 * Saves the signed-in student's academic registration and batch details.
 */
export async function saveStudentProfile(
  userId: string,
  fields: {
    rollNumber: string;
    studentName: string;
    department: string;
    semester: string;
    year: string;
    batch: string;
    termType: string;
  },
): Promise<StudentProfile> {
  const profileRef = doc(db, STUDENT_PROFILES_COLLECTION, userId);
  const sanitized = {
    userId,
    rollNumber: sanitizeString(fields.rollNumber, MAX_ROLL_NUMBER_LEN),
    studentName: sanitizeString(fields.studentName, MAX_STUDENT_NAME_LEN),
    department: sanitizeString(fields.department, MAX_DEPARTMENT_LEN),
    semester: sanitizeString(fields.semester, MAX_SEMESTER_LEN),
    year: sanitizeString(fields.year, MAX_YEAR_LEN),
    batch: sanitizeString(fields.batch, MAX_BATCH_LEN),
    termType: sanitizeString(fields.termType, MAX_TERM_TYPE_LEN),
  };

  try {
    await setDoc(profileRef, {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    return {
      ...sanitized,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${STUDENT_PROFILES_COLLECTION}/${userId}`);
  }
}

const adminProfileCache = new Map<string, StudentProfile | null>();

async function fetchProfileCached(
  userId: string,
  forceRefresh: boolean,
): Promise<StudentProfile | null> {
  if (!forceRefresh && adminProfileCache.has(userId)) {
    return adminProfileCache.get(userId) ?? null;
  }
  const profileRef = doc(db, STUDENT_PROFILES_COLLECTION, userId);
  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      adminProfileCache.set(userId, null);
      return null;
    }
    const data = snap.data();
    const profile: StudentProfile = {
      userId: String(data.userId ?? userId),
      rollNumber: String(data.rollNumber ?? ''),
      studentName: String(data.studentName ?? ''),
      department: String(data.department ?? ''),
      semester: String(data.semester ?? ''),
      year: String(data.year ?? ''),
      batch: String(data.batch ?? ''),
      termType: String(data.termType ?? ''),
      updatedAt:
        data.updatedAt && typeof data.updatedAt.toDate === 'function'
          ? (data.updatedAt.toDate() as Date)
          : null,
    };
    adminProfileCache.set(userId, profile);
    return profile;
  } catch {
    return null;
  }
}

/**
 * Admin-only: fetches all students enrolled in a given course along with their academic profiles.
 * Enforced by Firestore security rules (verified admin email only).
 */
export async function fetchEnrolledStudentsForCourse(
  courseCode: string,
  options?: { forceRefresh?: boolean },
): Promise<EnrolledStudentRecord[]> {
  if (!COURSE_CODE_PATTERN.test(courseCode)) {
    throw new Error('Invalid course code.');
  }
  const forceRefresh = Boolean(options?.forceRefresh);
  const q = query(
    collection(db, ENROLLMENTS_COLLECTION),
    where('courseCode', '==', courseCode),
    limit(500),
  );

  try {
    const snapshot = await getDocs(q);
    const rows: { userId: string; courseCode: string; enrolledAt: Date | null }[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const userId = typeof data.userId === 'string' ? data.userId : '';
      if (!userId) return;
      const enrolledAt =
        data.enrolledAt && typeof data.enrolledAt.toDate === 'function'
          ? (data.enrolledAt.toDate() as Date)
          : null;
      rows.push({
        userId,
        courseCode: typeof data.courseCode === 'string' ? data.courseCode : courseCode,
        enrolledAt,
      });
    });

    const uniqueUserIds = Array.from(new Set(rows.map((r) => r.userId)));
    const profileResults = new Map<string, StudentProfile | null>();

    // Fetch profiles in small concurrent batches to avoid spikes
    const batchSize = 15;
    for (let i = 0; i < uniqueUserIds.length; i += batchSize) {
      const chunk = uniqueUserIds.slice(i, i + batchSize);
      const settled = await Promise.all(
        chunk.map(async (uid) => ({
          uid,
          profile: await fetchProfileCached(uid, forceRefresh),
        })),
      );
      for (const item of settled) {
        profileResults.set(item.uid, item.profile);
      }
    }

    const combined: EnrolledStudentRecord[] = rows.map((row) => ({
      ...row,
      profile: profileResults.get(row.userId) ?? null,
    }));

    combined.sort((a, b) => {
      const timeA = a.enrolledAt ? a.enrolledAt.getTime() : 0;
      const timeB = b.enrolledAt ? b.enrolledAt.getTime() : 0;
      return timeB - timeA;
    });

    return combined;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ENROLLMENTS_COLLECTION);
  }
}

/**
 * Admin-only: looks up linked student profiles by register number and returns all their enrollments.
 * Enforced by Firestore security rules (verified admin email only).
 */
export async function fetchStudentEnrollmentsByRegn(
  rawRegnNo: string,
): Promise<AdminStudentLookupResult[]> {
  const trimmed = rawRegnNo.trim().slice(0, MAX_ROLL_NUMBER_LEN);
  const upper = trimmed.toUpperCase();
  if (!trimmed) {
    return [];
  }

  try {
    const queries = [
      query(
        collection(db, STUDENT_PROFILES_COLLECTION),
        where('rollNumber', '==', upper),
        limit(10),
      ),
    ];
    if (trimmed !== upper) {
      queries.push(
        query(
          collection(db, STUDENT_PROFILES_COLLECTION),
          where('rollNumber', '==', trimmed),
          limit(10),
        ),
      );
    }

    const snapshots = await Promise.all(queries.map((q) => getDocs(q)));
    const profileMap = new Map<string, StudentProfile>();

    for (const snap of snapshots) {
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const userId = typeof data.userId === 'string' ? data.userId : docSnap.id;
        if (!userId || profileMap.has(userId)) return;
        const profile: StudentProfile = {
          userId,
          rollNumber: String(data.rollNumber ?? ''),
          studentName: String(data.studentName ?? ''),
          department: String(data.department ?? ''),
          semester: String(data.semester ?? ''),
          year: String(data.year ?? ''),
          batch: String(data.batch ?? ''),
          termType: String(data.termType ?? ''),
          updatedAt:
            data.updatedAt && typeof data.updatedAt.toDate === 'function'
              ? (data.updatedAt.toDate() as Date)
              : null,
        };
        profileMap.set(userId, profile);
        adminProfileCache.set(userId, profile);
      });
    }

    const profiles = Array.from(profileMap.values());
    if (profiles.length === 0) {
      return [];
    }

    const results = await Promise.all(
      profiles.map(async (profile) => {
        const enrQuery = query(
          collection(db, ENROLLMENTS_COLLECTION),
          where('userId', '==', profile.userId),
          limit(500),
        );
        const enrSnap = await getDocs(enrQuery);
        const enrollments: Enrollment[] = [];
        enrSnap.forEach((docSnap) => {
          const data = docSnap.data();
          const courseCode = typeof data.courseCode === 'string' ? data.courseCode : '';
          if (!courseCode) return;
          const enrolledAt =
            data.enrolledAt && typeof data.enrolledAt.toDate === 'function'
              ? (data.enrolledAt.toDate() as Date)
              : null;
          enrollments.push({
            id: docSnap.id,
            userId: String(data.userId ?? profile.userId),
            courseCode,
            courseName: String(data.courseName ?? ''),
            category: String(data.category ?? ''),
            credits: typeof data.credits === 'number' ? data.credits : 0,
            enrolledAt,
            note: typeof data.note === 'string' ? data.note : '',
          });
        });
        enrollments.sort((a, b) => a.courseCode.localeCompare(b.courseCode));
        return { profile, enrollments };
      }),
    );

    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, STUDENT_PROFILES_COLLECTION);
  }
}

function buildSafeDeptKey(department: string, userId: string): string {
  const maxDeptKeyLen = Math.max(1, 128 - userId.length - 1);
  const cleaned = department
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxDeptKeyLen);
  return cleaned || 'DEPT';
}

/**
 * Saves or updates a student's submitted MyCamu curriculum course list for admin review.
 */
export async function submitCurriculumList(params: {
  userId: string;
  department: string;
  rollNumber: string;
  studentName: string;
  courseCount: number;
  content: string;
}): Promise<CurriculumSubmission> {
  const { userId } = params;
  if (!UID_PATTERN.test(userId) || userId.length < 1 || userId.length > 128) {
    throw new Error('Invalid user identifier.');
  }

  const department = sanitizeString(params.department.toUpperCase(), MAX_DEPARTMENT_LEN);
  if (!department) {
    throw new Error('Please enter your department.');
  }

  const content = params.content.trim().slice(0, MAX_SUBMISSION_CONTENT_LEN);
  if (content.length < 10) {
    throw new Error('Please paste or upload your complete course list from MyCamu.');
  }

  const courseCount = Math.min(
    MAX_SUBMISSION_COURSES,
    Math.max(1, Math.round(params.courseCount)),
  );
  const rollNumber = sanitizeString(params.rollNumber, MAX_ROLL_NUMBER_LEN);
  const studentName = sanitizeString(params.studentName, MAX_STUDENT_NAME_LEN);

  const safeDept = buildSafeDeptKey(department, userId);
  const submissionId = `${userId}_${safeDept}`;
  const submissionRef = doc(db, CURRICULUM_SUBMISSIONS_COLLECTION, submissionId);

  try {
    await setDoc(submissionRef, {
      userId,
      department,
      rollNumber,
      studentName,
      courseCount,
      content,
      submittedAt: serverTimestamp(),
    });
    return {
      id: submissionId,
      userId,
      department,
      rollNumber,
      studentName,
      courseCount,
      content,
      submittedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `${CURRICULUM_SUBMISSIONS_COLLECTION}/${submissionId}`,
    );
  }
}

/**
 * Admin-only: fetches all student-submitted curriculum course lists, newest first.
 */
export async function fetchCurriculumSubmissions(): Promise<CurriculumSubmission[]> {
  const q = query(collection(db, CURRICULUM_SUBMISSIONS_COLLECTION), limit(200));

  try {
    const snapshot = await getDocs(q);
    const items: CurriculumSubmission[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const submittedAt =
        data.submittedAt && typeof data.submittedAt.toDate === 'function'
          ? (data.submittedAt.toDate() as Date)
          : null;
      items.push({
        id: docSnap.id,
        userId: String(data.userId ?? ''),
        department: String(data.department ?? ''),
        rollNumber: String(data.rollNumber ?? ''),
        studentName: String(data.studentName ?? ''),
        courseCount: typeof data.courseCount === 'number' ? data.courseCount : 0,
        content: String(data.content ?? ''),
        submittedAt,
      });
    });

    items.sort((a, b) => {
      const tA = a.submittedAt ? a.submittedAt.getTime() : 0;
      const tB = b.submittedAt ? b.submittedAt.getTime() : 0;
      return tB - tA;
    });

    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, CURRICULUM_SUBMISSIONS_COLLECTION);
  }
}

/**
 * Admin-only: deletes a reviewed curriculum submission.
 */
export async function deleteCurriculumSubmission(submissionId: string): Promise<void> {
  if (!UID_PATTERN.test(submissionId) || submissionId.length > 128) {
    throw new Error('Invalid submission identifier.');
  }
  const submissionRef = doc(db, CURRICULUM_SUBMISSIONS_COLLECTION, submissionId);
  try {
    await deleteDoc(submissionRef);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `${CURRICULUM_SUBMISSIONS_COLLECTION}/${submissionId}`,
    );
  }
}

