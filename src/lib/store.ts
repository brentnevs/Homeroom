import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  AcademicTerm,
  Assignment,
  ClassCode,
  ClassRoom,
  ClassSubject,
  Enrollment,
  Submission,
  SubmissionPhoto,
  UserProfile,
  UserRole,
} from '../types';
import {
  clampNum,
  clampStr,
  emailKey,
  generateId,
  generateJoinCode,
  isValidEmail,
  isValidHttpsUrl,
  normalizeEmail,
  subjectToBannerKey,
} from './validation';

// ---------------------------------------------------------------------------
// User Profiles
// ---------------------------------------------------------------------------
export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
  preferredRole: UserRole = 'teacher'
): Promise<UserProfile> {
  const existing = await getUserProfile(uid);
  if (existing) return existing;

  const cleanEmail = normalizeEmail(email);
  const cleanName = clampStr(displayName || cleanEmail.split('@')[0] || 'Member', 120);
  const path = `users/${uid}`;
  const payload = {
    uid,
    email: cleanEmail,
    displayName: cleanName,
    preferredRole,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid), payload);
    return { uid, email: cleanEmail, displayName: cleanName, preferredRole };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateUserRole(uid: string, preferredRole: UserRole): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferredRole,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Classes (Teacher owned + co-teacher shared)
// ---------------------------------------------------------------------------
export async function fetchTeacherClasses(uid: string, teacherEmail: string): Promise<ClassRoom[]> {
  const cleanEmail = normalizeEmail(teacherEmail);
  try {
    const [ownedSnap, sharedSnap] = await Promise.all([
      getDocs(query(collection(db, 'classes'), where('teacherUid', '==', uid), limit(60))),
      getDocs(
        query(
          collection(db, 'classes'),
          where('sharedTeacherEmails', 'array-contains', cleanEmail),
          limit(60)
        )
      ),
    ]);
    const map = new Map<string, ClassRoom>();
    ownedSnap.docs.forEach((d) => map.set(d.id, d.data() as ClassRoom));
    sharedSnap.docs.forEach((d) => map.set(d.id, d.data() as ClassRoom));
    return Array.from(map.values()).sort((a, b) => {
      if (a.academicYear !== b.academicYear) return b.academicYear.localeCompare(a.academicYear);
      return a.name.localeCompare(b.name);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'classes');
  }
}

export async function fetchClassById(classId: string): Promise<ClassRoom | null> {
  const path = `classes/${classId}`;
  try {
    const snap = await getDoc(doc(db, 'classes', classId));
    return snap.exists() ? (snap.data() as ClassRoom) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export interface CreateClassInput {
  name: string;
  subject: ClassSubject;
  academicYear: string;
  term: AcademicTerm;
  section: string;
  room: string;
  teacherUid: string;
  teacherName: string;
  teacherEmail: string;
}

export async function createClassRoom(input: CreateClassInput): Promise<ClassRoom> {
  const classId = generateId('cls');
  let joinCode = generateJoinCode();

  // Check collision up to 3 times
  for (let i = 0; i < 3; i++) {
    try {
      const codeSnap = await getDoc(doc(db, 'classCodes', joinCode));
      if (!codeSnap.exists()) break;
      joinCode = generateJoinCode();
    } catch {
      break;
    }
  }

  const bannerKey = subjectToBannerKey(input.subject);
  const classDoc = {
    id: classId,
    teacherUid: input.teacherUid,
    teacherName: clampStr(input.teacherName || 'Teacher', 120),
    teacherEmail: normalizeEmail(input.teacherEmail),
    sharedTeacherEmails: [] as string[],
    name: clampStr(input.name, 120),
    subject: input.subject,
    academicYear: input.academicYear,
    term: input.term,
    section: clampStr(input.section, 40),
    room: clampStr(input.room, 40),
    joinCode,
    bannerKey,
    archived: false,
    assignmentCount: 0,
    studentCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const codeDoc = {
    code: joinCode,
    classId,
    className: classDoc.name,
    academicYear: classDoc.academicYear,
    subject: classDoc.subject,
    term: classDoc.term,
    section: classDoc.section,
    bannerKey,
    teacherUid: classDoc.teacherUid,
    teacherName: classDoc.teacherName,
    active: true,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'classes', classId), classDoc);
    batch.set(doc(db, 'classCodes', joinCode), codeDoc);
    await batch.commit();
    return { ...classDoc, createdAt: undefined, updatedAt: undefined };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `classes/${classId}`);
  }
}

export async function addCoTeacherToClass(
  classRoom: ClassRoom,
  coTeacherEmail: string,
  addedByUid: string
): Promise<string[]> {
  const cleanEmail = normalizeEmail(coTeacherEmail);
  if (!isValidEmail(cleanEmail)) throw new Error('Enter a valid colleague email address.');
  if (cleanEmail === normalizeEmail(classRoom.teacherEmail)) {
    throw new Error('You already own this class.');
  }
  const existing = classRoom.sharedTeacherEmails || [];
  if (existing.includes(cleanEmail)) return existing;
  if (existing.length >= 5) throw new Error('Up to 5 colleague teachers can be shared per class.');

  const updated = [...existing, cleanEmail];
  const mId = emailKey(cleanEmail);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'classes', classRoom.id), {
      sharedTeacherEmails: updated,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'classes', classRoom.id, 'members', mId), {
      id: mId,
      classId: classRoom.id,
      email: cleanEmail,
      role: 'co_teacher',
      linkedStudentEmails: [],
      addedByUid,
      createdAt: serverTimestamp(),
    });

    // Propagate sharedTeacherEmails to existing class enrollments so co-teacher can query them
    const enrSnap = await getDocs(
      query(
        collection(db, 'enrollments'),
        where('teacherUid', '==', classRoom.teacherUid),
        where('classId', '==', classRoom.id),
        limit(100)
      )
    );
    enrSnap.docs.forEach((d) => {
      batch.update(d.ref, {
        sharedTeacherEmails: updated,
        updatedAt: serverTimestamp(),
      });
    });

    await batch.commit();
    return updated;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `classes/${classRoom.id}`);
  }
}

