import React, { useState } from 'react';
import { BookOpen, Plus, Trash2, X } from 'lucide-react';
import {
  Assignment,
  AssignmentQuestion,
  AssignmentType,
  ClassRoom,
  QuestionType,
} from '../types';
import { generateId } from '../lib/validation';
import { saveAssignment } from '../lib/store';

interface AssignmentComposerModalProps {
  classRoom: ClassRoom;
  existing?: Assignment | null;
  onClose: () => void;
  onSaved: (assignment: Assignment) => void;
}

function makeEmptyQuestion(type: QuestionType = 'multiple_choice'): AssignmentQuestion {
  return {
    id: generateId('q'),
    prompt: '',
    type,
    options: type === 'multiple_choice' ? ['', '', '', ''] : [],
    correctAnswer: '',
    feedbackCorrect: '',
    feedbackIncorrect: '',
    points: 5,
    caseSensitive: false,
  };
}

export function AssignmentComposerModal({
  classRoom,
  existing,
  onClose,
  onSaved,
}: AssignmentComposerModalProps) {
  const [title, setTitle] = useState(existing?.title || '');
  const [instructions, setInstructions] = useState(existing?.instructions || '');
  const [dueDate, setDueDate] = useState(existing?.dueDate || '2027-01-15');
  const [assignmentType, setAssignmentType] = useState<AssignmentType>(
    existing?.assignmentType || 'mixed'
  );
  const [status, setStatus] = useState<'published' | 'draft'>(existing?.status || 'published');
  const [allowPhotoSubmission, setAllowPhotoSubmission] = useState(
    existing?.allowPhotoSubmission ?? true
  );
  const [revealCorrectAnswers, setRevealCorrectAnswers] = useState(
    existing?.revealCorrectAnswers ?? true
  );

  const [hasReading, setHasReading] = useState(existing?.hasReading ?? false);
  const [readingBookTitle, setReadingBookTitle] = useState(existing?.readingBookTitle || '');
  const [readingChapter, setReadingChapter] = useState(existing?.readingChapter || '');
  const [readingPages, setReadingPages] = useState(existing?.readingPages || '');
  const [readingDurationMin, setReadingDurationMin] = useState(
    existing?.readingDurationMin || 15
  );
  const [readingSummary, setReadingSummary] = useState(existing?.readingSummary || '');
  const [readingExternalUrl, setReadingExternalUrl] = useState(
    existing?.readingExternalUrl || ''
  );

  const [questions, setQuestions] = useState<AssignmentQuestion[]>(
    existing?.questions?.length ? existing.questions : [makeEmptyQuestion('multiple_choice')]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0) || 10;

  function updateQuestion(idx: number, patch: Partial<AssignmentQuestion>) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function updateOption(qIdx: number, optIdx: number, value: string) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const oldVal = q.options[optIdx];
        const nextOptions = q.options.map((o, j) => (j === optIdx ? value : o));
        const nextCorrect = q.correctAnswer === oldVal ? value : q.correctAnswer;
        return { ...q, options: nextOptions, correctAnswer: nextCorrect };
      })
    );
  }

  function changeQuestionType(idx: number, nextType: QuestionType) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== idx) return q;
        return {
          ...q,
          type: nextType,
          options:
            nextType === 'multiple_choice'
              ? q.options.length >= 2
                ? q.options
                : ['', '', '', '']
              : [],
          correctAnswer: '',
        };
      })
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter an assignment title.');
      return;
    }
    if (hasReading && !readingBookTitle.trim() && !readingSummary.trim()) {
      setError('Add a textbook title or reading excerpt.');
      return;
    }
    const cleanQuestions = questions.filter((q) => q.prompt.trim().length > 0);
    if (cleanQuestions.length === 0 && !hasReading) {
      setError('Add at least one homework question or enable a textbook reading.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const saved = await saveAssignment(
        classRoom,
        {
          title: title.trim(),
          instructions: instructions.trim(),
          dueDate,
          assignmentType,
          pointsPossible: totalPoints,
          status,
          allowPhotoSubmission,
          revealCorrectAnswers,
          hasReading,
          readingBookTitle: readingBookTitle.trim(),
          readingChapter: readingChapter.trim(),
          readingPages: readingPages.trim(),
          readingDurationMin: Number(readingDurationMin) || 0,
          readingSummary: readingSummary.trim(),
          readingExternalUrl: readingExternalUrl.trim(),
          questions: cleanQuestions,
        },
        existing?.id
      );
      onSaved(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save assignment.');
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#111827]/45 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white border border-[#E5E7EB] rounded-lg shadow-xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="asg-modal-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB] shrink-0">
          <div>
            <h2 id="asg-modal-title" className="font-display text-lg font-semibold text-[#111827]">
              {existing ? 'Edit assignment' : 'Post homework or reading'}
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {classRoom.name} · {classRoom.academicYear}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#6B7280] hover:text-[#111827] rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Core details */}
          <div className="space-y-4">
            <div>
              <label htmlFor="asg-title" className="block text-sm font-medium text-[#111827] mb-1.5">
                Title
              </label>
              <input
                id="asg-title"
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 4 Practice & Linear Graphs"
                className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="asg-type" className="block text-sm font-medium text-[#111827] mb-1.5">
                  Assignment type
                </label>
                <select
                  id="asg-type"
                  value={assignmentType}
                  onChange={(e) => {
                    const next = e.target.value as AssignmentType;
                    setAssignmentType(next);
                    if (next === 'reading') setHasReading(true);
                  }}
                  className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white focus:border-[#0F4C5C] outline-none"
                >
                  <option value="mixed">Homework + Reading</option>
                  <option value="homework">Homework questions</option>
                  <option value="reading">Textbook reading</option>
                </select>
              </div>
              <div>
                <label htmlFor="asg-due" className="block text-sm font-medium text-[#111827] mb-1.5">
                  Due date
                </label>
                <input
                  id="asg-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white focus:border-[#0F4C5C] outline-none tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="asg-status" className="block text-sm font-medium text-[#111827] mb-1.5">
                  Visibility
                </label>
                <select
                  id="asg-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                  className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md bg-white focus:border-[#0F4C5C] outline-none"
                >
                  <option value="published">Published to students</option>
                  <option value="draft">Save as draft</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="asg-inst" className="block text-sm font-medium text-[#111827] mb-1.5">
                Instructions
              </label>
              <textarea
                id="asg-inst"
                rows={2}
                maxLength={3000}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Explain what students should read, solve, or photograph."
                className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none resize-y"
              />
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPhotoSubmission}
                  onChange={(e) => setAllowPhotoSubmission(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0F4C5C]"
                />
                <span>Allow photo uploads of handwritten work</span>
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={revealCorrectAnswers}
                  onChange={(e) => setRevealCorrectAnswers(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0F4C5C]"
                />
                <span>Show correct answer immediately on wrong attempts</span>
              </label>
            </div>
          </div>

          {/* Textbook Reading Section */}
          <div className="pt-5 border-t border-[#E5E7EB]">
            <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                checked={hasReading}
                onChange={(e) => setHasReading(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0F4C5C]"
              />
              <BookOpen className="w-4 h-4 text-[#0F4C5C]" />
              <span>Include textbook reading</span>
            </label>

            {hasReading && (
              <div className="mt-4 space-y-3 pl-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4B5563] mb-1">
                      Textbook title
                    </label>
                    <input
                      type="text"
                      maxLength={180}
                      value={readingBookTitle}
                      onChange={(e) => setReadingBookTitle(e.target.value)}
                      placeholder="Algebra II: Functions & Modeling"
                      className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B5563] mb-1">
                      Chapter or section
                    </label>
                    <input
                      type="text"
                      maxLength={180}
                      value={readingChapter}
                      onChange={(e) => setReadingChapter(e.target.value)}
                      placeholder="Chapter 4.2 — Slope-Intercept Form"
                      className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#4B5563] mb-1">
                      Pages
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={readingPages}
                      onChange={(e) => setReadingPages(e.target.value)}
                      placeholder="pp. 142–151"
                      className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B5563] mb-1">
                      Est. minutes
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      value={readingDurationMin}
                      onChange={(e) => setReadingDurationMin(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B5563] mb-1">
                      Online textbook link (optional)
                    </label>
                    <input
                      type="url"
                      maxLength={500}
                      value={readingExternalUrl}
                      onChange={(e) => setReadingExternalUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B5563] mb-1">
                    Reading excerpt or key concepts (shown inside Homeroom)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={4000}
                    value={readingSummary}
                    onChange={(e) => setReadingSummary(e.target.value)}
                    placeholder="Paste key definitions, equations, or the short passage students should read."
                    className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none resize-y"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Questions & Instant Feedback Builder */}
          <div className="pt-5 border-t border-[#E5E7EB]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#111827]">
                  Questions &amp; answer checks
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5 tabular-nums">
                  {questions.length} of 12 prompts · {totalPoints} total points
                </p>
              </div>
              {questions.length < 12 && (
                <button
                  type="button"
                  onClick={() => setQuestions((prev) => [...prev, makeEmptyQuestion('multiple_choice')])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F4C5C] border border-[#0F4C5C]/30 rounded-md hover:bg-[#EBF3F5] transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add question
                </button>
              )}
            </div>

            <div className="space-y-6">
              {questions.map((q, idx) => (
                <div key={q.id} className="pb-6 border-b border-[#E5E7EB] last:border-b-0 last:pb-0 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono text-xs font-medium text-[#6B7280]">
                      Question {idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={q.type}
                        onChange={(e) => changeQuestionType(idx, e.target.value as QuestionType)}
                        aria-label={`Question ${idx + 1} type`}
                        className="px-2.5 py-1 text-xs border border-[#D1D5DB] rounded-md bg-white text-[#111827]"
                      >
                        <option value="multiple_choice">Multiple choice</option>
                        <option value="short_answer">Short answer</option>
                        <option value="photo_upload">Photo upload</option>
                        <option value="textbook_check">Reading check</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={q.points}
                        onChange={(e) => updateQuestion(idx, { points: Number(e.target.value) })}
                        aria-label={`Question ${idx + 1} points`}
                        className="w-16 px-2 py-1 text-xs border border-[#D1D5DB] rounded-md tabular-nums text-right"
                      />
                      <span className="text-xs text-[#6B7280]">pts</span>
                      <button
                        type="button"
                        onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove question ${idx + 1}`}
                        className="p-1 text-[#6B7280] hover:text-[#B91C1C] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    maxLength={600}
                    value={q.prompt}
                    onChange={(e) => updateQuestion(idx, { prompt: e.target.value })}
                    placeholder="Type the question or prompt..."
                    className="w-full px-3 py-2 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
                  />

                  {q.type === 'multiple_choice' && (
                    <div className="space-y-2 pl-2">
                      <div className="text-xs text-[#6B7280]">
                        Select the radio button next to the correct answer option:
                      </div>
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-2.5">
                          <input
                            type="radio"
                            name={`correct-${q.id}`}
                            checked={opt.trim() !== '' && q.correctAnswer === opt}
                            onChange={() => updateQuestion(idx, { correctAnswer: opt })}
                            className="w-4 h-4 accent-[#15803D]"
                            aria-label={`Mark option ${optIdx + 1} correct`}
                          />
                          <input
                            type="text"
                            maxLength={200}
                            value={opt}
                            onChange={(e) => updateOption(idx, optIdx, e.target.value)}
                            placeholder={`Option ${optIdx + 1}`}
                            className="flex-1 px-3 py-1.5 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {q.type === 'short_answer' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-2">
                      <div>
                        <label className="block text-xs font-medium text-[#4B5563] mb-1">
                          Correct answer(s) — separate alternatives with |
                        </label>
                        <input
                          type="text"
                          maxLength={240}
                          value={q.correctAnswer}
                          onChange={(e) => updateQuestion(idx, { correctAnswer: e.target.value })}
                          placeholder="e.g. 4|x=4|x = 4 (optional)"
                          className="w-full px-3 py-1.5 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
                        />
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-[#4B5563] self-end pb-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={q.caseSensitive}
                          onChange={(e) => updateQuestion(idx, { caseSensitive: e.target.checked })}
                          className="w-3.5 h-3.5 rounded accent-[#0F4C5C]"
                        />
                        <span>Case sensitive match</span>
                      </label>
                    </div>
                  )}

                  {(q.type === 'multiple_choice' || q.type === 'short_answer' || q.type === 'textbook_check') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-2">
                      <div>
                        <label className="block text-xs font-medium text-[#4B5563] mb-1">
                          Instant feedback if correct
                        </label>
                        <input
                          type="text"
                          maxLength={400}
                          value={q.feedbackCorrect}
                          onChange={(e) => updateQuestion(idx, { feedbackCorrect: e.target.value })}
                          placeholder="Great work! Optional note..."
                          className="w-full px-3 py-1.5 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#4B5563] mb-1">
                          Instant feedback / hint if incorrect
                        </label>
                        <input
                          type="text"
                          maxLength={400}
                          value={q.feedbackIncorrect}
                          onChange={(e) => updateQuestion(idx, { feedbackIncorrect: e.target.value })}
                          placeholder="Check chapter 4.2..."
                          className="w-full px-3 py-1.5 text-sm border border-[#D1D5DB] rounded-md focus:border-[#0F4C5C] outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#374151] hover:bg-[#F3F4F6] rounded-md transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? 'Saving...' : existing ? 'Save changes' : 'Post assignment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
