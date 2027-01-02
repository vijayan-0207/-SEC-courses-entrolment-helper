import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  CourseCategory,
  CourseStat,
  CurriculumDept,
  Enrollment,
  StudentProfile,
} from '../types/course';
import { COURSE_MAP, formatCategory, getCourseCategoryForDept } from '../data/courses';
import { SBC_FC_MAP } from '../data/sbcFc';
import { getEnrollmentWindowInfo } from './studentLookup';

interface ExportPdfParams {
  enrollments: Enrollment[];
  statsMap: Record<string, CourseStat>;
  studentProfile: StudentProfile | null;
  curriculumDept?: CurriculumDept;
  fallbackDisplayName?: string;
}

/**
 * Standard Helvetica in jsPDF only supports Latin-1 glyphs cleanly.
 * Bilingual Tamil/English course titles already contain an English title after "/".
 */
function toPdfSafeText(value: string): string {
  const hasNonLatin1 = /[^\u0000-\u00FF]/.test(value);
  if (!hasNonLatin1) return value;
  const slashIdx = value.indexOf('/');
  if (slashIdx !== -1) {
    const englishPart = value.slice(slashIdx + 1).trim();
    if (englishPart && !/[^\u0000-\u00FF]/.test(englishPart)) {
      return englishPart;
    }
  }
  return value.replace(/[^\u0020-\u007E]/g, '').replace(/\s+/g, ' ').trim();
}

export function exportEnrolledCoursesPdf({
  enrollments,
  statsMap,
  studentProfile,
  curriculumDept = 'CSE',
  fallbackDisplayName,
}: ExportPdfParams): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const pine: [number, number, number] = [15, 98, 83]; // pine-700
  const ink900: [number, number, number] = [24, 24, 27];
  const ink600: [number, number, number] = [82, 82, 91];
  const line200: [number, number, number] = [227, 230, 226];
  const surface50: [number, number, number] = [245, 246, 244];

  // Top pine header band
  doc.setFillColor(...pine);
  doc.rect(0, 0, pageWidth, 72, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('CourseDesk', marginX, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Enrolled Courses Summary · Even 2026-27 Term-1', marginX, 52);

  const generatedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  doc.setFontSize(9);
  doc.text(`Generated: ${generatedDate}`, pageWidth - marginX, 52, { align: 'right' });

  // Student details card
  let cursorY = 92;
  const cardWidth = pageWidth - marginX * 2;
  const studentName = toPdfSafeText(
    studentProfile?.studentName || fallbackDisplayName || '—',
  );
  const regnNo = toPdfSafeText(studentProfile?.rollNumber || 'Not linked');
  const dept = toPdfSafeText(studentProfile?.department || '—');
  const year = toPdfSafeText(studentProfile?.year || '—');
  const batch = toPdfSafeText(studentProfile?.batch || '—');
  const termType = toPdfSafeText(studentProfile?.termType || '—');
  const semester = toPdfSafeText(studentProfile?.semester || 'Even 2026-27 Term-1');

  const hasBatch = Boolean(studentProfile?.batch);
  const cardHeight = hasBatch ? 104 : 82;

  doc.setFillColor(...surface50);
  doc.setDrawColor(...line200);
  doc.roundedRect(marginX, cursorY, cardWidth, cardHeight, 6, 6, 'FD');

  doc.setTextColor(...ink900);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('STUDENT DETAILS', marginX + 14, cursorY + 19);

  const col1X = marginX + 14;
  const col2X = marginX + cardWidth / 2 + 10;

  const drawField = (label: string, value: string, x: number, y: number) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...ink600);
    doc.text(label, x, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...ink900);
    doc.text(value || '—', x, y + 12);
  };

  drawField('Student Name', studentName, col1X, cursorY + 34);
  drawField('Register Number', regnNo, col2X, cursorY + 34);
  drawField('Year & Department', `${year} · ${dept}`, col1X, cursorY + 60);
  drawField(
    'Batch / Term-1 Track',
    hasBatch ? `${batch} (${termType})` : semester,
    col2X,
    cursorY + 60,
  );

  if (hasBatch && studentProfile) {
    const winInfo = getEnrollmentWindowInfo(
      studentProfile.batch,
      studentProfile.termType,
      studentProfile.year,
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...ink600);
    doc.text(
      `Enrollment Window: ${winInfo.startHeadline}`,
      col1X,
      cursorY + 92,
    );
  }

  cursorY += cardHeight + 20;

  // Summary strip before table
  const sorted = [...enrollments].sort((a, b) => a.courseCode.localeCompare(b.courseCode));
  const totalCredits = sorted.reduce((sum, c) => {
    const course = COURSE_MAP.get(c.courseCode);
    if (!course || course.creditsKnown === false) return sum;
    return sum + course.credits;
  }, 0);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...ink900);
  doc.text('Selected Courses', marginX, cursorY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...ink600);
  doc.text(
    `${sorted.length} ${sorted.length === 1 ? 'course' : 'courses'}  |  ${totalCredits} total credits`,
    pageWidth - marginX,
    cursorY,
    { align: 'right' },
  );

  cursorY += 10;

  const tableRows = sorted.map((item, idx) => {
    const catalogCourse = COURSE_MAP.get(item.courseCode);
    const isRemoved = !catalogCourse;
    const track = isRemoved ? 'Removed' : (SBC_FC_MAP.get(item.courseCode) ?? '—');
    const title = isRemoved
      ? `${toPdfSafeText(item.courseName)} (Removed)`
      : toPdfSafeText(item.courseName);
    const creditLabel =
      isRemoved || catalogCourse?.creditsKnown === false ? '—' : String(catalogCourse.credits);
    const noteText = item.note?.trim() ? toPdfSafeText(item.note.trim()) : '—';
    return [
      String(idx + 1),
      toPdfSafeText(item.courseCode),
      title,
      track,
      isRemoved || catalogCourse.creditsKnown === false
        ? '—'
        : toPdfSafeText(
            formatCategory(
              getCourseCategoryForDept(catalogCourse, curriculumDept) as CourseCategory,
            ),
          ),
      noteText,
      creditLabel,
      String(statsMap[item.courseCode]?.enrolledCount ?? 0),
    ];
  });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['#', 'Code', 'Course Title', 'Type', 'Category', 'Note', 'Cr', 'Enrolled']],
    body: tableRows,
    foot: [['', '', 'Total', '', `${sorted.length} courses`, '', String(totalCredits), '']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: 5.5,
      textColor: ink900,
      lineColor: line200,
      lineWidth: 0.5,
      valign: 'middle',
    },
    headStyles: {
      fillColor: pine,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    footStyles: {
      fillColor: surface50,
      textColor: ink900,
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    columnStyles: {
      0: { cellWidth: 20, halign: 'center' },
      1: { cellWidth: 56, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 30, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 82 },
      5: { cellWidth: 102 },
      6: { cellWidth: 24, halign: 'right' },
      7: { cellWidth: 40, halign: 'right' },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 249],
    },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...ink600);
      doc.text(
        'CourseDesk · Powered by Craft Hub (crafthub.ai.studio) · For reference and filtering only',
        marginX,
        pageHeight - 22,
      );
      doc.text(
        `Page ${data.pageNumber} of ${pageCount}`,
        pageWidth - marginX,
        pageHeight - 22,
        { align: 'right' },
      );
    },
  });

  const safeRegn = (studentProfile?.rollNumber || 'summary')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '');
  doc.save(`enrolled-courses-${safeRegn || 'summary'}.pdf`);
}