export async function deleteClassRoom(classRoom: ClassRoom): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'classCodes', classRoom.joinCode));
    batch.delete(doc(db, 'classes', classRoom.id));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `classes/${classRoom.id}`);
  }
}

// ---------------------------------------------------------------------------
// Join by Code (Students)
// ---------------------------------------------------------------------------
export async function lookupClassCode(rawCode: string): Promise<ClassCode | null> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) return null;
  const path = `classCodes/${code}`;
  try {
    const snap = await getDoc(doc(db, 'classCodes', code));
    if (!snap.exists()) return null;
    const data = snap.data() as ClassCode;
    return data.active ? data : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function joinClassByCode(
  codeInfo: ClassCode,
  studentUid: string,
  studentEmail: string,
  studentName: string
): Promise<Enrollment> {
  const cleanEmail = normalizeEmail(studentEmail);
  const mKey = emailKey(cleanEmail);
  const enrollmentId = `${codeInfo.classId}__${mKey}`;

  // Check if already invited or enrolled
  const existingRef = doc(db, 'enrollments', enrollmentId);
  try {
    const snap = await getDoc(existingRef);
    if (snap.exists()) {
      const existing = snap.data() as Enrollment;
      if (existing.status === 'invited' || !existing.studentUid) {
        await updateDoc(existingRef, {
          studentUid,
          studentName: clampStr(studentName || existing.studentName, 120),
          status: 'active',
          updatedAt: serverTimestamp(),
        });
        return { ...existing, studentUid, status: 'active' };
      }
      return existing;
    }
  } catch {
    // Non-existent doc triggers permission denied on get because resource doesn't exist yet -> proceed to create
  }

  const enrollmentDoc = {
    id: enrollmentId,
    classId: codeInfo.classId,
    teacherUid: codeInfo.teacherUid,
    teacherName: clampStr(codeInfo.teacherName, 120),
    sharedTeacherEmails: [] as string[],
    className: clampStr(codeInfo.className, 120),
    subject: clampStr(codeInfo.subject, 60),
    academicYear: codeInfo.academicYear,
    term: clampStr(codeInfo.term, 20),
    section: clampStr(codeInfo.section, 40),
    bannerKey: codeInfo.bannerKey as Enrollment['bannerKey'],
    joinCode: codeInfo.code,
    studentEmail: cleanEmail,
    studentName: clampStr(studentName || cleanEmail.split('@')[0], 120),
    studentUid,
    parentEmails: [] as string[],
    status: 'active' as const,
    joinMethod: 'code' as const,
    joinCodeUsed: codeInfo.code,
    completedCount: 0,
    totalAssignments: 0,
    readingCompletedCount: 0,
    averageScore: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const memberDoc = {
    id: mKey,
    classId: codeInfo.classId,
    email: cleanEmail,
    role: 'student' as const,
    linkedStudentEmails: [] as string[],
    addedByUid: studentUid,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(existingRef, enrollmentDoc);
    batch.set(doc(db, 'classes', codeInfo.classId, 'members', mKey), memberDoc);
    await batch.commit();
    return { ...enrollmentDoc, createdAt: undefined, updatedAt: undefined };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `enrollments/${enrollmentId}`);
  }
}

// ---------------------------------------------------------------------------
// Enrollments & Parent Sharing
// ---------------------------------------------------------------------------
export async function fetchClassEnrollments(
  classRoom: ClassRoom,
  isOwner: boolean,
  viewerEmail: string
): Promise<Enrollment[]> {
  try {
    const q = isOwner
      ? query(
          collection(db, 'enrollments'),
          where('teacherUid', '==', classRoom.teacherUid),
          where('classId', '==', classRoom.id),
          limit(100)
        )
      : query(
          collection(db, 'enrollments'),
          where('classId', '==', classRoom.id),
          where('sharedTeacherEmails', 'array-contains', normalizeEmail(viewerEmail)),
          limit(100)
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Enrollment)
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'enrollments');
  }
}

