import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { emailKey, generateId, generateJoinCode } from './validation';

/**
 * Optional one-click starter classes spanning 2 academic years so a teacher can
 * immediately explore progress bars, textbook reading, instant feedback, and
 * cross-class multi-year student history. Only runs when explicitly clicked.
 */
export async function seedExampleWorkspace(
  teacherUid: string,
  teacherName: string,
  teacherEmail: string
): Promise<void> {
  const cleanTeacherEmail = teacherEmail.trim().toLowerCase();

  const c1Id = generateId('cls_alg');
  const c2Id = generateId('cls_bio');
  const c3Id = generateId('cls_geo');

  const c1Code = generateJoinCode();
  const c2Code = generateJoinCode();
  const c3Code = generateJoinCode();

  // Batch 1: Classes & Join Codes
  try {
    const b1 = writeBatch(db);
    const classes = [
      {
        id: c1Id,
        name: 'Algebra II',
        subject: 'Mathematics',
        academicYear: '2026-2027',
        term: 'Fall',
        section: 'Period 2',
        room: 'Room 204',
        joinCode: c1Code,
        bannerKey: 'math',
        assignmentCount: 2,
        studentCount: 3,
      },
      {
        id: c2Id,
        name: 'Biology Foundations',
        subject: 'Science',
        academicYear: '2026-2027',
        term: 'Fall',
        section: 'Period 4',
        room: 'Lab 112',
        joinCode: c2Code,
        bannerKey: 'science',
        assignmentCount: 1,
        studentCount: 2,
      },
      {
        id: c3Id,
        name: 'Geometry & Proofs',
        subject: 'Mathematics',
        academicYear: '2025-2026',
        term: 'Full Year',
        section: 'Period 1',
        room: 'Room 204',
        joinCode: c3Code,
        bannerKey: 'math',
        assignmentCount: 2,
        studentCount: 2,
      },
    ];

    for (const c of classes) {
      b1.set(doc(db, 'classes', c.id), {
        ...c,
        teacherUid,
        teacherName,
        teacherEmail: cleanTeacherEmail,
        sharedTeacherEmails: [],
        archived: c.academicYear !== '2026-2027',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      b1.set(doc(db, 'classCodes', c.joinCode), {
        code: c.joinCode,
        classId: c.id,
        className: c.name,
        academicYear: c.academicYear,
        subject: c.subject,
        term: c.term,
        section: c.section,
        bannerKey: c.bannerKey,
        teacherUid,
        teacherName,
        active: true,
        createdAt: serverTimestamp(),
      });
    }
    await b1.commit();

    // Batch 2: Assignments, Students & Cross-Year Enrollments
    const b2 = writeBatch(db);

    const students = [
      {
        email: 'maya.lin@school.edu',
        name: 'Maya Lin',
        parent: 'david.lin@family.org',
        classes: [
          { id: c1Id, name: 'Algebra II', subject: 'Mathematics', year: '2026-2027', term: 'Fall', section: 'Period 2', banner: 'math', code: c1Code, done: 2, total: 2, read: 1, avg: 95, timeSecs: 2520 },
          { id: c2Id, name: 'Biology Foundations', subject: 'Science', year: '2026-2027', term: 'Fall', section: 'Period 4', banner: 'science', code: c2Code, done: 1, total: 1, read: 1, avg: 92, timeSecs: 1380 },
          { id: c3Id, name: 'Geometry & Proofs', subject: 'Mathematics', year: '2025-2026', term: 'Full Year', section: 'Period 1', banner: 'math', code: c3Code, done: 2, total: 2, read: 1, avg: 90, timeSecs: 2940 },
        ],
      },
      {
        email: 'alex.rivera@school.edu',
        name: 'Alex Rivera',
        parent: 'sofia.rivera@family.org',
        classes: [
          { id: c1Id, name: 'Algebra II', subject: 'Mathematics', year: '2026-2027', term: 'Fall', section: 'Period 2', banner: 'math', code: c1Code, done: 1, total: 2, read: 1, avg: 78, timeSecs: 1620 },
          { id: c2Id, name: 'Biology Foundations', subject: 'Science', year: '2026-2027', term: 'Fall', section: 'Period 4', banner: 'science', code: c2Code, done: 0, total: 1, read: 0, avg: 0, timeSecs: 0 },
          { id: c3Id, name: 'Geometry & Proofs', subject: 'Mathematics', year: '2025-2026', term: 'Full Year', section: 'Period 1', banner: 'math', code: c3Code, done: 1, total: 2, read: 0, avg: 74, timeSecs: 1140 },
        ],
      },
      {
        email: 'jordan.patel@school.edu',
        name: 'Jordan Patel',
        parent: 'neha.patel@family.org',
        classes: [
          { id: c1Id, name: 'Algebra II', subject: 'Mathematics', year: '2026-2027', term: 'Fall', section: 'Period 2', banner: 'math', code: c1Code, done: 2, total: 2, read: 1, avg: 88, timeSecs: 2100 },
        ],
      },
    ];

    for (const s of students) {
      const mKey = emailKey(s.email);
      const pKey = emailKey(s.parent);
      for (const cl of s.classes) {
        const enrId = `${cl.id}__${mKey}`;
        b2.set(doc(db, 'enrollments', enrId), {
          id: enrId,
          classId: cl.id,
          teacherUid,
          teacherName,
          sharedTeacherEmails: [],
          className: cl.name,
          subject: cl.subject,
          academicYear: cl.year,
          term: cl.term,
          section: cl.section,
          bannerKey: cl.banner,
          joinCode: cl.code,
          studentEmail: s.email,
          studentName: s.name,
          studentUid: '',
          parentEmails: [s.parent],
          status: 'invited',
          joinMethod: 'invite',
          joinCodeUsed: '',
          completedCount: cl.done,
          totalAssignments: cl.total,
          readingCompletedCount: cl.read,
          averageScore: cl.avg,
          totalTimeSpentSeconds: cl.timeSecs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        b2.set(doc(db, 'classes', cl.id, 'members', mKey), {
          id: mKey,
          classId: cl.id,
          email: s.email,
          role: 'student',
          linkedStudentEmails: [],
          addedByUid: teacherUid,
          createdAt: serverTimestamp(),
        });
        b2.set(doc(db, 'classes', cl.id, 'members', pKey), {
          id: pKey,
          classId: cl.id,
          email: s.parent,
          role: 'parent',
          linkedStudentEmails: [s.email],
          addedByUid: teacherUid,
          createdAt: serverTimestamp(),
        });
      }
    }

    const asg1Id = generateId('asg');
    const asg2Id = generateId('asg');
    const asg3Id = generateId('asg');
    const asg4Id = generateId('asg');
    const asg5Id = generateId('asg');

    b2.set(doc(db, 'classes', c1Id, 'assignments', asg1Id), {
      id: asg1Id,
      classId: c1Id,
      teacherUid,
      academicYear: '2026-2027',
      title: 'Quadratic Equations Practice & Reading',
      instructions: 'Read the short textbook excerpt on factoring and vertex form, then complete all three prompts. You may attach a photo of your handwritten graphs.',
      dueDate: '2027-01-12',
      assignmentType: 'mixed',
      pointsPossible: 15,
      status: 'published',
      allowPhotoSubmission: true,
      revealCorrectAnswers: true,
      hasReading: true,
      readingBookTitle: 'Algebra II: Functions & Modeling',
      readingChapter: 'Chapter 3.2 — Vertex Form & Factoring',
      readingPages: 'pp. 118–124',
      readingDurationMin: 15,
      readingSummary: 'A quadratic function in vertex form is written as f(x) = a(x - h)^2 + k, where (h, k) is the parabola vertex. When a > 0, the parabola opens upward and k is the minimum value. To find x-intercepts, factor the standard form ax^2 + bx + c = 0 or solve for x after isolating the squared binomial.',
      readingExternalUrl: '',
      questions: [
        {
          id: 'q1',
          prompt: 'What is the vertex of f(x) = 2(x - 3)^2 + 5?',
          type: 'multiple_choice',
          options: ['(-3, 5)', '(3, 5)', '(3, -5)', '(2, 5)'],
          correctAnswer: '(3, 5)',
          feedbackCorrect: 'Correct. In a(x - h)^2 + k, h = 3 and k = 5.',
          feedbackIncorrect: 'Check the sign inside (x - h)^2 — subtracting 3 shifts the graph right to +3.',
          points: 5,
          caseSensitive: false,
        },
        {
          id: 'q2',
          prompt: 'Solve for the positive root of x^2 - 9 = 0.',
          type: 'short_answer',
          options: [],
          correctAnswer: '3|x=3|x = 3',
          feedbackCorrect: 'Spot on: (x - 3)(x + 3) = 0 gives positive root x = 3.',
          feedbackIncorrect: 'Move 9 to the right side and take the positive square root.',
          points: 5,
          caseSensitive: false,
        },
        {
          id: 'q3',
          prompt: 'Upload a photo of your hand-sketched parabola for f(x) = (x - 1)^2 - 4.',
          type: 'photo_upload',
          options: [],
          correctAnswer: '',
          feedbackCorrect: '',
          feedbackIncorrect: '',
          points: 5,
          caseSensitive: false,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    b2.set(doc(db, 'classes', c1Id, 'assignments', asg2Id), {
      id: asg2Id,
      classId: c1Id,
      teacherUid,
      academicYear: '2026-2027',
      title: 'Linear Systems Checkpoint',
      instructions: 'Solve the system using substitution or elimination and check your answer.',
      dueDate: '2027-01-20',
      assignmentType: 'homework',
      pointsPossible: 10,
      status: 'published',
      allowPhotoSubmission: true,
      revealCorrectAnswers: true,
      hasReading: false,
      readingBookTitle: '',
      readingChapter: '',
      readingPages: '',
      readingDurationMin: 0,
      readingSummary: '',
      readingExternalUrl: '',
      questions: [
        {
          id: 'q1',
          prompt: 'If y = 2x + 1 and x + y = 7, what is the value of x?',
          type: 'short_answer',
          options: [],
          correctAnswer: '2|x=2|x = 2',
          feedbackCorrect: 'Right! Substituting gives 3x + 1 = 7, so x = 2.',
          feedbackIncorrect: 'Substitute y = 2x + 1 into x + y = 7 and combine like terms.',
          points: 10,
          caseSensitive: false,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    b2.set(doc(db, 'classes', c2Id, 'assignments', asg3Id), {
      id: asg3Id,
      classId: c2Id,
      teacherUid,
      academicYear: '2026-2027',
      title: 'Cellular Respiration Textbook Reading',
      instructions: 'Review the key stages of cellular respiration and complete the instant check below.',
      dueDate: '2027-01-15',
      assignmentType: 'reading',
      pointsPossible: 10,
      status: 'published',
      allowPhotoSubmission: false,
      revealCorrectAnswers: true,
      hasReading: true,
      readingBookTitle: 'Modern Biology: Systems & Energy',
      readingChapter: 'Chapter 7.1 — Glycolysis & ATP',
      readingPages: 'pp. 202–209',
      readingDurationMin: 18,
      readingSummary: 'Cellular respiration converts chemical energy in glucose into ATP across three main stages: glycolysis in the cytoplasm, the citric acid cycle in the mitochondrial matrix, and oxidative phosphorylation along the inner mitochondrial membrane.',
      readingExternalUrl: '',
      questions: [
        {
          id: 'q1',
          prompt: 'Where does glycolysis take place inside a eukaryotic cell?',
          type: 'multiple_choice',
          options: ['Nucleus', 'Cytoplasm', 'Chloroplast', 'Cell membrane'],
          correctAnswer: 'Cytoplasm',
          feedbackCorrect: 'Correct. Glycolysis occurs outside the mitochondria in the cytoplasm.',
          feedbackIncorrect: 'Remember that glycolysis does not require oxygen or enter the mitochondria yet.',
          points: 10,
          caseSensitive: false,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    b2.set(doc(db, 'classes', c3Id, 'assignments', asg4Id), {
      id: asg4Id,
      classId: c3Id,
      teacherUid,
      academicYear: '2025-2026',
      title: 'Triangle Congruence Theorems',
      instructions: 'Review SSS, SAS, ASA, and AAS congruence criteria.',
      dueDate: '2025-11-18',
      assignmentType: 'mixed',
      pointsPossible: 10,
      status: 'published',
      allowPhotoSubmission: true,
      revealCorrectAnswers: true,
      hasReading: true,
      readingBookTitle: 'Euclidean Geometry Essentials',
      readingChapter: 'Chapter 5.1 — Congruence Proofs',
      readingPages: 'pp. 155–162',
      readingDurationMin: 12,
      readingSummary: 'Two triangles are congruent when all corresponding sides and angles are equal. Notice that SSA does not guarantee congruence in general.',
      readingExternalUrl: '',
      questions: [
        {
          id: 'q1',
          prompt: 'Which criterion does NOT guarantee triangle congruence?',
          type: 'multiple_choice',
          options: ['SSS', 'SAS', 'ASA', 'SSA'],
          correctAnswer: 'SSA',
          feedbackCorrect: 'Correct — SSA is the ambiguous case.',
          feedbackIncorrect: 'Look closely at the angle position relative to the two sides.',
          points: 10,
          caseSensitive: false,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    b2.set(doc(db, 'classes', c3Id, 'assignments', asg5Id), {
      id: asg5Id,
      classId: c3Id,
      teacherUid,
      academicYear: '2025-2026',
      title: 'Pythagorean Theorem Applications',
      instructions: 'Calculate missing side lengths for right triangles.',
      dueDate: '2026-02-04',
      assignmentType: 'homework',
      pointsPossible: 10,
      status: 'published',
      allowPhotoSubmission: true,
      revealCorrectAnswers: true,
      hasReading: false,
      readingBookTitle: '',
      readingChapter: '',
      readingPages: '',
      readingDurationMin: 0,
      readingSummary: '',
      readingExternalUrl: '',
      questions: [
        {
          id: 'q1',
          prompt: 'A right triangle has legs 6 and 8. What is the hypotenuse length?',
          type: 'short_answer',
          options: [],
          correctAnswer: '10',
          feedbackCorrect: 'Correct: sqrt(36 + 64) = sqrt(100) = 10.',
          feedbackIncorrect: 'Compute 6^2 + 8^2, then take the square root.',
          points: 10,
          caseSensitive: false,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await b2.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'sample_workspace');
  }
}
