import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Download,
  Edit3,
  Plus,
  Trash2,
  UserPlus,
  Users,
  ExternalLink,
} from 'lucide-react';
import { Assignment, ClassRoom, Enrollment, Submission } from '../types';
import {
  addCoTeacherToClass,
  deleteAssignment,
  deleteClassRoom,
  fetchAssignments,
  fetchClassEnrollments,
  fetchSubmissionsForClass,
  inviteStudentByEmail,
  linkParentEmail,
  removeEnrollment,
} from '../lib/store';
import { formatDuration, formatShortDate } from '../lib/validation';
import { ProgressBar } from './ProgressBar';
import { ClassBanner } from './ClassBanner';
import { AssignmentComposerModal } from './AssignmentComposerModal';
import { SubmissionReviewModal } from './SubmissionReviewModal';
import { GoogleClassroomModal, GoogleLogoIcon } from './GoogleClassroomModal';
import { exportAssignmentReportCsv, exportClassGradebookCsv } from '../lib/csvExport';

interface TeacherClassDetailProps {
  classRoom: ClassRoom;
  currentUid: string;
  currentEmail: string;
  onBack: () => void;
  onClassDeleted: (classId: string) => void;
  onClassUpdated: (room: ClassRoom) => void;
  onInspectCrossYear: (studentEmail: string) => void;
}

type DetailTab = 'assignments' | 'students' | 'settings';