export async function fetchAllTeacherEnrollments(
  uid: string,
  teacherEmail: string
): Promise<Enrollment[]> {
  const cleanEmail = normalizeEmail(teacherEmail);
  try {
    const [ownSnap, sharedSnap] = await Promise.all([
      getDocs(query(collection(db, 'enrollments'), where('teacherUid', '==', uid), limit(300))),
      getDocs(
        query(
          collection(db, 'enrollments'),
          where('sharedTeacherEmails', 'array-contains', cleanEmail),
          limit(200)
        )
      ),
    ]);
    const map = new Map<string, Enrollment>();
    ownSnap.docs.forEach((d) => map.set(d.id, d.data() as Enrollment));
    sharedSnap.docs.forEach((d) => map.set(d.id, d.data() as Enrollment));
    return Array.from(map.values()).sort((a, b) => {
      if (a.academicYear !== b.academicYear) return b.academicYear.localeCompare(a.academicYear);
      return a.className.localeCompare(b.className);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'enrollments');
  }
}

export async function fetchStudentEnrollments(studentEmail: string): Promise<Enrollment[]> {
  const cleanEmail = normalizeEmail(studentEmail);
  try {
    const snap = await getDocs(
      query(collection(db, 'enrollments'), where('studentEmail', '==', cleanEmail), limit(100))
    );
    return snap.docs
      .map((d) => d.data() as Enrollment)
      .sort((a, b) => {
        if (a.academicYear !== b.academicYear) return b.academicYear.localeCompare(a.academicYear);
        return a.className.localeCompare(b.className);
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'enrollments');
  }
}

export async function fetchParentEnrollments(parentEmail: string): Promise<Enrollment[]> {
  const cleanEmail = normalizeEmail(parentEmail);
  try {
    const snap = await getDocs(
      query(
        collection(db, 'enrollments'),
        where('parentEmails', 'array-contains', cleanEmail),
        limit(100)
      )
    );
    return snap.docs
      .map((d) => d.data() as Enrollment)
      .sort((a, b) => {
        if (a.academicYear !== b.academicYear) return b.academicYear.localeCompare(a.academicYear);
        return a.studentName.localeCompare(b.studentName);
      });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'enrollments');
  }
}

export async function inviteStudentByEmail(
  classRoom: ClassRoom,
  studentEmail: string,
  studentName: string,
  parentEmailRaw: string,
  addedByUid: string,
  totalAssignments: number
): Promise<Enrollment> {
  const cleanEmail = normalizeEmail(studentEmail);
  if (!isValidEmail(cleanEmail)) throw new Error('Please enter a valid student email address.');

  const parentEmails: string[] = [];
  if (parentEmailRaw.trim()) {
    const pEmail = normalizeEmail(parentEmailRaw);
    if (!isValidEmail(pEmail)) throw new Error('Please enter a valid parent email address.');
    parentEmails.push(pEmail);
  }

  const mKey = emailKey(cleanEmail);
  const enrollmentId = `${classRoom.id}__${mKey}`;

  const enrollmentDoc = {
    id: enrollmentId,
    classId: classRoom.id,
    teacherUid: classRoom.teacherUid,
    teacherName: clampStr(classRoom.teacherName, 120),
    sharedTeacherEmails: classRoom.sharedTeacherEmails || [],
    className: clampStr(classRoom.name, 120),
    subject: clampStr(classRoom.subject, 60),
    academicYear: classRoom.academicYear,
    term: clampStr(classRoom.term, 20),
    section: clampStr(classRoom.section, 40),
    bannerKey: classRoom.bannerKey,
    joinCode: classRoom.joinCode,
    studentEmail: cleanEmail,
    studentName: clampStr(studentName || cleanEmail.split('@')[0], 120),
    studentUid: '',
    parentEmails,
    status: 'invited' as const,
    joinMethod: 'invite' as const,
    joinCodeUsed: '',
    completedCount: 0,
    totalAssignments: clampNum(totalAssignments, 0, 500),
    readingCompletedCount: 0,
    averageScore: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'enrollments', enrollmentId), enrollmentDoc);
    batch.set(doc(db, 'classes', classRoom.id, 'members', mKey), {
      id: mKey,
      classId: classRoom.id,
      email: cleanEmail,
      role: 'student',
      linkedStudentEmails: [],
      addedByUid,
      createdAt: serverTimestamp(),
    });

    for (const pEmail of parentEmails) {
      const pKey = emailKey(pEmail);
      const pRef = doc(db, 'classes', classRoom.id, 'members', pKey);
      let linked = [cleanEmail];
      try {
        const pSnap = await getDoc(pRef);
        if (pSnap.exists()) {
          const prev = (pSnap.data().linkedStudentEmails as string[]) || [];
          linked = Array.from(new Set([...prev, cleanEmail])).slice(0, 5);
          batch.update(pRef, { linkedStudentEmails: linked });
          continue;
        }
      } catch {
        // create new parent gate doc
      }
      batch.set(pRef, {
        id: pKey,
        classId: classRoom.id,
        email: pEmail,
        role: 'parent',
        linkedStudentEmails: linked,
        addedByUid,
        createdAt: serverTimestamp(),
      });
    }

    batch.update(doc(db, 'classes', classRoom.id), {
      studentCount: clampNum((classRoom.studentCount || 0) + 1, 0, 500),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { ...enrollmentDoc, createdAt: undefined, updatedAt: undefined };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `enrollments/${enrollmentId}`);
  }
}

