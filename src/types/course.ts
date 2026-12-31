export type CourseCategory =
  | 'OPEN ELECTIVE'
  | 'PROFESSIONAL ELECTIVE'
  | 'PROFESSIONAL CORE'
  | 'HUMANITIES AND SCIENCES'
  | 'BASIC SCIENCES'
  | 'ENGINEERING SCIENCES'
  | 'MANDATORY COURSES'
  | 'EMPLOYABILITY ENHANCEMENT COURSES'
  | 'OTHERS';

export type CourseTrack = 'SBC' | 'FC';

export interface Course {
  code: string;
  name: string;
  category: CourseCategory;
  credits: number;
  req: string;
  track?: CourseTrack;
  creditsKnown?: boolean;
}

export interface CourseStat {
  courseCode: string;
  enrolledCount: number;
  updatedAt?: Date | null;
}

export interface Enrollment {
  id: string;
  userId: string;
  courseCode: string;
  courseName: string;
  category: string;
  credits: number;
  enrolledAt?: Date | null;
}

export interface StudentProfile {
  userId: string;
  rollNumber: string;
  studentName: string;
  department: string;
  semester: string;
  year: string;
  batch: string;
  termType: string;
  updatedAt?: Date | null;
}

export type ViewTab = 'catalog' | 'enrolled' | 'popular';

export type SortKey = 'code' | 'name' | 'category' | 'track' | 'credits' | 'enrolled';

export type SortDir = 'asc' | 'desc';

export type EnrollmentFilter = 'all' | 'enrolled' | 'not_enrolled' | 'has_students';

export type TrackFilter = 'ALL' | 'SBC' | 'FC' | 'SBC_OR_FC';
