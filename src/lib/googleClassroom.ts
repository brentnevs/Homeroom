import { Assignment, ClassSubject } from '../types';

const BASE = 'https://classroom.googleapis.com/v1';

export class ClassroomApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface GCourse {
  id: string;
  name: string;
  section?: string;
  room?: string;
  descriptionHeading?: string;
  courseState?: string;
  enrollmentCode?: string;
  alternateLink?: string;
}

export interface GStudent {
  userId: string;
  profile: {
    id: string;
    name?: { fullName?: string; givenName?: string; familyName?: string };
    emailAddress?: string;
  };
}

export interface GGuardian {
  guardianId: string;
  guardianProfile?: {
    emailAddress?: string;
    name?: { fullName?: string };
  };
}

export interface GCourseWork {
  id: string;
  title: string;
  description?: string;
  maxPoints?: number;
  state?: string;
  dueDate?: { year: number; month: number; day: number };
  materials?: Array<{
    link?: { url?: string; title?: string };
    driveFile?: { driveFile?: { alternateLink?: string; title?: string } };
  }>;
  alternateLink?: string;
}

async function classroomFetch<T>(
  path: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let msg = `Google Classroom request failed (${res.status}).`;
    try {
      const body = await res.json();
      if (body?.error?.message) msg = body.error.message;
    } catch {
      // keep default message
    }
    throw new ClassroomApiError(res.status, msg);
  }

  return res.json() as Promise<T>;
}

export async function fetchClassroomCourses(accessToken: string): Promise<GCourse[]> {
  const data = await classroomFetch<{ courses?: GCourse[] }>(
    '/courses?teacherId=me&pageSize=50',
    accessToken
  );
  return (data.courses || []).filter(
    (c) => c.courseState !== 'DECLINED' && c.courseState !== 'PROVISIONED'
  );
}

export async function fetchClassroomRoster(
  accessToken: string,
  courseId: string
): Promise<GStudent[]> {
  const data = await classroomFetch<{ students?: GStudent[] }>(
    `/courses/${encodeURIComponent(courseId)}/students?pageSize=100`,
    accessToken
  );
  return data.students || [];
}

export async function fetchClassroomGuardians(
  accessToken: string,
  courseId: string,
  studentId: string
): Promise<string[]> {
  try {
    const data = await classroomFetch<{ guardians?: GGuardian[] }>(
      `/courses/${encodeURIComponent(courseId)}/students/${encodeURIComponent(studentId)}/guardians?pageSize=5`,
      accessToken
    );
    return (data.guardians || [])
      .map((g) => g.guardianProfile?.emailAddress?.trim().toLowerCase() || '')
      .filter(Boolean);
  } catch {
    // Gracefully skip if guardians aren't enabled for this school domain
    return [];
  }
}

export async function fetchClassroomCourseWork(
  accessToken: string,
  courseId: string
): Promise<GCourseWork[]> {
  const data = await classroomFetch<{ courseWork?: GCourseWork[] }>(
    `/courses/${encodeURIComponent(courseId)}/courseWork?pageSize=50`,
    accessToken
  );
  return data.courseWork || [];
}

export async function publishCourseWorkToClassroom(
  accessToken: string,
  courseId: string,
  assignment: Assignment
): Promise<GCourseWork> {
  const body: Record<string, unknown> = {
    title: assignment.title.slice(0, 140),
    description: [
      assignment.instructions,
      assignment.hasReading
        ? `\nTextbook reading: ${assignment.readingBookTitle}${assignment.readingChapter ? ` — ${assignment.readingChapter}` : ''}${assignment.readingPages ? ` (${assignment.readingPages})` : ''}`
        : '',
      assignment.hasReading && assignment.readingSummary
        ? `\n${assignment.readingSummary}`
        : '',
    ]
      .filter(Boolean)
      .join('\n')
      .slice(0, 3000),
    workType: 'ASSIGNMENT',
    state: 'PUBLISHED',
    maxPoints: assignment.pointsPossible || 10,
  };

  if (assignment.dueDate) {
    const parts = assignment.dueDate.split('-').map(Number);
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      body.dueDate = { year: parts[0], month: parts[1], day: parts[2] };
      body.dueTime = { hours: 23, minutes: 59 };
    }
  }

  if (assignment.readingExternalUrl && assignment.readingExternalUrl.startsWith('https://')) {
    body.materials = [
      {
        link: {
          url: assignment.readingExternalUrl,
          title: assignment.readingBookTitle || 'Textbook reading',
        },
      },
    ];
  }

  return classroomFetch<GCourseWork>(
    `/courses/${encodeURIComponent(courseId)}/courseWork`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
}

export function inferSubjectFromCourseName(name: string): ClassSubject {
  const lower = name.toLowerCase();
  if (/math|algebra|geometry|calculus|stat|trig/.test(lower)) return 'Mathematics';
  if (/bio|chem|physic|science|earth|enviro/.test(lower)) return 'Science';
  if (/eng|lit|writ|read|poetry|essay/.test(lower)) return 'English & Literature';
  if (/hist|gov|civic|econ|geog|social/.test(lower)) return 'History';
  if (/span|fren|latin|german|mandarin|lang|esl/.test(lower)) return 'Languages';
  if (/comp|code|program|cyber|robot|cs\b/.test(lower)) return 'Computer Science';
  if (/art|music|drama|theatre|band|choir|design/.test(lower)) return 'Arts';
  return 'General';
}

export function formatCourseWorkDueDate(item: GCourseWork): string {
  if (!item.dueDate) return '2027-01-31';
  const y = String(item.dueDate.year).padStart(4, '0');
  const m = String(item.dueDate.month).padStart(2, '0');
  const d = String(item.dueDate.day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function extractHttpsMaterialLink(item: GCourseWork): string {
  const mat = item.materials || [];
  for (const m of mat) {
    const link = m.link?.url || m.driveFile?.driveFile?.alternateLink || '';
    if (link.startsWith('https://')) return link.slice(0, 500);
  }
  return '';
}