export async function linkParentEmail(
  enrollment: Enrollment,
  parentEmailRaw: string,
  addedByUid: string,
  isStudentSelf: boolean
): Promise<string[]> {
  const pEmail = normalizeEmail(parentEmailRaw);
  if (!isValidEmail(pEmail)) throw new Error('Enter a valid parent or guardian email.');
  if (enrollment.parentEmails.includes(pEmail)) return enrollment.parentEmails;
  if (enrollment.parentEmails.length >= 5) {
    throw new Error('Up to 5 parent emails can be linked per student.');
  }

  const nextParents = [...enrollment.parentEmails, pEmail];
  const pKey = emailKey(pEmail);
  const pRef = doc(db, 'classes', enrollment.classId, 'members', pKey);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'enrollments', enrollment.id), {
      parentEmails: nextParents,
      updatedAt: serverTimestamp(),
    });

    if (isStudentSelf) {
      batch.set(pRef, {
        id: pKey,
        classId: enrollment.classId,
        email: pEmail,
        role: 'parent',
        linkedStudentEmails: [enrollment.studentEmail],
        addedByUid,
        createdAt: serverTimestamp(),
      });
    } else {
      let linked = [enrollment.studentEmail];
      const existingParentSnap = await getDoc(pRef);
      if (existingParentSnap.exists()) {
        const prev = (existingParentSnap.data().linkedStudentEmails as string[]) || [];
        linked = Array.from(new Set([...prev, enrollment.studentEmail])).slice(0, 5);
        batch.update(pRef, { linkedStudentEmails: linked });
      } else {
        batch.set(pRef, {
          id: pKey,
          classId: enrollment.classId,
          email: pEmail,
          role: 'parent',
          linkedStudentEmails: linked,
          addedByUid,
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return nextParents;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `enrollments/${enrollment.id}`);
  }
}

export async function claimInvitedEnrollment(
  enrollment: Enrollment,
  studentUid: string,
  displayName: string
): Promise<void> {
  if (enrollment.status === 'active' && enrollment.studentUid === studentUid) return;
  try {
    await updateDoc(doc(db, 'enrollments', enrollment.id), {
      studentUid,
      studentName: clampStr(displayName || enrollment.studentName, 120),
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `enrollments/${enrollment.id}`);
  }
}

export async function removeEnrollment(enrollment: Enrollment): Promise<void> {
  const mKey = emailKey(enrollment.studentEmail);
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'enrollments', enrollment.id));
    batch.delete(doc(db, 'classes', enrollment.classId, 'members', mKey));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `enrollments/${enrollment.id}`);
  }
}

