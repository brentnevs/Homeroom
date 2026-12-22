import { Timestamp } from 'firebase/firestore';

export type UserRole = 'teacher' | 'student' | 'parent';

export type ClassSubject =
  | 'Mathematics'
  | 'Science'
  | 'English & Literature'
  | 'History'
  | 'Languages'
  | 'Computer Science'
  | 'Arts'
  | 'General';

export type AcademicTerm = 'Fall' | 'Spring' | 'Full Year' | 'Summer';

export type BannerKey =
  | 'math'
  | 'science'
  | 'literature'
  | 'history'
  | 'languages'
  | 'cs'
  | 'arts'
  | 'general';

export type QuestionType =
  | 'multiple_choice'
  | 'short_answer'
  | 'photo_upload'
  | 'textbook_check';

export type AssignmentType = 'homework' | 'reading' | 'mixed';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  preferredRole: UserRole;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ClassRoom {
  id: string;
  teacherUid: string;
  teacherName: string;
  teacherEmail: string;
  sharedTeacherEmails: string[];
  name: string;
  subject: ClassSubject;
  academicYear: string;
  term: AcademicTerm;
  section: string;
  room: string;
  joinCode: string;
  bannerKey: BannerKey;
  archived: boolean;
  assignmentCount: number;
  studentCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ClassCode {
  code: string;
  classId: string;
  className: string;
  academicYear: string;
  subject: string;
  term: string;
  section: string;
  bannerKey: string;
  teacherUid: string;
  teacherName: string;
  active: boolean;
  createdAt?: Timestamp;
}

export interface ClassMember {
  id: string;
  classId: string;
  email: string;
  role: 'student' | 'parent' | 'co_teacher';
  linkedStudentEmails: string[];
  addedByUid: string;
  createdAt?: Timestamp;
}

export interface Enrollment {
  id: string;
  classId: string;
  teacherUid: string;
  teacherName: string;
  sharedTeacherEmails: string[];
  className: string;
  subject: string;
  academicYear: string;
  term: string;
  section: string;
  bannerKey: BannerKey;
  joinCode: string;
  studentEmail: string;
  studentName: string;
  studentUid: string;
  parentEmails: string[];
  status: 'invited' | 'active';
  joinMethod: 'invite' | 'code';
  joinCodeUsed: string;
  completedCount: number;
  totalAssignments: number;
  readingCompletedCount: number;
  averageScore: number;
  totalTimeSpentSeconds?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AssignmentQuestion {
  id: string;
  prompt: string;
  type: QuestionType;
  options: string[];
  correctAnswer: string;
  feedbackCorrect: string;
  feedbackIncorrect: string;
  points: number;
  caseSensitive: boolean;
}

export interface Assignment {
  id: string;
  classId: string;
  teacherUid: string;
  academicYear: string;
  title: string;
  instructions: string;
  dueDate: string;
  assignmentType: AssignmentType;
  pointsPossible: number;
  status: 'published' | 'draft';
  allowPhotoSubmission: boolean;
  revealCorrectAnswers: boolean;
  hasReading: boolean;
  readingBookTitle: string;
  readingChapter: string;
  readingPages: string;
  readingDurationMin: number;
  readingSummary: string;
  readingExternalUrl: string;
  questions: AssignmentQuestion[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SubmissionAnswer {
  questionId: string;
  answerText: string;
  selectedOption: string;
  isCorrect: boolean | null;
  autoFeedback: string;
  pointsEarned: number;
  hasPhoto: boolean;
  photoId: string;
}

export interface Submission {
  id: string;
  classId: string;
  assignmentId: string;
  teacherUid: string;
  academicYear: string;
  studentEmail: string;
  studentName: string;
  studentUid: string;
  status: 'in_progress' | 'submitted' | 'graded';
  readingCompleted: boolean;
  answers: SubmissionAnswer[];
  notes: string;
  photoIds: string[];
  scoreEarned: number;
  pointsPossible: number;
  percentScore: number;
  teacherFeedback: string;
  timeSpentSeconds?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SubmissionPhoto {
  id: string;
  classId: string;
  assignmentId: string;
  submissionId: string;
  studentEmail: string;
  studentUid: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  sizeBytes: number;
  dataUrl: string;
  caption: string;
  createdAt?: Timestamp;
}
