import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  GraduationCap,
  LogOut,
  Menu,
  Plus,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { auth, clearClassroomToken, googleProvider } from './lib/firebase';
import {
  ensureUserProfile,
  fetchAllTeacherEnrollments,
  fetchParentEnrollments,
  fetchStudentEnrollments,
  fetchTeacherClasses,
  updateUserRole,
} from './lib/store';
import { seedExampleWorkspace } from './lib/sampleData';
import { ClassRoom, Enrollment, UserProfile, UserRole } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthView, HomeroomMark } from './components/AuthView';
import { TeacherClassesHome } from './components/TeacherClassesHome';
import { TeacherClassDetail } from './components/TeacherClassDetail';
import { CrossYearProgressView } from './components/CrossYearProgressView';
import { CreateClassModal } from './components/CreateClassModal';
import { StudentAndParentHome } from './components/StudentAndParentHome';
import { GoogleClassroomModal, GoogleLogoIcon } from './components/GoogleClassroomModal';
import { TeacherReportsView } from './components/TeacherReportsView';

type TeacherSection = 'classes' | 'cross_year' | 'reports';

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('teacher');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Navigation
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [teacherSection, setTeacherSection] = useState<TeacherSection>('classes');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [crossYearSeedEmail, setCrossYearSeedEmail] = useState('');
  const [showCreateClass, setShowCreateClass] = useState(false);
  const [showClassroomImport, setShowClassroomImport] = useState(false);

  // Teacher data
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [teacherEnrollments, setTeacherEnrollments] = useState<Enrollment[]>([]);
  const [loadingTeacher, setLoadingTeacher] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Student & Parent data
  const [studentEnrollments, setStudentEnrollments] = useState<Enrollment[]>([]);
  const [parentEnrollments, setParentEnrollments] = useState<Enrollment[]>([]);
  const [loadingMember, setLoadingMember] = useState(false);

  const [globalError, setGlobalError] = useState('');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      if (!u || !u.email) {
        setProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const pendingRole = (window.sessionStorage.getItem('homeroom_role') as UserRole) || 'teacher';
        const prof = await ensureUserProfile(
          u.uid,
          u.email,
          u.displayName || u.email.split('@')[0],
          pendingRole
        );
        setProfile(prof);
        setActiveRole(prof.preferredRole);
        window.sessionStorage.removeItem('homeroom_role');
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load your profile.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const loadTeacherData = useCallback(async (uid: string, email: string) => {
    setLoadingTeacher(true);
    setGlobalError('');
    try {
      const [cls, enrs] = await Promise.all([
        fetchTeacherClasses(uid, email),
        fetchAllTeacherEnrollments(uid, email),
      ]);
      setClasses(cls);
      setTeacherEnrollments(enrs);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Could not load classes.');
    } finally {
      setLoadingTeacher(false);
    }
  }, []);

  const loadMemberData = useCallback(async (email: string, role: 'student' | 'parent') => {
    setLoadingMember(true);
    setGlobalError('');
    try {
      if (role === 'student') {
        const list = await fetchStudentEnrollments(email);
        setStudentEnrollments(list);
      } else {
        const list = await fetchParentEnrollments(email);
        setParentEnrollments(list);
      }
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Could not load enrollments.');
    } finally {
      setLoadingMember(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser || !profile) return;
    if (activeRole === 'teacher') {
      void loadTeacherData(firebaseUser.uid, profile.email);
    } else if (activeRole === 'student') {
      void loadMemberData(profile.email, 'student');
    } else {
      void loadMemberData(profile.email, 'parent');
    }
  }, [authReady, firebaseUser, profile, activeRole, loadTeacherData, loadMemberData]);

  async function handleSignIn(role: UserRole) {
    setSigningIn(true);
    setAuthError('');
    window.sessionStorage.setItem('homeroom_role', role);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.email) {
        const existing = await ensureUserProfile(
          result.user.uid,
          result.user.email,
          result.user.displayName || result.user.email.split('@')[0],
          role
        );
        if (existing.preferredRole !== role) {
          await updateUserRole(result.user.uid, role);
          setProfile({ ...existing, preferredRole: role });
        } else {
          setProfile(existing);
        }
        setActiveRole(role);
      }
    } catch (err) {
      window.sessionStorage.removeItem('homeroom_role');
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSwitchRole(nextRole: UserRole) {
    setActiveRole(nextRole);
    setSelectedClassId(null);
    setTeacherSection('classes');
    setMobileMenuOpen(false);
    if (firebaseUser && profile) {
      setProfile({ ...profile, preferredRole: nextRole });
      try {
        await updateUserRole(firebaseUser.uid, nextRole);
      } catch {
        // non-fatal preference update
      }
    }
  }

  async function handleSignOut() {
    setMobileMenuOpen(false);
    clearClassroomToken();
    await signOut(auth);
    setClasses([]);
    setTeacherEnrollments([]);
    setStudentEnrollments([]);
    setParentEnrollments([]);
    setSelectedClassId(null);
  }

  async function handleLoadSample() {
    if (!firebaseUser || !profile) return;
    setSeeding(true);
    setGlobalError('');
    try {
      await seedExampleWorkspace(firebaseUser.uid, profile.displayName, profile.email);
      await loadTeacherData(firebaseUser.uid, profile.email);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Could not load sample classes.');
    } finally {
      setSeeding(false);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center">
        <div className="text-sm text-[#67726B]">Loading Homeroom...</div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return <AuthView onSignIn={handleSignIn} error={authError} loading={signingIn} />;
  }

  const activeClass = classes.find((c) => c.id === selectedClassId) || null;
  const breadcrumb =
    activeRole === 'teacher'
      ? activeClass
        ? `Classes / ${activeClass.name}`
        : teacherSection === 'cross_year'
        ? 'Cross-Year Progress'
        : teacherSection === 'reports'
        ? 'Reports'
        : 'Classes'
      : activeRole === 'student'
      ? 'My Classes'
      : 'Shared Students';

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#FCFBF7] border-r border-[#E2DDD2] sticky top-0 h-screen print:hidden">
        <div className="h-16 px-5 flex items-center border-b border-[#E2DDD2]">
          <HomeroomMark />
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {activeRole === 'teacher' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setTeacherSection('classes');
                  setSelectedClassId(null);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  teacherSection === 'classes' && !selectedClassId
                    ? 'bg-[#EBF3EE] text-[#1F513F]'
                    : 'text-[#4A554E] hover:bg-[#F2EEE5] hover:text-[#1C241E]'
                }`}
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>Classes</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTeacherSection('cross_year');
                  setSelectedClassId(null);
                  setCrossYearSeedEmail('');
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  teacherSection === 'cross_year'
                    ? 'bg-[#EBF3EE] text-[#1F513F]'
                    : 'text-[#4A554E] hover:bg-[#F2EEE5] hover:text-[#1C241E]'
                }`}
              >
                <TrendingUp className="w-4 h-4 shrink-0" />
                <span>Cross-Year Progress</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTeacherSection('reports');
                  setSelectedClassId(null);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  teacherSection === 'reports'
                    ? 'bg-[#EBF3EE] text-[#1F513F]'
                    : 'text-[#4A554E] hover:bg-[#F2EEE5] hover:text-[#1C241E]'
                }`}
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span>Reports</span>
              </button>
              <button
                type="button"
                onClick={() => setShowClassroomImport(true)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap text-[#4A554E] hover:bg-[#F2EEE5] hover:text-[#1C241E]"
              >
                <GoogleLogoIcon className="w-4 h-4 shrink-0" />
                <span>Google Classroom</span>
              </button>

              {classes.length > 0 && (
                <div className="pt-5 mt-5 border-t border-[#E2DDD2]">
                  <div className="px-3 mb-2 text-xs font-medium text-[#67726B]">
                    Your classes
                  </div>
                  <div className="space-y-0.5 max-h-64 overflow-y-auto">
                    {classes.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedClassId(c.id);
                          setTeacherSection('classes');
                        }}
                        className={`w-full text-left px-3 py-1.5 rounded-md text-sm transition-colors truncate ${
                          selectedClassId === c.id
                            ? 'bg-[#EBF3EE] text-[#1F513F] font-medium'
                            : 'text-[#4A554E] hover:bg-[#F2EEE5] hover:text-[#1C241E]'
                        }`}
                      >
                        <span className="block truncate">{c.name}</span>
                        <span className="block text-[11px] text-[#67726B] tabular-nums">
                          {c.academicYear}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {activeRole === 'student' && (
            <div className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md bg-[#EBF3EE] text-[#1F513F]">
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>My Classes</span>
            </div>
          )}

          {activeRole === 'parent' && (
            <div className="flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md bg-[#EBF3EE] text-[#1F513F]">
              <Users className="w-4 h-4 shrink-0" />
              <span>Shared Students</span>
            </div>
          )}
        </nav>

        {/* Role switcher & account */}
        <div className="p-4 border-t border-[#E2DDD2] space-y-3">
          <div>
            <label htmlFor="role-switch" className="block text-[11px] font-medium text-[#67726B] mb-1">
              Workspace view
            </label>
            <select
              id="role-switch"
              value={activeRole}
              onChange={(e) => void handleSwitchRole(e.target.value as UserRole)}
              className="w-full px-2.5 py-1.5 text-xs font-medium bg-[#FAF8F3] border border-[#D4CEC0] rounded-md text-[#1C241E] focus:border-[#1F513F] outline-none"
            >
              <option value="teacher">Teacher view</option>
              <option value="student">Student view</option>
              <option value="parent">Parent view</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#1C241E] truncate">{profile.displayName}</div>
              <div className="text-[11px] text-[#67726B] truncate">{profile.email}</div>
            </div>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              title="Sign out"
              className="p-1.5 text-[#67726B] hover:text-[#1C241E] hover:bg-[#F2EEE5] rounded-md shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1C241E]/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-[#FCFBF7] h-full border-r border-[#E2DDD2] flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[#E2DDD2]">
              <HomeroomMark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-1.5 text-[#4A554E]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 p-4 space-y-2">
              {activeRole === 'teacher' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherSection('classes');
                      setSelectedClassId(null);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-sm font-medium rounded-md text-[#1C241E] hover:bg-[#F2EEE5]"
                  >
                    Classes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherSection('cross_year');
                      setSelectedClassId(null);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-sm font-medium rounded-md text-[#1C241E] hover:bg-[#F2EEE5]"
                  >
                    Cross-Year Progress
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTeacherSection('reports');
                      setSelectedClassId(null);
                      setMobileMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-sm font-medium rounded-md text-[#1C241E] hover:bg-[#F2EEE5]"
                  >
                    Reports
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setShowClassroomImport(true);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md text-[#1C241E] hover:bg-[#F2EEE5]"
                  >
                    <GoogleLogoIcon className="w-4 h-4 shrink-0" />
                    <span>Google Classroom</span>
                  </button>
                </>
              )}
              <div className="pt-4 border-t border-[#E2DDD2]">
                <label className="block text-xs text-[#67726B] mb-1">Workspace view</label>
                <select
                  value={activeRole}
                  onChange={(e) => void handleSwitchRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm border border-[#D4CEC0] rounded-md"
                >
                  <option value="teacher">Teacher view</option>
                  <option value="student">Student view</option>
                  <option value="parent">Parent view</option>
                </select>
              </div>
            </div>
            <div className="p-4 border-t border-[#E2DDD2] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{profile.displayName}</div>
                <div className="text-[11px] text-[#67726B] truncate">{profile.email}</div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="text-xs font-medium text-[#B91C1C] px-2 py-1"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-[#FCFBF7]/95 backdrop-blur-[2px] border-b border-[#E2DDD2] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 text-[#4A554E] hover:text-[#1C241E] rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-medium text-[#4A554E] truncate">
              {breadcrumb}
            </div>
          </div>

          {activeRole === 'teacher' && !activeClass && (
            <button
              type="button"
              onClick={() => setShowCreateClass(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New class
            </button>
          )}
        </header>

        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 py-8">
          {globalError && (
            <div className="mb-6 p-3.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
              {globalError}
            </div>
          )}

          {activeRole === 'teacher' ? (
            activeClass ? (
              <TeacherClassDetail
                classRoom={activeClass}
                currentUid={firebaseUser.uid}
                currentEmail={profile.email}
                onBack={() => {
                  setSelectedClassId(null);
                  void loadTeacherData(firebaseUser.uid, profile.email);
                }}
                onClassDeleted={(classId) => {
                  setClasses((prev) => prev.filter((c) => c.id !== classId));
                  setTeacherEnrollments((prev) => prev.filter((e) => e.classId !== classId));
                  setSelectedClassId(null);
                }}
                onClassUpdated={(updated) => {
                  setClasses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
                }}
                onInspectCrossYear={(studentEmail) => {
                  setCrossYearSeedEmail(studentEmail);
                  setSelectedClassId(null);
                  setTeacherSection('cross_year');
                  void loadTeacherData(firebaseUser.uid, profile.email);
                }}
              />
            ) : teacherSection === 'cross_year' ? (
              <CrossYearProgressView
                enrollments={teacherEnrollments}
                classes={classes}
                loading={loadingTeacher}
                initialStudentEmail={crossYearSeedEmail}
                onOpenClass={(classId) => {
                  setSelectedClassId(classId);
                  setTeacherSection('classes');
                }}
              />
            ) : teacherSection === 'reports' ? (
              <TeacherReportsView
                classes={classes}
                enrollments={teacherEnrollments}
                loading={loadingTeacher}
                onOpenClass={(classId) => {
                  setSelectedClassId(classId);
                  setTeacherSection('classes');
                }}
                onInspectStudent={(studentEmail) => {
                  setCrossYearSeedEmail(studentEmail);
                  setSelectedClassId(null);
                  setTeacherSection('cross_year');
                }}
              />
            ) : (
              <TeacherClassesHome
                classes={classes}
                allEnrollments={teacherEnrollments}
                loading={loadingTeacher}
                seeding={seeding}
                onCreateClass={() => setShowCreateClass(true)}
                onOpenClassroomImport={() => setShowClassroomImport(true)}
                onOpenClass={(room) => setSelectedClassId(room.id)}
                onLoadSample={() => void handleLoadSample()}
              />
            )
          ) : activeRole === 'student' ? (
            <StudentAndParentHome
              mode="student"
              userUid={firebaseUser.uid}
              userEmail={profile.email}
              userName={profile.displayName}
              enrollments={studentEnrollments}
              loading={loadingMember}
              onEnrollmentAdded={(enr) => {
                setStudentEnrollments((prev) => {
                  const next = prev.filter((item) => item.id !== enr.id);
                  return [enr, ...next];
                });
              }}
              onEnrollmentUpdated={(enr) => {
                setStudentEnrollments((prev) => prev.map((item) => (item.id === enr.id ? enr : item)));
              }}
            />
          ) : (
            <StudentAndParentHome
              mode="parent"
              userUid={firebaseUser.uid}
              userEmail={profile.email}
              userName={profile.displayName}
              enrollments={parentEnrollments}
              loading={loadingMember}
              onEnrollmentAdded={() => {}}
              onEnrollmentUpdated={(enr) => {
                setParentEnrollments((prev) => prev.map((item) => (item.id === enr.id ? enr : item)));
              }}
            />
          )}
        </main>
      </div>

      {showCreateClass && (
        <CreateClassModal
          teacherUid={firebaseUser.uid}
          teacherName={profile.displayName}
          teacherEmail={profile.email}
          onClose={() => setShowCreateClass(false)}
          onCreated={(room) => {
            setClasses((prev) => [room, ...prev]);
            setShowCreateClass(false);
            setSelectedClassId(room.id);
          }}
        />
      )}

      {showClassroomImport && (
        <GoogleClassroomModal
          mode="import"
          teacherUid={firebaseUser.uid}
          teacherName={profile.displayName}
          teacherEmail={profile.email}
          existingClasses={classes}
          onClose={() => setShowClassroomImport(false)}
          onImported={(room) => {
            setClasses((prev) => [room, ...prev.filter((c) => c.id !== room.id)]);
            void loadTeacherData(firebaseUser.uid, profile.email);
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