// ---------------------------------------------------------------------------
// Assignments
// ---------------------------------------------------------------------------
export async function fetchAssignments(classId: string): Promise<Assignment[]> {
  const path = `classes/${classId}/assignments`;
  try {
    const snap = await getDocs(query(collection(db, 'classes', classId, 'assignments'), limit(100)));
    return snap.docs
      .map((d) => d.data() as Assignment)
      .sort((a, b) => (b.dueDate || '').localeCompare(a.dueDate || ''));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveAssignment(
  classRoom: ClassRoom,
  draft: Omit<Assignment, 'id' | 'classId' | 'teacherUid' | 'academicYear' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<Assignment> {
  if (!isValidHttpsUrl(draft.readingExternalUrl)) {
    throw new Error('Textbook link must start with https://');
  }
  const assignmentId = existingId || generateId('asg');
  const sanitizedQuestions = draft.questions.slice(0, 12).map((q) => ({
    id: q.id || generateId('q'),
    prompt: clampStr(q.prompt || 'Question', 600),
    type: q.type,
    options: (q.options || []).slice(0, 6).map((o) => clampStr(o, 200)).filter(Boolean),
    correctAnswer: clampStr(q.correctAnswer || '', 240),
    feedbackCorrect: clampStr(q.feedbackCorrect || '', 400),
    feedbackIncorrect: clampStr(q.feedbackIncorrect || '', 400),
    points: clampNum(q.points || 1, 0, 200),
    caseSensitive: Boolean(q.caseSensitive),
  }));

  const calcPoints = sanitizedQuestions.reduce((sum, q) => sum + q.points, 0);
  const pointsPossible = clampNum(
    draft.pointsPossible > 0 ? draft.pointsPossible : calcPoints || 10,
    0,
    1000
  );

  const path = `classes/${classRoom.id}/assignments/${assignmentId}`;
  try {
    if (existingId) {
      await updateDoc(doc(db, 'classes', classRoom.id, 'assignments', assignmentId), {
        title: clampStr(draft.title, 140),
        instructions: clampStr(draft.instructions, 3000),
        dueDate: clampStr(draft.dueDate, 10),
        assignmentType: draft.assignmentType,
        pointsPossible,
        status: draft.status,
        allowPhotoSubmission: Boolean(draft.allowPhotoSubmission),
        revealCorrectAnswers: Boolean(draft.revealCorrectAnswers),
        hasReading: Boolean(draft.hasReading),
        readingBookTitle: clampStr(draft.readingBookTitle, 180),
        readingChapter: clampStr(draft.readingChapter, 180),
        readingPages: clampStr(draft.readingPages, 60),
        readingDurationMin: clampNum(draft.readingDurationMin, 0, 300),
        readingSummary: clampStr(draft.readingSummary, 4000),
        readingExternalUrl: clampStr(draft.readingExternalUrl, 500),
        questions: sanitizedQuestions,
        updatedAt: serverTimestamp(),
      });
      return {
        ...draft,
        id: assignmentId,
        classId: classRoom.id,
        teacherUid: classRoom.teacherUid,
        academicYear: classRoom.academicYear,
        pointsPossible,
        questions: sanitizedQuestions,
      };
    }

    const payload = {
      id: assignmentId,
      classId: classRoom.id,
      teacherUid: classRoom.teacherUid,
      academicYear: classRoom.academicYear,
      title: clampStr(draft.title, 140),
      instructions: clampStr(draft.instructions, 3000),
      dueDate: clampStr(draft.dueDate, 10),
      assignmentType: draft.assignmentType,
      pointsPossible,
      status: draft.status,
      allowPhotoSubmission: Boolean(draft.allowPhotoSubmission),
      revealCorrectAnswers: Boolean(draft.revealCorrectAnswers),
      hasReading: Boolean(draft.hasReading),
      readingBookTitle: clampStr(draft.readingBookTitle, 180),
      readingChapter: clampStr(draft.readingChapter, 180),
      readingPages: clampStr(draft.readingPages, 60),
      readingDurationMin: clampNum(draft.readingDurationMin, 0, 300),
      readingSummary: clampStr(draft.readingSummary, 4000),
      readingExternalUrl: clampStr(draft.readingExternalUrl, 500),
      questions: sanitizedQuestions,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'classes', classRoom.id, 'assignments', assignmentId), payload);
    batch.update(doc(db, 'classes', classRoom.id), {
      assignmentCount: clampNum((classRoom.assignmentCount || 0) + 1, 0, 500),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    // Update cached totalAssignments on existing enrollments
    try {
      const enrSnap = await getDocs(
        query(
          collection(db, 'enrollments'),
          where('teacherUid', '==', classRoom.teacherUid),
          where('classId', '==', classRoom.id),
          limit(100)
        )
      );
      if (enrSnap.docs.length > 0) {
        const nextTotal = clampNum((classRoom.assignmentCount || 0) + 1, 0, 500);
        const enrBatch = writeBatch(db);
        enrSnap.docs.forEach((d) => {
          enrBatch.update(d.ref, {
            totalAssignments: nextTotal,
            updatedAt: serverTimestamp(),
          });
        });
        await enrBatch.commit();
      }
    } catch {
      // non-fatal cache update
    }

    return { ...payload, createdAt: undefined, updatedAt: undefined };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteAssignment(classId: string, assignmentId: string): Promise<void> {
  const path = `classes/${classId}/assignments/${assignmentId}`;
  try {
    await deleteDoc(doc(db, 'classes', classId, 'assignments', assignmentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Submissions & Photos
// ---------------------------------------------------------------------------
export async function fetchSubmissionsForClass(
  classId: string,
  roleFilter?: { studentEmail?: string }
): Promise<Submission[]> {
  const path = `classes/${classId}/submissions`;
  try {
    const q = roleFilter?.studentEmail
      ? query(
          collection(db, 'classes', classId, 'submissions'),
          where('studentEmail', '==', normalizeEmail(roleFilter.studentEmail)),
          limit(100)
        )
      : query(collection(db, 'classes', classId, 'submissions'), limit(300));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Submission);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function uploadSubmissionPhoto(
  classId: string,
  assignmentId: string,
  submissionId: string,
  studentEmail: string,
  studentUid: string,
  photo: { fileName: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; sizeBytes: number; dataUrl: string },
  caption: string
): Promise<SubmissionPhoto> {
  const photoId = generateId('pho');
  const path = `classes/${classId}/submissionPhotos/${photoId}`;
  const payload = {
    id: photoId,
    classId,
    assignmentId,
    submissionId,
    studentEmail: normalizeEmail(studentEmail),
    studentUid,
    fileName: clampStr(photo.fileName, 160),
    mimeType: photo.mimeType,
    sizeBytes: clampNum(photo.sizeBytes, 1, 200000),
    dataUrl: photo.dataUrl,
    caption: clampStr(caption, 300),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'classes', classId, 'submissionPhotos', photoId), payload);
    return { ...payload, createdAt: undefined };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchSubmissionPhoto(
  classId: string,
  photoId: string
): Promise<SubmissionPhoto | null> {
  const path = `classes/${classId}/submissionPhotos/${photoId}`;
  try {
    const snap = await getDoc(doc(db, 'classes', classId, 'submissionPhotos', photoId));
    return snap.exists() ? (snap.data() as SubmissionPhoto) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveStudentSubmission(
  enrollment: Enrollment,
  assignment: Assignment,
  studentUid: string,
  payload: {
    status: 'in_progress' | 'submitted';
    readingCompleted: boolean;
    answers: Submission['answers'];
    notes: string;
    photoIds: string[];
    scoreEarned: number;
    pointsPossible: number;
    percentScore: number;
    timeSpentSeconds: number;
  },
  existingSubmission: Submission | null,
  allAssignmentsCount: number,
  otherSubmissions: Submission[]
): Promise<Submission> {
  const mKey = emailKey(enrollment.studentEmail);
  const submissionId = `${assignment.id}__${mKey}`;
  const path = `classes/${enrollment.classId}/submissions/${submissionId}`;

  const cleanAnswers = payload.answers.slice(0, 12).map((a) => ({
    questionId: a.questionId,
    answerText: clampStr(a.answerText || '', 1200),
    selectedOption: clampStr(a.selectedOption || '', 240),
    isCorrect: a.isCorrect,
    autoFeedback: clampStr(a.autoFeedback || '', 500),
    pointsEarned: clampNum(a.pointsEarned || 0, 0, 200),
    hasPhoto: Boolean(a.hasPhoto),
    photoId: a.photoId || '',
  }));

  const cleanPhotoIds = payload.photoIds.slice(0, 5);
  const cleanTimeSpent = Math.round(clampNum(payload.timeSpentSeconds || 0, 0, 86400));

  try {
    if (existingSubmission) {
      await updateDoc(doc(db, 'classes', enrollment.classId, 'submissions', submissionId), {
        status: payload.status,
        studentUid,
        studentName: clampStr(enrollment.studentName, 120),
        readingCompleted: Boolean(payload.readingCompleted),
        answers: cleanAnswers,
        notes: clampStr(payload.notes, 1500),
        photoIds: cleanPhotoIds,
        scoreEarned: clampNum(payload.scoreEarned, 0, 1000),
        percentScore: clampNum(payload.percentScore, 0, 100),
        timeSpentSeconds: cleanTimeSpent,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'classes', enrollment.classId, 'submissions', submissionId), {
        id: submissionId,
        classId: enrollment.classId,
        assignmentId: assignment.id,
        teacherUid: enrollment.teacherUid,
        academicYear: enrollment.academicYear,
        studentEmail: normalizeEmail(enrollment.studentEmail),
        studentName: clampStr(enrollment.studentName, 120),
        studentUid,
        status: payload.status,
        readingCompleted: Boolean(payload.readingCompleted),
        answers: cleanAnswers,
        notes: clampStr(payload.notes, 1500),
        photoIds: cleanPhotoIds,
        scoreEarned: clampNum(payload.scoreEarned, 0, 1000),
        pointsPossible: clampNum(payload.pointsPossible, 0, 1000),
        percentScore: clampNum(payload.percentScore, 0, 100),
        teacherFeedback: '',
        timeSpentSeconds: cleanTimeSpent,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Recompute and persist cached completion metrics on enrollment for multi-year bars
    const merged = [
      ...otherSubmissions.filter((s) => s.id !== submissionId),
      {
        id: submissionId,
        status: payload.status,
        readingCompleted: payload.readingCompleted,
        percentScore: payload.percentScore,
        timeSpentSeconds: cleanTimeSpent,
      },
    ];
    const completed = merged.filter((s) => s.status === 'submitted' || s.status === 'graded');
    const readingsDone = merged.filter((s) => s.readingCompleted).length;
    const totalTime = merged.reduce((sum, s) => sum + (s.timeSpentSeconds || 0), 0);
    const avg =
      completed.length > 0
        ? Math.round(completed.reduce((sum, s) => sum + (s.percentScore || 0), 0) / completed.length)
        : 0;

    await updateDoc(doc(db, 'enrollments', enrollment.id), {
      completedCount: clampNum(completed.length, 0, Math.max(allAssignmentsCount, 500)),
      readingCompletedCount: clampNum(readingsDone, 0, 500),
      averageScore: clampNum(avg, 0, 100),
      totalTimeSpentSeconds: Math.round(clampNum(totalTime, 0, 360000)),
      updatedAt: serverTimestamp(),
    });

    return {
      id: submissionId,
      classId: enrollment.classId,
      assignmentId: assignment.id,
      teacherUid: enrollment.teacherUid,
      academicYear: enrollment.academicYear,
      studentEmail: normalizeEmail(enrollment.studentEmail),
      studentName: enrollment.studentName,
      studentUid,
      status: payload.status,
      readingCompleted: payload.readingCompleted,
      answers: cleanAnswers,
      notes: clampStr(payload.notes, 1500),
      photoIds: cleanPhotoIds,
      scoreEarned: clampNum(payload.scoreEarned, 0, 1000),
      pointsPossible: clampNum(payload.pointsPossible, 0, 1000),
      percentScore: clampNum(payload.percentScore, 0, 100),
      teacherFeedback: existingSubmission?.teacherFeedback || '',
      timeSpentSeconds: cleanTimeSpent,
    };
  } catch (err) {
    handleFirestoreError(err, existingSubmission ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function gradeSubmission(
  submission: Submission,
  enrollment: Enrollment | undefined,
  scoreEarned: number,
  teacherFeedback: string,
  allStudentSubmissions: Submission[]
): Promise<Submission> {
  const path = `classes/${submission.classId}/submissions/${submission.id}`;
  const cleanScore = clampNum(scoreEarned, 0, submission.pointsPossible || 1000);
  const percentScore =
    submission.pointsPossible > 0
      ? clampNum((cleanScore / submission.pointsPossible) * 100, 0, 100)
      : 100;

  try {
    await updateDoc(doc(db, 'classes', submission.classId, 'submissions', submission.id), {
      status: 'graded',
      scoreEarned: cleanScore,
      percentScore,
      teacherFeedback: clampStr(teacherFeedback, 1500),
      updatedAt: serverTimestamp(),
    });

    if (enrollment) {
      const merged = allStudentSubmissions.map((s) =>
        s.id === submission.id ? { ...s, status: 'graded' as const, percentScore } : s
      );
      const completed = merged.filter((s) => s.status === 'submitted' || s.status === 'graded');
      const avg =
        completed.length > 0
          ? Math.round(completed.reduce((sum, s) => sum + (s.percentScore || 0), 0) / completed.length)
          : 0;
      await updateDoc(doc(db, 'enrollments', enrollment.id), {
        completedCount: clampNum(completed.length, 0, 500),
        averageScore: clampNum(avg, 0, 100),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      ...submission,
      status: 'graded',
      scoreEarned: cleanScore,
      percentScore,
      teacherFeedback: clampStr(teacherFeedback, 1500),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
