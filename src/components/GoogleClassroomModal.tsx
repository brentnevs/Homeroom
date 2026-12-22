import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import { Assignment, ClassRoom } from '../types';
import {
  clearClassroomToken,
  connectGoogleClassroom,
  getClassroomToken,
} from '../lib/firebase';
import {
  ClassroomApiError,
  extractHttpsMaterialLink,
  fetchClassroomCourses,
  fetchClassroomCourseWork,
  fetchClassroomGuardians,
  fetchClassroomRoster,
  formatCourseWorkDueDate,
  GCourse,
  inferSubjectFromCourseName,
  publishCourseWorkToClassroom,
} from '../lib/googleClassroom';
import { createClassRoom, inviteStudentByEmail, saveAssignment } from '../lib/store';
import { ACADEMIC_YEARS, generateId } from '../lib/validation';

export function GoogleLogoIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

interface GoogleClassroomModalProps {
  mode: 'import' | 'publish';
  teacherUid: string;
  teacherName: string;
  teacherEmail: string;
  existingClasses?: ClassRoom[];
  assignmentToPublish?: Assignment | null;
  onClose: () => void;
  onImported?: (room: ClassRoom) => void;
  onPublished?: (courseName: string, externalLink?: string) => void;
}

export function GoogleClassroomModal({
  mode,
  teacherUid,
  teacherName,
  teacherEmail,
  assignmentToPublish,
  onClose,
  onImported,
  onPublished,
}: GoogleClassroomModalProps) {
  const [token, setToken] = useState<string | null>(() => getClassroomToken());
  const [connecting, setConnecting] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [courses, setCourses] = useState<GCourse[]>([]);
  const [error, setError] = useState('');
  const [authExpired, setAuthExpired] = useState(false);

  // Import preferences
  const [includeRoster, setIncludeRoster] = useState(true);
  const [includeGuardians, setIncludeGuardians] = useState(true);
  const [includeWork, setIncludeWork] = useState(true);
  const [academicYear, setAcademicYear] = useState(ACADEMIC_YEARS[0]);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState('');
  const [importDone, setImportDone] = useState<string | null>(null);

  // Publish confirmation state (MANDATORY explicit confirmation before mutating Google Classroom)
  const [confirmCourse, setConfirmCourse] = useState<GCourse | null>(null);
  const [publishing, setPublishing] = useState(false);

  const loadCourses = useCallback(async (accessToken: string) => {
    setLoadingCourses(true);
    setError('');
    setAuthExpired(false);
    try {
      const list = await fetchClassroomCourses(accessToken);
      setCourses(list);
    } catch (err) {
      if (err instanceof ClassroomApiError && err.status === 401) {
        clearClassroomToken();
        setToken(null);
        setAuthExpired(true);
        setError('Your Google Classroom session expired. Please reconnect.');
      } else {
        setError(
          err instanceof Error ? err.message : 'Unable to fetch your Google Classroom courses.'
        );
      }
    } finally {
      setLoadingCourses(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void loadCourses(token);
    }
  }, [token, loadCourses]);

  async function handleConnect() {
    setConnecting(true);
    setError('');
    setAuthExpired(false);
    try {
      const res = await connectGoogleClassroom();
      setToken(res.accessToken);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setConnecting(false);
    }
  }

  async function handleImportCourse(course: GCourse) {
    if (!token) return;
    setImportingId(course.id);
    setError('');
    setImportDone(null);
    setImportStatus('Creating class in Homeroom...');

    try {
      const newRoom = await createClassRoom({
        name: course.name,
        subject: inferSubjectFromCourseName(course.name),
        academicYear,
        term: 'Full Year',
        section: (course.section || '').slice(0, 40),
        room: (course.room || '').slice(0, 40),
        teacherUid,
        teacherName,
        teacherEmail,
      });

      let assignmentTotal = 0;
      if (includeWork) {
        setImportStatus('Importing assignments from Google Classroom...');
        const works = await fetchClassroomCourseWork(token, course.id);
        for (const w of works.slice(0, 20)) {
          const link = extractHttpsMaterialLink(w);
          await saveAssignment({ ...newRoom, assignmentCount: assignmentTotal }, {
            title: (w.title || 'Untitled assignment').slice(0, 140),
            instructions: (w.description || '').slice(0, 3000),
            dueDate: formatCourseWorkDueDate(w),
            assignmentType: link ? 'mixed' : 'homework',
            pointsPossible: typeof w.maxPoints === 'number' && w.maxPoints > 0 ? w.maxPoints : 10,
            status: 'published',
            allowPhotoSubmission: true,
            revealCorrectAnswers: true,
            hasReading: Boolean(link),
            readingBookTitle: link ? 'Attached Google Classroom material' : '',
            readingChapter: '',
            readingPages: '',
            readingDurationMin: 0,
            readingSummary: '',
            readingExternalUrl: link,
            questions: [
              {
                id: generateId('q'),
                prompt: 'Complete this assignment and share a short summary or photo of your work.',
                type: 'photo_upload',
                options: [],
                correctAnswer: '',
                feedbackCorrect: '',
                feedbackIncorrect: '',
                points: typeof w.maxPoints === 'number' && w.maxPoints > 0 ? w.maxPoints : 10,
                caseSensitive: false,
              },
            ],
          });
          assignmentTotal += 1;
        }
      }

      let studentTotal = 0;
      let guardianTotal = 0;
      if (includeRoster) {
        setImportStatus('Importing student roster...');
        const students = await fetchClassroomRoster(token, course.id);
        for (const st of students) {
          const email = st.profile?.emailAddress?.trim().toLowerCase();
          if (!email) continue;
          let parentEmail = '';
          if (includeGuardians) {
            const gs = await fetchClassroomGuardians(token, course.id, st.userId);
            if (gs[0]) {
              parentEmail = gs[0];
              guardianTotal += 1;
            }
          }
          await inviteStudentByEmail(
            { ...newRoom, studentCount: studentTotal },
            email,
            st.profile?.name?.fullName || email.split('@')[0],
            parentEmail,
            teacherUid,
            assignmentTotal
          );
          studentTotal += 1;
        }
      }

      const finalRoom: ClassRoom = {
        ...newRoom,
        assignmentCount: assignmentTotal,
        studentCount: studentTotal,
      };
      setImportDone(
        `Imported "${course.name}" with ${studentTotal} students${guardianTotal ? `, ${guardianTotal} parents` : ''}, and ${assignmentTotal} assignments.`
      );
      setImportStatus('');
      onImported?.(finalRoom);
    } catch (err) {
      if (err instanceof ClassroomApiError && err.status === 401) {
        clearClassroomToken();
        setToken(null);
        setAuthExpired(true);
        setError('Your Google Classroom session expired. Please reconnect.');
      } else {
        setError(err instanceof Error ? err.message : 'Import failed.');
      }
      setImportStatus('');
    } finally {
      setImportingId(null);
    }
  }

  async function handleConfirmPublish() {
    if (!token || !confirmCourse || !assignmentToPublish) return;
    setPublishing(true);
    setError('');
    try {
      const created = await publishCourseWorkToClassroom(
        token,
        confirmCourse.id,
        assignmentToPublish
      );
      onPublished?.(confirmCourse.name, created.alternateLink);
      setConfirmCourse(null);
      onClose();
    } catch (err) {
      if (err instanceof ClassroomApiError && err.status === 401) {
        clearClassroomToken();
        setToken(null);
        setAuthExpired(true);
        setConfirmCourse(null);
        setError('Your Google Classroom session expired. Please reconnect.');
      } else {
        setError(err instanceof Error ? err.message : 'Could not post assignment.');
      }
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#1C241E]/45 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-white border border-[#E2DDD2] rounded-xl shadow-xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gc-modal-title"
      >
        <div className="flex items-center justify-between px-6 py-4 bg-[#FCFBF7] border-b border-[#E2DDD2]">
          <div>
            <h2 id="gc-modal-title" className="font-display text-lg font-semibold text-[#1C241E]">
              {mode === 'publish' ? 'Post assignment to Google Classroom' : 'Import from Google Classroom'}
            </h2>
            <p className="text-xs text-[#67726B] mt-0.5">
              {mode === 'publish' && assignmentToPublish
                ? assignmentToPublish.title
                : 'Sync your classes, student rosters, guardian emails, and coursework.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Google Classroom modal"
            className="p-1.5 text-[#67726B] hover:text-[#1C241E] rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {!token ? (
            <div className="py-8 text-center max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#EBF3EE] flex items-center justify-center mx-auto">
                <BookOpen className="w-6 h-6 text-[#1F513F]" />
              </div>
              <h3 className="font-display text-lg font-semibold text-[#1C241E]">
                Connect your Google Classroom account
              </h3>
              <p className="text-sm text-[#4A554E] leading-relaxed">
                Grant Homeroom permission to view your Google Classroom courses, student emails, linked guardians, and assignments so you can import rosters or publish homework directly.
              </p>
              <button
                type="button"
                disabled={connecting}
                onClick={() => void handleConnect()}
                className="inline-flex items-center justify-center gap-3 px-5 py-2.5 text-sm font-medium text-[#1C241E] bg-white border border-[#D4CEC0] rounded-lg hover:bg-[#FAF8F3] shadow-xs transition-colors disabled:opacity-60"
              >
                <GoogleLogoIcon className="w-4 h-4" />
                <span>{connecting ? 'Connecting...' : 'Sign in with Google'}</span>
              </button>
              {authExpired && (
                <p className="text-xs text-[#B45309]">
                  Session expired — reconnect to continue.
                </p>
              )}
            </div>
          ) : confirmCourse && assignmentToPublish ? (
            <div className="space-y-4 py-2">
              <div className="p-4 rounded-xl bg-[#FEF3C7]/60 border border-[#FCD34D]/60 text-sm text-[#1C241E] space-y-2">
                <div className="font-semibold">Confirm posting to Google Classroom</div>
                <p className="text-[#4A554E]">
                  This will immediately create a published assignment in{' '}
                  <span className="font-semibold text-[#1C241E]">{confirmCourse.name}</span>{' '}
                  visible to all enrolled students.
                </p>
                <div className="pt-2 text-xs text-[#4A554E] space-y-1 tabular-nums">
                  <div>Assignment: <span className="font-medium text-[#1C241E]">{assignmentToPublish.title}</span></div>
                  <div>Points: <span className="font-medium text-[#1C241E]">{assignmentToPublish.pointsPossible}</span></div>
                  <div>Due date: <span className="font-medium text-[#1C241E]">{assignmentToPublish.dueDate || 'None'}</span></div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => setConfirmCourse(null)}
                  className="px-4 py-2 text-sm font-medium text-[#4A554E] hover:bg-[#F2EEE5] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handleConfirmPublish()}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-lg hover:bg-[#163B2E] disabled:opacity-60 whitespace-nowrap"
                >
                  {publishing ? 'Posting...' : 'Post to Google Classroom'}
                </button>
              </div>
            </div>
          ) : (
            <>
              {mode === 'import' && (
                <div className="p-4 rounded-xl bg-[#FAF8F3] border border-[#E2DDD2] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-[#1C241E]">Import options</span>
                    <select
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      aria-label="Academic year for imported classes"
                      className="px-2.5 py-1 text-xs border border-[#D4CEC0] rounded-md bg-white text-[#1C241E] tabular-nums"
                    >
                      {ACADEMIC_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-5 text-xs text-[#4A554E]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeRoster}
                        onChange={(e) => setIncludeRoster(e.target.checked)}
                        className="accent-[#1F513F]"
                      />
                      <span>Student roster (emails)</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeGuardians}
                        onChange={(e) => setIncludeGuardians(e.target.checked)}
                        disabled={!includeRoster}
                        className="accent-[#1F513F]"
                      />
                      <span>Guardian emails</span>
                    </label>
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeWork}
                        onChange={(e) => setIncludeWork(e.target.checked)}
                        className="accent-[#1F513F]"
                      />
                      <span>Assignments</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="text-xs font-medium text-[#67726B] tabular-nums">
                  {loadingCourses ? 'Loading classes...' : `${courses.length} Google Classroom ${courses.length === 1 ? 'course' : 'courses'}`}
                </div>
                <button
                  type="button"
                  disabled={loadingCourses}
                  onClick={() => void loadCourses(token)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F513F] hover:underline"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>

              {loadingCourses ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-16 bg-[#FAF8F3] border border-[#E2DDD2] rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : courses.length === 0 ? (
                <div className="py-10 text-center border border-[#E2DDD2] rounded-xl bg-[#FAF8F3]">
                  <Users className="w-8 h-8 text-[#67726B] mx-auto mb-2 stroke-[1.5]" />
                  <p className="text-sm font-medium text-[#1C241E]">No taught courses found</p>
                  <p className="text-xs text-[#67726B] mt-1">
                    Make sure you connected the Google account you teach with in Google Classroom.
                  </p>
                </div>
              ) : (
                <div className="border border-[#E2DDD2] rounded-xl divide-y divide-[#E2DDD2] overflow-hidden">
                  {courses.map((course) => (
                    <div
                      key={course.id}
                      className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF8F3] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#1C241E] truncate">
                          {course.name}
                        </div>
                        <div className="text-xs text-[#67726B] truncate tabular-nums">
                          {course.section || 'No section'}
                          {course.room ? ` · ${course.room}` : ''}
                          {course.enrollmentCode ? ` · Code ${course.enrollmentCode}` : ''}
                          {course.courseState === 'ARCHIVED' ? ' · Archived' : ''}
                        </div>
                      </div>
                      {mode === 'import' ? (
                        <button
                          type="button"
                          disabled={importingId !== null}
                          onClick={() => void handleImportCourse(course)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1F513F] rounded-lg hover:bg-[#163B2E] disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {importingId === course.id ? 'Importing...' : 'Import'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCourse(course)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1F513F] rounded-lg hover:bg-[#163B2E] whitespace-nowrap shrink-0"
                        >
                          Select course
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {importStatus && (
                <div className="text-xs text-[#1F513F] font-medium">{importStatus}</div>
              )}
              {importDone && (
                <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#15803D] font-medium flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{importDone}</span>
                </div>
              )}
            </>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