export function TeacherClassDetail({
  classRoom,
  currentUid,
  currentEmail,
  onBack,
  onClassDeleted,
  onClassUpdated,
  onInspectCrossYear,
}: TeacherClassDetailProps) {
  const isOwner = classRoom.teacherUid === currentUid;
  const [tab, setTab] = useState<DetailTab>('assignments');
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [copiedCode, setCopiedCode] = useState(false);
  const [showComposer, setShowComposer] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [reviewSubmission, setReviewSubmission] = useState<{
    assignment: Assignment;
    submission: Submission;
    enrollment?: Enrollment;
  } | null>(null);
  const [publishTarget, setPublishTarget] = useState<Assignment | null>(null);
  const [publishNotice, setPublishNotice] = useState<{
    message: string;
    link?: string;
  } | null>(null);

  // Invite student form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteParent, setInviteParent] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState('');

  // Link parent inline
  const [linkingStudentId, setLinkingStudentId] = useState<string | null>(null);
  const [newParentEmail, setNewParentEmail] = useState('');

  // Co-teacher invite
  const [coTeacherEmail, setCoTeacherEmail] = useState('');
  const [coTeacherMsg, setCoTeacherMsg] = useState('');

  const [confirmDeleteClass, setConfirmDeleteClass] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [asgs, enrs, subs] = await Promise.all([
        fetchAssignments(classRoom.id),
        fetchClassEnrollments(classRoom, isOwner, currentEmail),
        fetchSubmissionsForClass(classRoom.id),
      ]);
      setAssignments(asgs);
      setEnrollments(enrs);
      setSubmissions(subs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load class data.');
    } finally {
      setLoading(false);
    }
  }, [classRoom, isOwner, currentEmail]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const publishedCount = useMemo(
    () => assignments.filter((a) => a.status === 'published').length,
    [assignments]
  );

  const studentStats = useMemo(() => {
    const map = new Map<
      string,
      { completed: number; readingDone: number; avg: number; totalTime: number; subs: Submission[] }
    >();
    enrollments.forEach((e) => {
      const subs = submissions.filter((s) => s.studentEmail === e.studentEmail);
      const done = subs.filter((s) => s.status === 'submitted' || s.status === 'graded');
      const readings = subs.filter((s) => s.readingCompleted).length;
      const totalTime =
        subs.length > 0
          ? subs.reduce((sum, s) => sum + (s.timeSpentSeconds || 0), 0)
          : e.totalTimeSpentSeconds || 0;
      const avg =
        done.length > 0
          ? Math.round(done.reduce((sum, s) => sum + (s.percentScore || 0), 0) / done.length)
          : e.averageScore || 0;
      map.set(e.studentEmail, {
        completed: subs.length > 0 ? done.length : e.completedCount || 0,
        readingDone: subs.length > 0 ? readings : e.readingCompletedCount || 0,
        avg,
        totalTime,
        subs,
      });
    });
    return map;
  }, [enrollments, submissions]);

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.id === selectedAssignmentId) || null,
    [assignments, selectedAssignmentId]
  );

  function copyCode() {
    void navigator.clipboard.writeText(classRoom.joinCode);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  }

  async function handleInviteStudent(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    setInviteMsg('');
    setError('');
    try {
      const enr = await inviteStudentByEmail(
        classRoom,
        inviteEmail,
        inviteName,
        inviteParent,
        currentUid,
        publishedCount
      );
      setEnrollments((prev) => {
        const next = prev.filter((item) => item.id !== enr.id);
        return [...next, enr].sort((a, b) => a.studentName.localeCompare(b.studentName));
      });
      setInviteEmail('');
      setInviteName('');
      setInviteParent('');
      setInviteMsg(`Invited ${enr.studentEmail} to ${classRoom.name}.`);
      onClassUpdated({ ...classRoom, studentCount: (classRoom.studentCount || 0) + 1 });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not invite student.');
    } finally {
      setInviting(false);
    }
  }

  async function handleLinkParent(enr: Enrollment) {
    if (!newParentEmail.trim()) return;
    setError('');
    try {
      const updatedParents = await linkParentEmail(enr, newParentEmail, currentUid, false);
      setEnrollments((prev) =>
        prev.map((item) => (item.id === enr.id ? { ...item, parentEmails: updatedParents } : item))
      );
      setLinkingStudentId(null);
      setNewParentEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link parent email.');
    }
  }

  async function handleAddCoTeacher(e: React.FormEvent) {
    e.preventDefault();
    setCoTeacherMsg('');
    setError('');
    try {
      const updated = await addCoTeacherToClass(classRoom, coTeacherEmail, currentUid);
      onClassUpdated({ ...classRoom, sharedTeacherEmails: updated });
      setCoTeacherEmail('');
      setCoTeacherMsg('Shared read-only cross-class access with colleague.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not share class.');
    }
  }

  async function handleDeleteAssignment(asg: Assignment) {
    try {
      await deleteAssignment(classRoom.id, asg.id);
      setAssignments((prev) => prev.filter((a) => a.id !== asg.id));
      if (selectedAssignmentId === asg.id) setSelectedAssignmentId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete assignment.');
    }
  }

  async function handleRemoveStudent(enr: Enrollment) {
    try {
      await removeEnrollment(enr);
      setEnrollments((prev) => prev.filter((item) => item.id !== enr.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove student.');
    }
  }

  async function handleDeleteClass() {
    try {
      await deleteClassRoom(classRoom);
      onClassDeleted(classRoom.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete class.');
    }
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A554E] hover:text-[#1C241E] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        All classes
      </button>

      {/* Class Header Banner */}
      <div className="bg-white border border-[#E2DDD2] rounded-xl overflow-hidden">
        <ClassBanner bannerKey={classRoom.bannerKey} title={classRoom.name} className="h-36 sm:h-40" />
        <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs text-[#67726B] tabular-nums">
              {classRoom.academicYear} · {classRoom.term}
              {classRoom.section ? ` · ${classRoom.section}` : ''}
              {classRoom.room ? ` · ${classRoom.room}` : ''}
              {!isOwner ? ` · Shared by ${classRoom.teacherName}` : ''}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C241E] mt-1">
              {classRoom.name}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-left sm:text-right">
              <div className="text-[11px] text-[#67726B]">Classroom join code</div>
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex items-center gap-2 font-mono text-base font-semibold text-[#1F513F] tracking-widest hover:text-[#163B2E] mt-0.5"
              >
                <span>{classRoom.joinCode}</span>
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  setEditingAssignment(null);
                  setShowComposer(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Post homework
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#E2DDD2]/60 rounded-xl w-fit">
        {(
          [
            { id: 'assignments', label: `Assignments (${assignments.length})` },
            { id: 'students', label: `Students (${enrollments.length})` },
            { id: 'settings', label: 'Sharing & Settings' },
          ] as { id: DetailTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id ? 'bg-white text-[#1C241E] shadow-xs' : 'text-[#4A554E] hover:text-[#1C241E]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      {publishNotice && (
        <div className="p-3 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#15803D] flex flex-wrap items-center justify-between gap-3">
          <span>{publishNotice.message}</span>
          <div className="flex items-center gap-3">
            {publishNotice.link && (
              <a
                href={publishNotice.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap"
              >
                Open in Google Classroom
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={() => setPublishNotice(null)}
              className="text-xs font-medium text-[#15803D] hover:underline"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-56 bg-white border border-[#E2DDD2] rounded-xl animate-pulse" />
      ) : tab === 'assignments' ? (
        <div className="space-y-4">
          {selectedAssignment ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedAssignmentId(null)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A554E] hover:text-[#1C241E]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to assignments
                </button>
                {isOwner && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        exportAssignmentReportCsv(
                          classRoom,
                          selectedAssignment,
                          enrollments,
                          submissions
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C241E] bg-white border border-[#D4CEC0] rounded-md hover:bg-[#FAF8F3] whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-[#1F513F]" />
                      Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublishTarget(selectedAssignment)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C241E] bg-white border border-[#D4CEC0] rounded-md hover:bg-[#FAF8F3] whitespace-nowrap"
                    >
                      <GoogleLogoIcon className="w-3.5 h-3.5 shrink-0" />
                      Post to Classroom
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAssignment(selectedAssignment);
                        setShowComposer(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F513F] border border-[#1F513F]/30 rounded-md hover:bg-[#EBF3EE] whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit assignment
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#E2DDD2] rounded-xl p-6 space-y-4">
                <div>
                  <div className="text-xs text-[#67726B] tabular-nums">
                    Due {formatShortDate(selectedAssignment.dueDate)} · {selectedAssignment.pointsPossible} pts · {selectedAssignment.questions.length} prompts
                    {selectedAssignment.hasReading ? ' · Includes textbook reading' : ''}
                    {(() => {
                      const timed = submissions.filter(
                        (s) => s.assignmentId === selectedAssignment.id && (s.timeSpentSeconds || 0) > 0
                      );
                      if (timed.length === 0) return null;
                      const avgSecs =
                        timed.reduce((sum, s) => sum + (s.timeSpentSeconds || 0), 0) / timed.length;
                      return ` · Avg time ${formatDuration(avgSecs, true)}`;
                    })()}
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#1C241E] mt-1">
                    {selectedAssignment.title}
                  </h2>
                  {selectedAssignment.instructions && (
                    <p className="text-sm text-[#4A554E] mt-2 leading-relaxed">
                      {selectedAssignment.instructions}
                    </p>
                  )}
                </div>

                {selectedAssignment.hasReading && (
                  <div className="pt-4 border-t border-[#E2DDD2] text-sm">
                    <div className="flex items-center gap-2 font-medium text-[#1C241E]">
                      <BookOpen className="w-4 h-4 text-[#1F513F]" />
                      <span>{selectedAssignment.readingBookTitle || 'Textbook reading'}</span>
                      {selectedAssignment.readingChapter && (
                        <span className="text-[#67726B] font-normal">· {selectedAssignment.readingChapter}</span>
                      )}
                      {selectedAssignment.readingPages && (
                        <span className="text-[#67726B] font-normal">({selectedAssignment.readingPages})</span>
                      )}
                    </div>
                    {selectedAssignment.readingSummary && (
                      <p className="mt-2 text-sm text-[#4A554E] leading-relaxed">
                        {selectedAssignment.readingSummary}
                      </p>
                    )}
                    {selectedAssignment.readingExternalUrl && (
                      <a
                        href={selectedAssignment.readingExternalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#1F513F] hover:underline"
                      >
                        Open online textbook <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Submissions table for this assignment */}
              <div className="bg-white border border-[#E2DDD2] rounded-xl overflow-hidden divide-y divide-[#E2DDD2]">
                <div className="px-5 py-3 bg-[#FAF8F3] text-xs font-medium text-[#67726B] grid grid-cols-12 gap-4">
                  <div className="col-span-4">Student</div>
                  <div className="col-span-2">Status</div>
                  <div className="col-span-2 text-right">Time</div>
                  <div className="col-span-2 text-right">Score</div>
                  <div className="col-span-2 text-right">Action</div>
                </div>
                {enrollments.length === 0 ? (
                  <div className="p-6 text-sm text-[#67726B] text-center">
                    No students enrolled yet. Invite students or share join code {classRoom.joinCode}.
                  </div>
                ) : (
                  enrollments.map((enr) => {
                    const sub = submissions.find(
                      (s) => s.assignmentId === selectedAssignment.id && s.studentEmail === enr.studentEmail
                    );
                    return (
                      <div key={enr.id} className="px-5 py-3.5 grid grid-cols-12 gap-4 items-center text-sm">
                        <div className="col-span-4 min-w-0">
                          <div className="font-medium text-[#1C241E] truncate">{enr.studentName}</div>
                          <div className="text-xs text-[#67726B] truncate">{enr.studentEmail}</div>
                        </div>
                        <div className="col-span-2 text-xs">
                          {sub ? (
                            <span
                              className={
                                sub.status === 'graded'
                                  ? 'text-[#15803D] font-medium'
                                  : sub.status === 'submitted'
                                  ? 'text-[#1F513F] font-medium'
                                  : 'text-[#B45309]'
                              }
                            >
                              {sub.status === 'graded'
                                ? 'Graded'
                                : sub.status === 'submitted'
                                ? 'Turned in'
                                : 'In progress'}
                              {sub.photoIds?.length > 0 ? ` · ${sub.photoIds.length} photo` : ''}
                            </span>
                          ) : (
                            <span className="text-[#67726B]">Not started</span>
                          )}
                        </div>
                        <div className="col-span-2 text-right font-mono text-xs tabular-nums text-[#4A554E]">
                          {sub ? formatDuration(sub.timeSpentSeconds, true) : '—'}
                        </div>
                        <div className="col-span-2 text-right font-mono text-xs tabular-nums text-[#1C241E]">
                          {sub ? `${sub.scoreEarned}/${sub.pointsPossible} (${sub.percentScore}%)` : '—'}
                        </div>
                        <div className="col-span-2 text-right">
                          {sub ? (
                            <button
                              type="button"
                              onClick={() =>
                                setReviewSubmission({
                                  assignment: selectedAssignment,
                                  submission: sub,
                                  enrollment: enr,
                                })
                              }
                              className="text-xs font-medium text-[#1F513F] hover:underline whitespace-nowrap"
                            >
                              {isOwner ? 'Review & grade' : 'View work'}
                            </button>
                          ) : (
                            <span className="text-xs text-[#9CA3AF]">Pending</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : assignments.length === 0 ? (
            <div className="bg-white border border-[#E2DDD2] rounded-xl px-6 py-12 text-center">
              <BookOpen className="w-9 h-9 text-[#9CA3AF] mx-auto mb-3 stroke-[1.5]" />
              <p className="text-sm font-medium text-[#1C241E]">No assignments posted yet</p>
              <p className="text-xs text-[#67726B] mt-1">
                Post homework questions with correct-answer feedback, photo uploads, or textbook readings.
              </p>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingAssignment(null);
                    setShowComposer(true);
                  }}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E]"
                >
                  <Plus className="w-4 h-4" />
                  Post first assignment
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#E2DDD2] rounded-xl overflow-hidden divide-y divide-[#E2DDD2]">
              {assignments.map((asg) => {
                const turnedIn = submissions.filter(
                  (s) =>
                    s.assignmentId === asg.id &&
                    (s.status === 'submitted' || s.status === 'graded')
                ).length;
                const timedSubs = submissions.filter(
                  (s) => s.assignmentId === asg.id && (s.timeSpentSeconds || 0) > 0
                );
                const avgSecs =
                  timedSubs.length > 0
                    ? timedSubs.reduce((sum, s) => sum + (s.timeSpentSeconds || 0), 0) / timedSubs.length
                    : 0;
                return (
                  <div
                    key={asg.id}
                    className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF8F3] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedAssignmentId(asg.id)}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="text-xs text-[#67726B] tabular-nums">
                        Due {formatShortDate(asg.dueDate)}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {asg.assignmentType === 'reading'
                          ? 'Textbook reading'
                          : asg.assignmentType === 'mixed'
                          ? 'Homework + Reading'
                          : 'Homework'}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {asg.pointsPossible} pts
                        {avgSecs > 0 ? ` · avg ${formatDuration(avgSecs, true)}` : ''}
                        {asg.status === 'draft' ? ' · Draft' : ''}
                      </div>
                      <h3 className="text-base font-semibold text-[#1C241E] mt-0.5 truncate hover:text-[#1F513F]">
                        {asg.title}
                      </h3>
                    </button>

                    <div className="flex items-center gap-5 shrink-0">
                      <div className="w-36">
                        <ProgressBar
                          completed={turnedIn}
                          total={enrollments.length}
                          showLabel={false}
                          compact
                        />
                      </div>
                      {isOwner && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPublishTarget(asg)}
                            aria-label={`Post ${asg.title} to Google Classroom`}
                            title="Post to Google Classroom"
                            className="p-1.5 text-[#67726B] hover:text-[#1C241E] rounded"
                          >
                            <GoogleLogoIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAssignment(asg);
                              setShowComposer(true);
                            }}
                            aria-label={`Edit ${asg.title}`}
                            className="p-1.5 text-[#67726B] hover:text-[#1C241E] rounded"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteAssignment(asg)}
                            aria-label={`Delete ${asg.title}`}
                            className="p-1.5 text-[#67726B] hover:text-[#B91C1C] rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === 'students' ? (
        <div className="space-y-6">
          {/* Invite by email */}
          {isOwner && (
            <form
              onSubmit={handleInviteStudent}
              className="bg-white border border-[#E2DDD2] rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-[#1C241E]">
                <UserPlus className="w-4 h-4 text-[#1F513F]" />
                <span>Invite student by email</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  maxLength={120}
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Student name"
                  aria-label="Student name"
                  className="px-3 py-2 text-sm border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none"
                />
                <input
                  type="email"
                  required
                  maxLength={254}
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="student@school.edu"
                  aria-label="Student email"
                  className="px-3 py-2 text-sm border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none"
                />
                <input
                  type="email"
                  maxLength={254}
                  value={inviteParent}
                  onChange={(e) => setInviteParent(e.target.value)}
                  placeholder="Parent email (optional)"
                  aria-label="Parent email"
                  className="px-3 py-2 text-sm border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#67726B]">
                  Or share join code <span className="font-mono font-medium text-[#1C241E]">{classRoom.joinCode}</span> so students can enroll themselves.
                </span>
                <button
                  type="submit"
                  disabled={inviting}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {inviting ? 'Inviting...' : 'Send invite'}
                </button>
              </div>
              {inviteMsg && <p className="text-xs font-medium text-[#15803D]">{inviteMsg}</p>}
            </form>
          )}

          {/* Student roster with completion bars */}
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs font-medium text-[#67726B] tabular-nums">
              {enrollments.length} {enrollments.length === 1 ? 'student' : 'students'} enrolled
            </div>
            <button
              type="button"
              disabled={enrollments.length === 0}
              onClick={() =>
                exportClassGradebookCsv(classRoom, enrollments, assignments, submissions)
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1C241E] bg-white border border-[#D4CEC0] rounded-md hover:bg-[#FAF8F3] transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#1F513F]" />
              Export gradebook CSV
            </button>
          </div>
          <div className="bg-white border border-[#E2DDD2] rounded-xl overflow-hidden divide-y divide-[#E2DDD2]">
            <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-3 bg-[#FAF8F3] text-xs font-medium text-[#67726B]">
              <div className="col-span-4">Student &amp; parents</div>
              <div className="col-span-4">Completion rate</div>
              <div className="col-span-2 text-right">Avg score</div>
              <div className="col-span-2 text-right">History</div>
            </div>

            {enrollments.length === 0 ? (
              <div className="p-10 text-center">
                <Users className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2 stroke-[1.5]" />
                <p className="text-sm text-[#4A554E]">No students have joined yet.</p>
              </div>
            ) : (
              enrollments.map((enr) => {
                const st = studentStats.get(enr.studentEmail) || {
                  completed: enr.completedCount || 0,
                  readingDone: enr.readingCompletedCount || 0,
                  avg: enr.averageScore || 0,
                  totalTime: enr.totalTimeSpentSeconds || 0,
                  subs: [],
                };
                const totalAsg = publishedCount || enr.totalAssignments || 0;
                return (
                  <div
                    key={enr.id}
                    className="px-5 py-4 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center"
                  >
                    <div className="lg:col-span-4 min-w-0">
                      <div className="text-sm font-semibold text-[#1C241E] truncate">
                        {enr.studentName}
                      </div>
                      <div className="text-xs text-[#67726B] truncate">
                        {enr.studentEmail} · {enr.status === 'active' ? 'Joined' : 'Invited'}
                      </div>
                      <div className="text-xs text-[#4A554E] mt-1">
                        {enr.parentEmails.length > 0 ? (
                          <span>Parent: {enr.parentEmails.join(', ')}</span>
                        ) : (
                          <span className="text-[#9CA3AF]">No parent linked</span>
                        )}
                        {isOwner && linkingStudentId !== enr.id && enr.parentEmails.length < 5 && (
                          <button
                            type="button"
                            onClick={() => {
                              setLinkingStudentId(enr.id);
                              setNewParentEmail('');
                            }}
                            className="ml-2 text-[#1F513F] font-medium hover:underline"
                          >
                            + Share parent
                          </button>
                        )}
                      </div>
                      {linkingStudentId === enr.id && (
                        <div className="mt-2 flex items-center gap-2">
                          <input
                            type="email"
                            value={newParentEmail}
                            onChange={(e) => setNewParentEmail(e.target.value)}
                            placeholder="parent@email.com"
                            className="flex-1 min-w-0 px-2.5 py-1 text-xs border border-[#D4CEC0] rounded"
                          />
                          <button
                            type="button"
                            onClick={() => void handleLinkParent(enr)}
                            className="px-2.5 py-1 text-xs font-medium text-white bg-[#1F513F] rounded whitespace-nowrap"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => setLinkingStudentId(null)}
                            className="text-xs text-[#67726B]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-4">
                      <ProgressBar completed={st.completed} total={totalAsg} />
                    </div>

                    <div className="lg:col-span-2 lg:text-right font-mono text-sm tabular-nums text-[#1C241E]">
                      {st.completed > 0 ? `${st.avg}%` : '—'}
                      <span className="block text-[11px] font-sans text-[#67726B]">
                        {st.readingDone} readings
                        {st.totalTime > 0 ? ` · ${formatDuration(st.totalTime, true)}` : ''}
                      </span>
                    </div>

                    <div className="lg:col-span-2 flex items-center lg:justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => onInspectCrossYear(enr.studentEmail)}
                        className="text-xs font-medium text-[#1F513F] hover:underline whitespace-nowrap"
                      >
                        All years
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveStudent(enr)}
                          aria-label={`Remove ${enr.studentName}`}
                          className="p-1 text-[#67726B] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* Sharing & Settings Tab */
        <div className="space-y-6 max-w-2xl">
          <div className="bg-white border border-[#E2DDD2] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              Share with colleague teachers
            </h2>
            <p className="text-sm text-[#4A554E] leading-relaxed">
              Give another teacher, counselor, or next year&apos;s instructor read-only visibility into student completion rates in this class.
            </p>
            {isOwner && (
              <form onSubmit={handleAddCoTeacher} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  required
                  value={coTeacherEmail}
                  onChange={(e) => setCoTeacherEmail(e.target.value)}
                  placeholder="colleague@school.edu"
                  className="flex-1 px-3 py-2 text-sm border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] whitespace-nowrap"
                >
                  Share class
                </button>
              </form>
            )}
            {coTeacherMsg && <p className="text-xs font-medium text-[#15803D]">{coTeacherMsg}</p>}
            {classRoom.sharedTeacherEmails?.length > 0 && (
              <div className="pt-2 border-t border-[#E2DDD2]">
                <div className="text-xs text-[#67726B] mb-1">Currently shared with</div>
                <div className="text-sm text-[#1C241E]">
                  {classRoom.sharedTeacherEmails.join(', ')}
                </div>
              </div>
            )}
          </div>

          {isOwner && (
            <div className="bg-white border border-[#E2DDD2] rounded-xl p-6 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#1C241E]">
                Delete class
              </h2>
              <p className="text-sm text-[#4A554E]">
                Removes this class and deactivates join code <span className="font-mono">{classRoom.joinCode}</span>.
              </p>
              {!confirmDeleteClass ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteClass(true)}
                  className="px-4 py-2 text-sm font-medium text-[#B91C1C] border border-[#FECACA] rounded-md hover:bg-[#FEF2F2]"
                >
                  Delete class
                </button>
              ) : (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void handleDeleteClass()}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] rounded-md hover:bg-[#991B1B]"
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteClass(false)}
                    className="px-3 py-2 text-sm text-[#4A554E]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {showComposer && (
        <AssignmentComposerModal
          classRoom={classRoom}
          existing={editingAssignment}
          onClose={() => {
            setShowComposer(false);
            setEditingAssignment(null);
          }}
          onSaved={(saved) => {
            setAssignments((prev) => {
              const filtered = prev.filter((a) => a.id !== saved.id);
              return [saved, ...filtered].sort((a, b) =>
                (b.dueDate || '').localeCompare(a.dueDate || '')
              );
            });
            if (!editingAssignment) {
              onClassUpdated({
                ...classRoom,
                assignmentCount: (classRoom.assignmentCount || 0) + 1,
              });
            }
            setShowComposer(false);
            setEditingAssignment(null);
          }}
        />
      )}

      {reviewSubmission && (
        <SubmissionReviewModal
          assignment={reviewSubmission.assignment}
          submission={reviewSubmission.submission}
          enrollment={reviewSubmission.enrollment}
          allStudentSubmissions={submissions.filter(
            (s) => s.studentEmail === reviewSubmission.submission.studentEmail
          )}
          readOnly={!isOwner}
          onClose={() => setReviewSubmission(null)}
          onGraded={(updated) => {
            setSubmissions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
          }}
        />
      )}

      {publishTarget && (
        <GoogleClassroomModal
          mode="publish"
          teacherUid={currentUid}
          teacherName={classRoom.teacherName}
          teacherEmail={currentEmail}
          assignmentToPublish={publishTarget}
          onClose={() => setPublishTarget(null)}
          onPublished={(courseName, externalLink) => {
            setPublishNotice({
              message: `Posted "${publishTarget.title}" to ${courseName} in Google Classroom.`,
              link: externalLink,
            });
            setPublishTarget(null);
          }}
        />
      )}
    </div>
  );
}
