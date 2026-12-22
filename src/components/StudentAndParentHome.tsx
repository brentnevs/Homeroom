import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, Clock, Plus, UserPlus } from 'lucide-react';
import { Assignment, Enrollment, Submission } from '../types';
import {
  claimInvitedEnrollment,
  fetchAssignments,
  fetchSubmissionsForClass,
  joinClassByCode,
  linkParentEmail,
  lookupClassCode,
} from '../lib/store';
import { formatShortDate } from '../lib/validation';
import { ClassBanner } from './ClassBanner';
import { ProgressBar } from './ProgressBar';
import { StudentAssignmentView } from './StudentAssignmentView';

interface StudentAndParentHomeProps {
  mode: 'student' | 'parent';
  userUid: string;
  userEmail: string;
  userName: string;
  enrollments: Enrollment[];
  loading: boolean;
  onEnrollmentAdded: (enr: Enrollment) => void;
  onEnrollmentUpdated: (enr: Enrollment) => void;
}

export function StudentAndParentHome({
  mode,
  userUid,
  userEmail,
  userName,
  enrollments,
  loading,
  onEnrollmentAdded,
  onEnrollmentUpdated,
}: StudentAndParentHomeProps) {
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinMsg, setJoinMsg] = useState('');
  const [error, setError] = useState('');

  const [selectedEnrollment, setSelectedEnrollment] = useState<Enrollment | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loadingClass, setLoadingClass] = useState(false);
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);

  // Student linking own parent
  const [parentEmailInput, setParentEmailInput] = useState('');
  const [parentMsg, setParentMsg] = useState('');

  useEffect(() => {
    if (!selectedEnrollment) return;
    let active = true;
    setLoadingClass(true);
    setError('');

    const init = async () => {
      try {
        if (mode === 'student' && (selectedEnrollment.status === 'invited' || !selectedEnrollment.studentUid)) {
          await claimInvitedEnrollment(selectedEnrollment, userUid, userName);
          onEnrollmentUpdated({ ...selectedEnrollment, studentUid: userUid, status: 'active' });
        }
        const [asgs, subs] = await Promise.all([
          fetchAssignments(selectedEnrollment.classId),
          fetchSubmissionsForClass(selectedEnrollment.classId, {
            studentEmail: selectedEnrollment.studentEmail,
          }),
        ]);
        if (active) {
          setAssignments(asgs.filter((a) => a.status === 'published'));
          setSubmissions(subs);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Could not load class assignments.');
      } finally {
        if (active) setLoadingClass(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [selectedEnrollment, mode, userUid, userName, onEnrollmentUpdated]);

  async function handleJoinByCode(e: React.FormEvent) {
    e.preventDefault();
    const code = joinCodeInput.trim().toUpperCase();
    if (code.length !== 6) {
      setError('Enter the 6-character classroom join code.');
      return;
    }
    setJoining(true);
    setError('');
    setJoinMsg('');
    try {
      const codeInfo = await lookupClassCode(code);
      if (!codeInfo) {
        setError('No active class matches that join code.');
        setJoining(false);
        return;
      }
      const enr = await joinClassByCode(codeInfo, userUid, userEmail, userName);
      onEnrollmentAdded(enr);
      setJoinCodeInput('');
      setJoinMsg(`Joined ${enr.className} (${enr.academicYear}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join class.');
    } finally {
      setJoining(false);
    }
  }

  async function handleShareParent(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEnrollment) return;
    setParentMsg('');
    setError('');
    try {
      const updated = await linkParentEmail(selectedEnrollment, parentEmailInput, userUid, true);
      const nextEnr = { ...selectedEnrollment, parentEmails: updated };
      setSelectedEnrollment(nextEnr);
      onEnrollmentUpdated(nextEnr);
      setParentEmailInput('');
      setParentMsg('Parent email added for read-only progress updates.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link parent email.');
    }
  }

  if (selectedEnrollment && activeAssignment) {
    const existingSub =
      submissions.find((s) => s.assignmentId === activeAssignment.id) || null;
    return (
      <StudentAssignmentView
        enrollment={selectedEnrollment}
        assignment={activeAssignment}
        existingSubmission={existingSub}
        studentUid={userUid}
        allAssignmentsCount={assignments.length}
        otherSubmissions={submissions}
        readOnly={mode === 'parent'}
        onBack={() => setActiveAssignment(null)}
        onSaved={(updated) => {
          setSubmissions((prev) => {
            const next = prev.filter((s) => s.id !== updated.id);
            return [...next, updated];
          });
          const merged = [
            ...submissions.filter((s) => s.id !== updated.id),
            updated,
          ];
          const done = merged.filter((s) => s.status === 'submitted' || s.status === 'graded');
          const totalTime = merged.reduce((sum, s) => sum + (s.timeSpentSeconds || 0), 0);
          const avg =
            done.length > 0
              ? Math.round(done.reduce((sum, s) => sum + (s.percentScore || 0), 0) / done.length)
              : 0;
          const nextEnr = {
            ...selectedEnrollment,
            completedCount: done.length,
            totalAssignments: assignments.length,
            averageScore: avg,
            totalTimeSpentSeconds: totalTime,
          };
          setSelectedEnrollment(nextEnr);
          onEnrollmentUpdated(nextEnr);
        }}
      />
    );
  }

  if (selectedEnrollment) {
    const doneCount = submissions.filter(
      (s) => s.status === 'submitted' || s.status === 'graded'
    ).length;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => {
            setSelectedEnrollment(null);
            setAssignments([]);
            setSubmissions([]);
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A554E] hover:text-[#1C241E]"
        >
          <ArrowLeft className="w-4 h-4" />
          {mode === 'parent' ? 'All shared classes' : 'My classes'}
        </button>

        <div className="bg-white border border-[#E2DDD2] rounded-xl overflow-hidden">
          <ClassBanner
            bannerKey={selectedEnrollment.bannerKey}
            title={selectedEnrollment.className}
            className="h-32 sm:h-36"
          />
          <div className="p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <div className="text-xs text-[#67726B] tabular-nums">
                {selectedEnrollment.academicYear} · {selectedEnrollment.term} · {selectedEnrollment.teacherName}
                {mode === 'parent' ? ` · Viewing ${selectedEnrollment.studentName}` : ''}
              </div>
              <h1 className="font-display text-2xl font-semibold text-[#1C241E] mt-1">
                {selectedEnrollment.className}
              </h1>
            </div>
            <div className="w-full sm:w-64">
              <ProgressBar
                completed={doneCount}
                total={assignments.length || selectedEnrollment.totalAssignments}
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
            {error}
          </div>
        )}

        {loadingClass ? (
          <div className="h-48 bg-white border border-[#E2DDD2] rounded-xl animate-pulse" />
        ) : assignments.length === 0 ? (
          <div className="bg-white border border-[#E2DDD2] rounded-xl p-10 text-center">
            <BookOpen className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2 stroke-[1.5]" />
            <p className="text-sm text-[#4A554E]">No homework or readings posted yet.</p>
          </div>
        ) : (
          <div className="bg-white border border-[#E2DDD2] rounded-xl divide-y divide-[#E2DDD2]">
            {assignments.map((asg) => {
              const sub = submissions.find((s) => s.assignmentId === asg.id);
              const done = sub && (sub.status === 'submitted' || sub.status === 'graded');
              return (
                <button
                  key={asg.id}
                  type="button"
                  onClick={() => setActiveAssignment(asg)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#FAF8F3] text-left transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-[#67726B] tabular-nums">
                      Due {formatShortDate(asg.dueDate)}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {asg.pointsPossible} pts
                      {asg.hasReading ? ' · Textbook reading' : ''}
                    </div>
                    <h3 className="text-base font-semibold text-[#1C241E] mt-0.5 truncate">
                      {asg.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-medium shrink-0">
                    {done ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                        <span className="text-[#15803D] font-mono tabular-nums">
                          {sub.percentScore}%
                        </span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-4 h-4 text-[#B45309]" />
                        <span className="text-[#B45309]">
                          {sub?.status === 'in_progress' ? 'Draft' : 'To do'}
                        </span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Student can also share progress with a parent */}
        {mode === 'student' && (
          <form
            onSubmit={handleShareParent}
            className="bg-white border border-[#E2DDD2] rounded-xl p-5 space-y-3 max-w-xl"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1C241E]">
              <UserPlus className="w-4 h-4 text-[#1F513F]" />
              <span>Share progress with a parent or guardian</span>
            </div>
            {selectedEnrollment.parentEmails.length > 0 && (
              <div className="text-xs text-[#4A554E]">
                Currently shared with: {selectedEnrollment.parentEmails.join(', ')}
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={parentEmailInput}
                onChange={(e) => setParentEmailInput(e.target.value)}
                placeholder="parent@email.com"
                className="flex-1 px-3 py-1.5 text-sm border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none"
              />
              <button
                type="submit"
                className="px-4 py-1.5 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] whitespace-nowrap"
              >
                Share
              </button>
            </div>
            {parentMsg && <p className="text-xs font-medium text-[#15803D]">{parentMsg}</p>}
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#1C241E]">
            {mode === 'parent' ? 'Shared student progress' : 'My classes'}
          </h1>
          <p className="text-sm text-[#4A554E] mt-1">
            {mode === 'parent'
              ? `Signed in as ${userEmail}. View completion bars, readings, and teacher feedback for linked students.`
              : 'Open a class to complete homework, read textbook excerpts, or join a new class with your code.'}
          </p>
        </div>
      </div>

      {/* Join by code form for students */}
      {mode === 'student' && (
        <form
          onSubmit={handleJoinByCode}
          className="bg-white border border-[#E2DDD2] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-3 max-w-xl"
        >
          <div className="flex-1">
            <label htmlFor="join-code-input" className="block text-xs font-medium text-[#67726B] mb-1">
              Have a classroom join code?
            </label>
            <input
              id="join-code-input"
              type="text"
              maxLength={6}
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. ALG402"
              className="w-full px-3 py-2 text-sm font-mono uppercase tracking-widest border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={joining}
            className="sm:self-end inline-flex items-center justify-center gap-1.5 px-5 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {joining ? 'Joining...' : 'Join class'}
          </button>
        </form>
      )}

      {error && (
        <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {error}
        </div>
      )}
      {joinMsg && (
        <div className="p-3 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#15803D] font-medium">
          {joinMsg}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2].map((n) => (
            <div key={n} className="h-60 bg-white border border-[#E2DDD2] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : enrollments.length === 0 ? (
        <div className="bg-white border border-[#E2DDD2] rounded-xl px-6 py-12 text-center max-w-xl">
          <BookOpen className="w-9 h-9 text-[#9CA3AF] mx-auto mb-3 stroke-[1.5]" />
          <h2 className="font-display text-lg font-semibold text-[#1C241E]">
            {mode === 'parent' ? 'No linked students yet' : 'No classes yet'}
          </h2>
          <p className="text-sm text-[#4A554E] mt-1.5">
            {mode === 'parent'
              ? `Ask your student's teacher to share ${userEmail} on their student roster to see homework progress here.`
              : `Enter a 6-character classroom code above or ask your teacher to invite ${userEmail}.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {enrollments.map((enr) => (
            <button
              key={enr.id}
              type="button"
              onClick={() => setSelectedEnrollment(enr)}
              className="group bg-white border border-[#E2DDD2] rounded-xl overflow-hidden text-left hover:border-[#1F513F]/50 transition-colors flex flex-col"
            >
              <ClassBanner bannerKey={enr.bannerKey} title={enr.className} className="h-32" />
              <div className="p-5 flex-1 flex flex-col w-full">
                <div className="text-xs text-[#67726B] tabular-nums">
                  {enr.academicYear} · {enr.term}
                  {mode === 'parent' ? ` · ${enr.studentName}` : ''}
                </div>
                <h2 className="font-display text-lg font-semibold text-[#1C241E] mt-1 group-hover:text-[#1F513F] truncate">
                  {enr.className}
                </h2>
                <p className="text-xs text-[#4A554E] mt-0.5">{enr.teacherName}</p>
                <div className="mt-5">
                  <ProgressBar
                    completed={enr.completedCount || 0}
                    total={enr.totalAssignments || 0}
                    compact
                  />
                </div>
                <div className="mt-4 pt-3 border-t border-[#E2DDD2] flex items-center justify-between text-xs text-[#67726B] tabular-nums">
                  <span>{enr.completedCount > 0 ? `${enr.averageScore}% avg` : 'Pending work'}</span>
                  <span className="text-[#1F513F] font-medium">
                    {mode === 'parent' ? 'View progress' : 'Open class'}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
