import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, BookOpen, ImageIcon, X } from 'lucide-react';
import { Assignment, Enrollment, Submission, SubmissionPhoto } from '../types';
import { fetchSubmissionPhoto, gradeSubmission } from '../lib/store';
import { formatDuration } from '../lib/validation';

interface SubmissionReviewModalProps {
  assignment: Assignment;
  submission: Submission;
  enrollment?: Enrollment;
  allStudentSubmissions: Submission[];
  readOnly?: boolean;
  onClose: () => void;
  onGraded?: (updated: Submission) => void;
}

export function SubmissionReviewModal({
  assignment,
  submission,
  enrollment,
  allStudentSubmissions,
  readOnly = false,
  onClose,
  onGraded,
}: SubmissionReviewModalProps) {
  const [score, setScore] = useState(String(submission.scoreEarned));
  const [feedback, setFeedback] = useState(submission.teacherFeedback || '');
  const [photos, setPhotos] = useState<SubmissionPhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const ids = Array.from(
      new Set([
        ...(submission.photoIds || []),
        ...(submission.answers || []).map((a) => a.photoId).filter(Boolean),
      ])
    );
    if (ids.length === 0) return;

    setLoadingPhotos(true);
    Promise.all(ids.map((id) => fetchSubmissionPhoto(submission.classId, id)))
      .then((res) => {
        if (active) setPhotos(res.filter((p): p is SubmissionPhoto => p !== null));
      })
      .catch(() => {
        if (active) setError('Could not load one or more attached photos.');
      })
      .finally(() => {
        if (active) setLoadingPhotos(false);
      });
    return () => {
      active = false;
    };
  }, [submission.classId, submission.photoIds, submission.answers]);

  async function handleSaveGrade(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    setSaving(true);
    setError('');
    try {
      const updated = await gradeSubmission(
        submission,
        enrollment,
        Number(score),
        feedback.trim(),
        allStudentSubmissions
      );
      onGraded?.(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save grade.');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#1C241E]/45 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white border border-[#E2DDD2] rounded-xl shadow-xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
      >
        <div className="flex items-start justify-between px-6 py-4 border-b border-[#E2DDD2]">
          <div>
            <h2 id="review-title" className="font-display text-lg font-semibold text-[#1C241E]">
              {submission.studentName} — {assignment.title}
            </h2>
            <p className="text-xs text-[#67726B] mt-0.5 tabular-nums">
              {submission.studentEmail} · {submission.status.replace('_', ' ')} · {submission.scoreEarned}/{submission.pointsPossible} pts ({submission.percentScore}%)
              {(submission.timeSpentSeconds || 0) > 0
                ? ` · Time spent ${formatDuration(submission.timeSpentSeconds)}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review"
            className="p-1.5 text-[#67726B] hover:text-[#1C241E] rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {assignment.hasReading && (
            <div className="flex items-center gap-2.5 text-sm text-[#374151] pb-4 border-b border-[#E2DDD2]">
              <BookOpen className="w-4 h-4 text-[#1F513F] shrink-0" />
              <span>
                Textbook reading: {assignment.readingBookTitle || 'Assigned reading'}
              </span>
              <span className="ml-auto font-medium text-xs">
                {submission.readingCompleted ? (
                  <span className="text-[#15803D]">Completed</span>
                ) : (
                  <span className="text-[#B45309]">Not marked read</span>
                )}
              </span>
            </div>
          )}

          {/* Question-by-question breakdown */}
          {assignment.questions.length > 0 && (
            <div className="space-y-4">
              {assignment.questions.map((q, idx) => {
                const ans = submission.answers.find((a) => a.questionId === q.id);
                const photo = ans?.photoId ? photos.find((p) => p.id === ans.photoId) : undefined;
                return (
                  <div key={q.id} className="pb-4 border-b border-[#E2DDD2] last:border-b-0">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-medium text-[#1C241E]">
                        {idx + 1}. {q.prompt}
                      </p>
                      <span className="font-mono text-xs tabular-nums text-[#4A554E] whitespace-nowrap shrink-0">
                        {ans?.pointsEarned ?? 0}/{q.points} pts
                      </span>
                    </div>
                    <div className="mt-2 text-sm text-[#374151]">
                      {q.type === 'multiple_choice' && (
                        <div>Selected: <span className="font-medium">{ans?.selectedOption || 'No answer'}</span></div>
                      )}
                      {q.type === 'short_answer' && (
                        <div>Answer: <span className="font-medium">{ans?.answerText || 'No answer'}</span></div>
                      )}
                      {q.type === 'textbook_check' && (
                        <div>Status: <span className="font-medium">{ans?.selectedOption === 'confirmed' ? 'Confirmed reading' : 'Not confirmed'}</span></div>
                      )}
                      {q.type === 'photo_upload' && ans?.answerText && (
                        <div className="mb-2">Note: {ans.answerText}</div>
                      )}
                    </div>

                    {photo && (
                      <div className="mt-3">
                        <img
                          src={photo.dataUrl}
                          alt={photo.caption || `Uploaded work for question ${idx + 1}`}
                          className="max-h-72 rounded-md border border-[#E2DDD2] object-contain bg-[#FAF8F3]"
                        />
                        <div className="text-xs text-[#67726B] mt-1">
                          {photo.fileName} ({Math.round(photo.sizeBytes / 1024)} KB)
                        </div>
                      </div>
                    )}

                    {ans?.autoFeedback && (
                      <div className="mt-2 flex items-start gap-2 text-xs">
                        {ans.isCorrect === true && (
                          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                        )}
                        {ans.isCorrect === false && (
                          <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                        )}
                        <span
                          className={
                            ans.isCorrect === true
                              ? 'text-[#15803D]'
                              : ans.isCorrect === false
                              ? 'text-[#B91C1C]'
                              : 'text-[#4A554E]'
                          }
                        >
                          {ans.autoFeedback}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Extra notes / general uploaded photos */}
          {submission.notes && (
            <div className="pt-2">
              <div className="text-xs font-medium text-[#67726B] mb-1">Student notes</div>
              <p className="text-sm text-[#374151] whitespace-pre-wrap">{submission.notes}</p>
            </div>
          )}

          {loadingPhotos && (
            <div className="flex items-center gap-2 text-xs text-[#67726B]">
              <ImageIcon className="w-4 h-4" />
              Loading uploaded photos...
            </div>
          )}

          {photos.filter((p) => !submission.answers.some((a) => a.photoId === p.id)).length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-medium text-[#67726B]">Attached homework photos</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {photos
                  .filter((p) => !submission.answers.some((a) => a.photoId === p.id))
                  .map((p) => (
                    <div key={p.id}>
                      <img
                        src={p.dataUrl}
                        alt={p.caption || p.fileName}
                        className="w-full max-h-64 rounded-md border border-[#E2DDD2] object-contain bg-[#FAF8F3]"
                      />
                      <div className="text-xs text-[#67726B] mt-1">{p.fileName}</div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          {/* Grading section */}
          {readOnly ? (
            submission.teacherFeedback && (
              <div className="pt-4 border-t border-[#E2DDD2]">
                <div className="text-xs font-medium text-[#67726B] mb-1">Teacher feedback</div>
                <p className="text-sm text-[#1C241E] whitespace-pre-wrap">{submission.teacherFeedback}</p>
              </div>
            )
          ) : (
            <form onSubmit={handleSaveGrade} className="pt-4 border-t border-[#E2DDD2] space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label htmlFor="grade-score" className="block text-sm font-medium text-[#1C241E] mb-1.5">
                    Score (out of {submission.pointsPossible})
                  </label>
                  <input
                    id="grade-score"
                    type="number"
                    step="0.5"
                    min={0}
                    max={submission.pointsPossible || 1000}
                    value={score}
                    onChange={(e) => setScore(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#D4CEC0] rounded-md font-mono tabular-nums focus:border-[#1F513F] outline-none"
                  />
                </div>
                <div className="sm:col-span-2 text-xs text-[#67726B] pb-2">
                  Saving marks this submission as graded and updates the student&apos;s average across classes.
                </div>
              </div>
              <div>
                <label htmlFor="grade-feedback" className="block text-sm font-medium text-[#1C241E] mb-1.5">
                  Teacher feedback
                </label>
                <textarea
                  id="grade-feedback"
                  rows={3}
                  maxLength={1500}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Share encouragement or next steps for this student..."
                  className="w-full px-3 py-2 text-sm border border-[#D4CEC0] rounded-md focus:border-[#1F513F] outline-none resize-y"
                />
              </div>
              <div className="flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F2EEE5] rounded-md transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#1F513F] rounded-md hover:bg-[#163B2E] transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {saving ? 'Saving...' : 'Save grade'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
