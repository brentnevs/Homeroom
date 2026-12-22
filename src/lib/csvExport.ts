import { Assignment, ClassRoom, Enrollment, Submission } from '../types';
import { formatDuration } from './validation';

/**
 * RFC 4180 CSV cell escaping with formula-injection neutralization so
 * teacher exports open safely in Excel and Google Sheets.
 */
function escapeCsvCell(raw: string | number | boolean | null | undefined): string {
  const str = String(raw ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function downloadCsvFile(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.replace(/[^a-zA-Z0-9._-]/g, '-'));
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function todayStamp(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function exportEnrollmentsReportCsv(
  enrollments: Enrollment[],
  scopeLabel: string
): void {
  const headers = [
    'Student Name',
    'Student Email',
    'Status',
    'Academic Year',
    'Term',
    'Class',
    'Subject',
    'Section',
    'Teacher',
    'Completed Assignments',
    'Total Assignments',
    'Completion Rate (%)',
    'Average Score (%)',
    'Readings Completed',
    'Time Spent',
    'Time Spent (minutes)',
    'Parent Emails',
  ];

  const rows = enrollments.map((e) => {
    const rate =
      e.totalAssignments > 0
        ? Math.min(100, Math.round(((e.completedCount || 0) / e.totalAssignments) * 100))
        : 0;
    const secs = e.totalTimeSpentSeconds || 0;
    return [
      e.studentName,
      e.studentEmail,
      e.status === 'active' ? 'Joined' : 'Invited',
      e.academicYear,
      e.term,
      e.className,
      e.subject,
      e.section,
      e.teacherName,
      e.completedCount || 0,
      e.totalAssignments || 0,
      rate,
      e.completedCount > 0 ? Math.round(e.averageScore || 0) : '',
      e.readingCompletedCount || 0,
      formatDuration(secs),
      Math.round((secs / 60) * 10) / 10,
      (e.parentEmails || []).join('; '),
    ];
  });

  const slug = scopeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'all';
  downloadCsvFile(`homeroom-report-${slug}-${todayStamp()}.csv`, headers, rows);
}

export function exportClassGradebookCsv(
  classRoom: ClassRoom,
  enrollments: Enrollment[],
  assignments: Assignment[],
  submissions: Submission[]
): void {
  const published = assignments.filter((a) => a.status === 'published');
  const headers = [
    'Student Name',
    'Student Email',
    'Status',
    'Completed',
    'Total Published',
    'Completion Rate (%)',
    'Average Score (%)',
    'Total Time Spent',
    'Total Time (minutes)',
    'Readings Completed',
    'Parent Emails',
    ...published.flatMap((a) => [`${a.title} (Score)`, `${a.title} (Time min)`]),
  ];

  const rows = enrollments.map((e) => {
    const studentSubs = submissions.filter((s) => s.studentEmail === e.studentEmail);
    const doneSubs = studentSubs.filter((s) => s.status === 'submitted' || s.status === 'graded');
    const completed = studentSubs.length > 0 ? doneSubs.length : e.completedCount || 0;
    const total = published.length || e.totalAssignments || 0;
    const rate = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
    const avg =
      doneSubs.length > 0
        ? Math.round(doneSubs.reduce((sum, s) => sum + (s.percentScore || 0), 0) / doneSubs.length)
        : e.completedCount > 0
        ? Math.round(e.averageScore || 0)
        : '';
    const totalSecs =
      studentSubs.length > 0
        ? studentSubs.reduce((sum, s) => sum + (s.timeSpentSeconds || 0), 0)
        : e.totalTimeSpentSeconds || 0;
    const readings =
      studentSubs.length > 0
        ? studentSubs.filter((s) => s.readingCompleted).length
        : e.readingCompletedCount || 0;

    const perAssignment = published.flatMap((a) => {
      const sub = studentSubs.find((s) => s.assignmentId === a.id);
      if (!sub) return ['', ''];
      return [
        `${sub.scoreEarned}/${sub.pointsPossible}`,
        Math.round(((sub.timeSpentSeconds || 0) / 60) * 10) / 10,
      ];
    });

    return [
      e.studentName,
      e.studentEmail,
      e.status === 'active' ? 'Joined' : 'Invited',
      completed,
      total,
      rate,
      avg,
      formatDuration(totalSecs),
      Math.round((totalSecs / 60) * 10) / 10,
      readings,
      (e.parentEmails || []).join('; '),
      ...perAssignment,
    ];
  });

  const slug = classRoom.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'class';
  downloadCsvFile(`homeroom-gradebook-${slug}-${todayStamp()}.csv`, headers, rows);
}

export function exportAssignmentReportCsv(
  classRoom: ClassRoom,
  assignment: Assignment,
  enrollments: Enrollment[],
  submissions: Submission[]
): void {
  const headers = [
    'Class',
    'Assignment',
    'Due Date',
    'Student Name',
    'Student Email',
    'Status',
    'Score Earned',
    'Points Possible',
    'Percent (%)',
    'Reading Completed',
    'Time Spent',
    'Time Spent (minutes)',
    'Photos Attached',
    'Student Notes',
    'Teacher Feedback',
  ];

  const rows = enrollments.map((e) => {
    const sub = submissions.find(
      (s) => s.assignmentId === assignment.id && s.studentEmail === e.studentEmail
    );
    const secs = sub?.timeSpentSeconds || 0;
    return [
      classRoom.name,
      assignment.title,
      assignment.dueDate,
      e.studentName,
      e.studentEmail,
      sub ? sub.status.replace('_', ' ') : 'not started',
      sub ? sub.scoreEarned : '',
      assignment.pointsPossible,
      sub ? sub.percentScore : '',
      sub ? (sub.readingCompleted ? 'Yes' : 'No') : '',
      sub ? formatDuration(secs) : '—',
      sub ? Math.round((secs / 60) * 10) / 10 : '',
      sub ? (sub.photoIds || []).length : 0,
      sub ? sub.notes || '' : '',
      sub ? sub.teacherFeedback || '' : '',
    ];
  });

  const slug = assignment.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'assignment';
  downloadCsvFile(`homeroom-assignment-${slug}-${todayStamp()}.csv`, headers, rows);
}
