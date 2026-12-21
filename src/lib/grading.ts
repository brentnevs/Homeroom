import { Assignment, AssignmentQuestion, SubmissionAnswer } from '../types';

export interface EvaluatedResult {
  answers: SubmissionAnswer[];
  scoreEarned: number;
  pointsPossible: number;
  percentScore: number;
}

export function normalizeAnswerString(val: string, caseSensitive: boolean): string {
  const collapsed = val.trim().replace(/\s+/g, ' ');
  return caseSensitive ? collapsed : collapsed.toLowerCase();
}

export function evaluateQuestionAnswer(
  q: AssignmentQuestion,
  draft: SubmissionAnswer,
  revealCorrectAnswers: boolean
): SubmissionAnswer {
  const hasPhoto = Boolean(draft.photoId && draft.photoId.length > 0);

  if (q.type === 'photo_upload') {
    if (hasPhoto || draft.answerText.trim().length > 0) {
      return {
        ...draft,
        hasPhoto,
        isCorrect: null,
        pointsEarned: q.points,
        autoFeedback: hasPhoto
          ? 'Photo attached and ready for teacher review.'
          : 'Written explanation submitted for teacher review.',
      };
    }
    return {
      ...draft,
      hasPhoto: false,
      isCorrect: false,
      pointsEarned: 0,
      autoFeedback: 'Upload a photo of your work or add a short note before submitting.',
    };
  }

  if (q.type === 'textbook_check') {
    const confirmed = draft.selectedOption === 'confirmed' || draft.answerText.trim().length > 0;
    return {
      ...draft,
      hasPhoto,
      isCorrect: confirmed,
      pointsEarned: confirmed ? q.points : 0,
      autoFeedback: confirmed
        ? q.feedbackCorrect || 'Reading check recorded.'
        : q.feedbackIncorrect || 'Confirm you completed the assigned reading to earn credit.',
    };
  }

  if (q.type === 'multiple_choice') {
    const chosen = draft.selectedOption.trim();
    if (!chosen) {
      return {
        ...draft,
        hasPhoto,
        isCorrect: false,
        pointsEarned: 0,
        autoFeedback: 'Select an answer option.',
      };
    }
    const hasKey = q.correctAnswer.trim().length > 0;
    if (!hasKey) {
      return {
        ...draft,
        hasPhoto,
        isCorrect: null,
        pointsEarned: q.points,
        autoFeedback: 'Response recorded for teacher review.',
      };
    }
    const isRight = normalizeAnswerString(chosen, false) === normalizeAnswerString(q.correctAnswer, false);
    const wrongMsg = revealCorrectAnswers
      ? `${q.feedbackIncorrect ? `${q.feedbackIncorrect} ` : ''}Correct answer: ${q.correctAnswer}.`
      : q.feedbackIncorrect || 'Review the textbook notes and try again.';
    return {
      ...draft,
      hasPhoto,
      isCorrect: isRight,
      pointsEarned: isRight ? q.points : 0,
      autoFeedback: isRight
        ? q.feedbackCorrect || 'Correct. Great work!'
        : wrongMsg,
    };
  }

  // short_answer
  const response = draft.answerText.trim();
  if (!response && !hasPhoto) {
    return {
      ...draft,
      hasPhoto: false,
      isCorrect: false,
      pointsEarned: 0,
      autoFeedback: 'Type an answer or attach a photo of your work.',
    };
  }
  const hasKey = q.correctAnswer.trim().length > 0;
  if (!hasKey) {
    return {
      ...draft,
      hasPhoto,
      isCorrect: null,
      pointsEarned: q.points,
      autoFeedback: 'Submitted for teacher review.',
    };
  }

  // Support comma-separated acceptable answers in correctAnswer (e.g. "x = 4, 4, x=4")
  const accepted = q.correctAnswer
    .split('|')
    .map((s) => normalizeAnswerString(s, q.caseSensitive))
    .filter(Boolean);
  const candidate = normalizeAnswerString(response, q.caseSensitive);
  const isRight = accepted.includes(candidate);

  const wrongMsg = revealCorrectAnswers
    ? `${q.feedbackIncorrect ? `${q.feedbackIncorrect} ` : ''}Expected answer: ${q.correctAnswer.split('|')[0].trim()}.`
    : q.feedbackIncorrect || 'Not quite yet — check your steps against the reading excerpt.';

  return {
    ...draft,
    hasPhoto,
    isCorrect: isRight,
    pointsEarned: isRight ? q.points : 0,
    autoFeedback: isRight
      ? q.feedbackCorrect || 'Correct answer.'
      : wrongMsg,
  };
}

export function evaluateAssignmentSubmission(
  assignment: Assignment,
  draftAnswers: Record<string, SubmissionAnswer>,
  readingCompleted: boolean
): EvaluatedResult {
  const answers: SubmissionAnswer[] = assignment.questions.map((q) => {
    const existing = draftAnswers[q.id] || {
      questionId: q.id,
      answerText: '',
      selectedOption: '',
      isCorrect: null,
      autoFeedback: '',
      pointsEarned: 0,
      hasPhoto: false,
      photoId: '',
    };
    return evaluateQuestionAnswer(q, existing, assignment.revealCorrectAnswers);
  });

  const questionPointsPossible = assignment.questions.reduce((sum, q) => sum + (q.points || 0), 0);
  const questionPointsEarned = answers.reduce((sum, a) => sum + (a.pointsEarned || 0), 0);

  let pointsPossible = questionPointsPossible > 0 ? questionPointsPossible : assignment.pointsPossible;
  let scoreEarned = questionPointsEarned;

  if (assignment.questions.length === 0) {
    pointsPossible = assignment.pointsPossible || 10;
    scoreEarned = assignment.hasReading ? (readingCompleted ? pointsPossible : 0) : pointsPossible;
  }

  const percentScore =
    pointsPossible > 0 ? Math.min(100, Math.max(0, Math.round((scoreEarned / pointsPossible) * 100))) : 0;

  return {
    answers,
    scoreEarned,
    pointsPossible,
    percentScore,
  };
}
