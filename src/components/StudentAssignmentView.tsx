import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Camera,
  CheckCircle2,
  ExternalLink,
  ImageIcon,
  Trash2,
} from 'lucide-react';
import { Assignment, Enrollment, Submission, SubmissionAnswer, SubmissionPhoto } from '../types';
import { evaluateAssignmentSubmission, evaluateQuestionAnswer } from '../lib/grading';
import { compressHomeworkPhoto } from '../lib/imageCompress';
import {
  fetchSubmissionPhoto,
  saveStudentSubmission,
  uploadSubmissionPhoto,
} from '../lib/store';
import { emailKey, formatShortDate } from '../lib/validation';

interface StudentAssignmentViewProps {
  enrollment: Enrollment;
  assignment: Assignment;
  existingSubmission: Submission | null;
  studentUid: string;
  allAssignmentsCount: number;
  otherSubmissions: Submission[];
  readOnly?: boolean;
  onBack: () => void;
  onSaved: (updated: Submission) => void;
}

export function StudentAssignmentView({
  enrollment,
  assignment,
  existingSubmission,
  studentUid,
  allAssignmentsCount,
  otherSubmissions,
  readOnly = false,
  onBack,
  onSaved,
}: StudentAssignmentViewProps) {
  const [readingCompleted, setReadingCompleted] = useState(
    existingSubmission?.readingCompleted ?? false
  );
  const [notes, setNotes] = useState(existingSubmission?.notes || '');
  const [answers, setAnswers] = useState<Record<string, SubmissionAnswer>>(() => {
    const map: Record<string, SubmissionAnswer> = {};
    assignment.questions.forEach((q) => {
      const found = existingSubmission?.answers?.find((a) => a.questionId === q.id);
      map[q.id] = found || {
        questionId: q.id,
        answerText: '',
        selectedOption: '',
        isCorrect: null,
        autoFeedback: '',
        pointsEarned: 0,
        hasPhoto: false,
        photoId: '',
      };
    });
    return map;
  });

  const [photoIds, setPhotoIds] = useState<string[]>(existingSubmission?.photoIds || []);
  const [photoCache, setPhotoCache] = useState<Record<string, SubmissionPhoto>>({});
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const isLocked = readOnly || existingSubmission?.status === 'graded';
  const timerStorageKey = `homeroom_timer_${enrollment.classId}_${assignment.id}_${emailKey(enrollment.studentEmail)}`;

  const elapsedRef = useRef<number>((() => {
    const saved = existingSubmission?.timeSpentSeconds || 0;
    if (isLocked) return saved;
    try {
      const localRaw = window.localStorage.getItem(timerStorageKey);
      const localVal = localRaw ? Number(localRaw) : 0;
      if (Number.isFinite(localVal) && localVal > saved && localVal <= 86400) {
        return Math.floor(localVal);
      }
    } catch {
      // ignore storage errors
    }
    return saved;
  })());
  const lastActivityRef = useRef(Date.now());

  // Silent active homework timer: records time for teachers only, pauses when tab is hidden or idle for 3 minutes.
  useEffect(() => {
    if (isLocked) return;

    const IDLE_LIMIT_MS = 3 * 60 * 1000;
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };

    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'scroll',
      'touchstart',
    ];
    events.forEach((evt) => window.addEventListener(evt, markActive, { passive: true }));

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        lastActivityRef.current = Date.now();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastActivityRef.current > IDLE_LIMIT_MS) return;
      const next = Math.min(86400, elapsedRef.current + 1);
      elapsedRef.current = next;
      if (next % 10 === 0) {
        try {
          window.localStorage.setItem(timerStorageKey, String(next));
        } catch {
          // ignore storage errors
        }
      }
    }, 1000);

    return () => {
      window.clearInterval(interval);
      events.forEach((evt) => window.removeEventListener(evt, markActive));
      document.removeEventListener('visibilitychange', handleVisibility);
      try {
        window.localStorage.setItem(timerStorageKey, String(elapsedRef.current));
      } catch {
        // ignore storage errors
      }
    };
  }, [isLocked, timerStorageKey]);

  // Load any previously uploaded photos
  useEffect(() => {
    let active = true;
    const allIds = Array.from(
      new Set([
        ...photoIds,
        ...Object.values(answers)
          .map((a) => a.photoId)
          .filter(Boolean),
      ])
    );
    const missing = allIds.filter((id) => !photoCache[id]);
    if (missing.length === 0) return;

    Promise.all(missing.map((id) => fetchSubmissionPhoto(enrollment.classId, id)))
      .then((res) => {
        if (!active) return;
        setPhotoCache((prev) => {
          const next = { ...prev };
          res.forEach((p) => {
            if (p) next[p.id] = p;
          });
          return next;
        });
      })
      .catch(() => {
        // non-fatal preview load error
      });
    return () => {
      active = false;
    };
  }, [photoIds, answers, photoCache, enrollment.classId]);

  function updateAnswer(questionId: string, patch: Partial<SubmissionAnswer>) {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...(prev[questionId] || {
          questionId,
          answerText: '',
          selectedOption: '',
          isCorrect: null,
          autoFeedback: '',
          pointsEarned: 0,
          hasPhoto: false,
          photoId: '',
        }),
        ...patch,
      },
    }));
  }

  function handleCheckInstant(questionId: string) {
    const q = assignment.questions.find((item) => item.id === questionId);
    if (!q) return;
    const evaluated = evaluateQuestionAnswer(q, answers[questionId], assignment.revealCorrectAnswers);
    setAnswers((prev) => ({ ...prev, [questionId]: evaluated }));
  }

  async function handlePhotoUpload(file: File | undefined, questionId?: string) {
    if (!file || isLocked) return;
    setUploadingKey(questionId || 'general');
    setError('');
    try {
      const compressed = await compressHomeworkPhoto(file);
      const submissionId = `${assignment.id}__${emailKey(enrollment.studentEmail)}`;
      const uploaded = await uploadSubmissionPhoto(
        enrollment.classId,
        assignment.id,
        submissionId,
        enrollment.studentEmail,
        studentUid,
        compressed,
        questionId ? 'Question work photo' : 'Homework photo'
      );
      setPhotoCache((prev) => ({ ...prev, [uploaded.id]: uploaded }));
      setPhotoIds((prev) => Array.from(new Set([...prev, uploaded.id])).slice(0, 5));
      if (questionId) {
        updateAnswer(questionId, { hasPhoto: true, photoId: uploaded.id });
      }
      setMessage('Photo uploaded and attached.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingKey(null);
    }
  }

  async function handleSave(submitFinal: boolean) {
    if (isLocked) return;
    setSaving(true);
    setError('');
    setMessage('');

    const result = evaluateAssignmentSubmission(assignment, answers, readingCompleted);
    const nextAnswersMap: Record<string, SubmissionAnswer> = {};
    result.answers.forEach((a) => {
      nextAnswersMap[a.questionId] = a;
    });
    setAnswers(nextAnswersMap);

    try {
      const saved = await saveStudentSubmission(
        enrollment,
        assignment,
        studentUid,
        {
          status: submitFinal ? 'submitted' : 'in_progress',
          readingCompleted,
          answers: result.answers,
          notes,
          photoIds,
          scoreEarned: result.scoreEarned,
          pointsPossible: result.pointsPossible,
          percentScore: result.percentScore,
          timeSpentSeconds: elapsedRef.current,
        },
        existingSubmission,
        allAssignmentsCount,
        otherSubmissions
      );
      try {
        window.localStorage.removeItem(timerStorageKey);
      } catch {
        // ignore storage errors
      }
      onSaved(saved);
      setMessage(
        submitFinal
          ? `Turned in! Instant score: ${saved.scoreEarned}/${saved.pointsPossible} (${saved.percentScore}%).`
          : 'Progress saved as draft.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save submission.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A554E] hover:text-[#1C241E]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to {enrollment.className}
      </button>

      {/* Header */}
      <div className="bg-white border border-[#E2DDD2] rounded-xl p-6 space-y-2">
        <div className="text-xs text-[#67726B] tabular-nums">
          {enrollment.className} · Due {formatShortDate(assignment.dueDate)} · {assignment.pointsPossible} pts
          {existingSubmission ? ` · ${existingSubmission.status.replace('_', ' ')}` : ' · Not started'}
        </div>
        <h1 className="font-display text-2xl font-semibold text-[#1C241E]">
          {assignment.title}
        </h1>
        {assignment.instructions && (
          <p className="text-sm text-[#4A554E] leading-relaxed pt-1">{assignment.instructions}</p>
        )}
        {existingSubmission?.teacherFeedback && (
          <div className="mt-4 pt-4 border-t border-[#E2DDD2]">
            <div className="text-xs font-medium text-[#1F513F] mb-1">Teacher feedback</div>
            <p className="text-sm text-[#1C241E] whitespace-pre-wrap">{existingSubmission.teacherFeedback}</p>
          </div>
        )}
      </div>

      {/* Textbook reading */}
      {assignment.hasReading && (
        <section className="bg-white border border-[#E2DDD2] rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <BookOpen className="w-5 h-5 text-[#1F513F] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-display text-base font-semibold text-[#1C241E]">
                  {assignment.readingBookTitle || 'Assigned textbook reading'}
                </h2>
                <div className="text-xs text-[#67726B] mt-0.5 tabular-nums">
                  {assignment.readingChapter}
                  {assignment.readingPages ? ` · ${assignment.readingPages}` : ''}
                  {assignment.readingDurationMin ? ` · ~${assignment.readingDurationMin} min read` : ''}
                </div>
              </div>
            </div>
            {assignment.readingExternalUrl && (
              <a
                href={assignment.readingExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1F513F] hover:underline whitespace-nowrap shrink-0"
              >
                Open book <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {assignment.readingSummary && (
            <div className="notebook-paper px-5 py-4 rounded-lg border border-[#E2DDD2] text-sm text-[#2C3530] leading-[28px] whitespace-pre-wrap">
              {assignment.readingSummary}
            </div>
          )}

          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#1C241E] cursor-pointer">
            <input
              type="checkbox"
              disabled={isLocked}
              checked={readingCompleted}
              onChange={(e) => setReadingCompleted(e.target.checked)}
              className="w-4 h-4 rounded accent-[#15803D]"
            />
            <span>I completed this textbook reading</span>
          </label>
        </section>
      )}

      {/* Questions */}
      {assignment.questions.length > 0 && (
        <section className="bg-white border border-[#E2DDD2] rounded-xl divide-y divide-[#E2DDD2]">
          {assignment.questions.map((q, idx) => {
            const ans = answers[q.id];
            const attachedPhoto = ans?.photoId ? photoCache[ans.photoId] : undefined;
            return (
              <div key={q.id} className="p-6 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-sm font-semibold text-[#1C241E] leading-snug">
                    {idx + 1}. {q.prompt}
                  </h3>
                  <span className="font-mono text-xs tabular-nums text-[#67726B] whitespace-nowrap shrink-0">
                    {q.points} pts
                  </span>
                </div>

                {q.type === 'multiple_choice' && (
                  <div className="space-y-2 pt-1">
                    {q.options.map((opt, optIdx) => {
                      const active = ans?.selectedOption === opt;
                      return (
                        <label
                          key={optIdx}
                          className={`flex items-center gap-3 px-3.5 py-2.5 rounded-md border text-sm cursor-pointer transition-colors ${
                            active
                              ? 'border-[#1F513F] bg-[#EBF3EE]/60 text-[#1C241E]'
                              : 'border-[#E2DDD2] hover:bg-[#FAF8F3] text-[#374151]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`ans-${q.id}`}
                            disabled={isLocked}
                            checked={active}
                            onChange={() =>
                              updateAnswer(q.id, {
                                selectedOption: opt,
                                isCorrect: null,
                                autoFeedback: '',
                              })
                            }
                            className="w-4 h-4 accent-[#1F513F]"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {q.type === 'short_answer' && (
                  <input
                    type="text"
                    disabled={isLocked}
                    maxLength={1200}
                    value={ans?.answerText || ''}
                    onChange={(e) =>
                      updateAnswer(q.id, {
                        answerText: e.target.value,
                        isCorrect: null,
                        autoFeedback: '',
                      })
                    }
                    placeholder="Type your answer..."
                    className="w-full px-3.5 py-2.5 text-sm border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none disabled:bg-[#FAF8F3]"
                  />
                )}

                {q.type === 'textbook_check' && (
                  <label className="inline-flex items-center gap-2.5 text-sm text-[#374151] cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={isLocked}
                      checked={ans?.selectedOption === 'confirmed'}
                      onChange={(e) =>
                        updateAnswer(q.id, {
                          selectedOption: e.target.checked ? 'confirmed' : '',
                          isCorrect: null,
                          autoFeedback: '',
                        })
                      }
                      className="w-4 h-4 rounded accent-[#15803D]"
                    />
                    <span>Mark this reading check complete</span>
                  </label>
                )}

                {(q.type === 'photo_upload' || (assignment.allowPhotoSubmission && q.type === 'short_answer')) && (
                  <div className="space-y-2 pt-1">
                    {q.type === 'photo_upload' && (
                      <textarea
                        rows={2}
                        disabled={isLocked}
                        maxLength={1200}
                        value={ans?.answerText || ''}
                        onChange={(e) => updateAnswer(q.id, { answerText: e.target.value })}
                        placeholder="Optional note about your photographed work..."
                        className="w-full px-3 py-2 text-sm border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none disabled:bg-[#FAF8F3]"
                      />
                    )}
                    {!isLocked && photoIds.length < 5 && (
                      <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#1F513F] border border-[#1F513F]/30 rounded-md hover:bg-[#EBF3EE] cursor-pointer transition-colors whitespace-nowrap">
                        <Camera className="w-4 h-4" />
                        <span>
                          {uploadingKey === q.id ? 'Compressing & uploading...' : 'Upload photo of work'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="sr-only"
                          onChange={(e) => {
                            void handlePhotoUpload(e.target.files?.[0], q.id);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    )}
                    {attachedPhoto && (
                      <div className="pt-2">
                        <img
                          src={attachedPhoto.dataUrl}
                          alt={attachedPhoto.fileName}
                          className="max-h-60 rounded-md border border-[#E2DDD2] object-contain bg-[#FAF8F3]"
                        />
                        <div className="text-xs text-[#67726B] mt-1">{attachedPhoto.fileName}</div>
                      </div>
                    )}
                  </div>
                )}

                {/* Instant feedback trigger + display */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {ans?.autoFeedback ? (
                    <div
                      className={`flex items-start gap-2 text-xs leading-relaxed ${
                        ans.isCorrect === true
                          ? 'text-[#15803D]'
                          : ans.isCorrect === false
                          ? 'text-[#B91C1C]'
                          : 'text-[#4A554E]'
                      }`}
                    >
                      {ans.isCorrect === true && (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      {ans.isCorrect === false && (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>{ans.autoFeedback}</span>
                    </div>
                  ) : (
                    <span />
                  )}

                  {!isLocked && q.type !== 'photo_upload' && (
                    <button
                      type="button"
                      onClick={() => handleCheckInstant(q.id)}
                      className="text-xs font-medium text-[#1F513F] hover:underline whitespace-nowrap shrink-0"
                    >
                      Check answer
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Additional notes & general photo upload */}
      <section className="bg-white border border-[#E2DDD2] rounded-xl p-6 space-y-4">
        <div>
          <label htmlFor="sub-notes" className="block text-sm font-medium text-[#1C241E] mb-1.5">
            Additional typed work or notes
          </label>
          <textarea
            id="sub-notes"
            rows={3}
            disabled={isLocked}
            maxLength={1500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Share your working steps or questions for your teacher..."
            className="w-full px-3 py-2 text-sm border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none disabled:bg-[#FAF8F3]"
          />
        </div>

        {assignment.allowPhotoSubmission && (
          <div className="space-y-3">
            {!isLocked && photoIds.length < 5 && (
              <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#374151] border border-[#D4CEC0] rounded-md hover:bg-[#F2EEE5] cursor-pointer transition-colors whitespace-nowrap">
                <ImageIcon className="w-4 h-4 text-[#1F513F]" />
                <span>
                  {uploadingKey === 'general' ? 'Uploading photo...' : `Attach photo (${photoIds.length}/5)`}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => {
                    void handlePhotoUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            )}
            {photoIds.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {photoIds.map((pid) => {
                  const p = photoCache[pid];
                  return (
                    <div key={pid} className="relative">
                      {p ? (
                        <img
                          src={p.dataUrl}
                          alt={p.fileName}
                          className="w-full h-32 object-cover rounded-md border border-[#E2DDD2]"
                        />
                      ) : (
                        <div className="w-full h-32 rounded-md border border-[#E2DDD2] bg-[#FAF8F3] flex items-center justify-center text-xs text-[#67726B]">
                          Loading...
                        </div>
                      )}
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => setPhotoIds((prev) => prev.filter((id) => id !== pid))}
                          aria-label="Remove photo"
                          className="absolute top-1.5 right-1.5 p-1 bg-white/90 border border-[#E2DDD2] rounded text-[#B91C1C] hover:bg-white"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {error && (
        <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-sm text-[#15803D] font-medium">
          {message}
        </div>
      )}

      {!isLocked && (
        <div className="flex items-center justify-end gap-3 pb-6">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="px-4 py-2 text-sm font-medium text-[#374151] border border-[#D4CEC0] bg-white rounded-md hover:bg-[#F2EEE5] disabled:opacity-60 whitespace-nowrap"
          >
            Save draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className="px-5 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] disabled:opacity-60 whitespace-nowrap"
          >
            {saving ? 'Checking...' : 'Submit & get instant feedback'}
          </button>
        </div>
      )}
    </div>
  );
}
