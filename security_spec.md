# Homeroom Security Specification (Phase 0)

## 1. Data Invariants
1. **Owner-Isolated Profiles**: A user profile in `/users/{uid}` is readable and writable exclusively by `request.auth.uid == uid` with a verified email.
2. **Classroom Ownership**: A class in `/classes/{classId}` belongs to an immutable `teacherUid` matching the authenticated creator. Only the owner teacher (or verified co-teachers listed in `sharedTeacherEmails`) can list/read the class document.
3. **Master Gate Membership**: Every subcollection under `/classes/{classId}` (`assignments`, `submissions`, `submissionPhotos`, `members`) verifies access via the parent class's `teacherUid` OR a verified `/classes/{classId}/members/{memberId}` document whose `email` matches `request.auth.token.email.lower()`. Deleting that member doc immediately revokes all access.
4. **No Join Code Scraping**: `/classCodes/{code}` supports `get` only (with exact 6-char uppercase code) and explicitly forbids `list` queries.
5. **Student & Parent Isolation**: Students can only read and write their own `submissions` and `submissionPhotos` (`studentEmail == verifiedEmail()`). Parents can only read `submissions` and `submissionPhotos` for students listed in their member document's `linkedStudentEmails`.
6. **Temporal & Schema Integrity**: Every create validates exact required and allowed keys (`hasAll` + `hasOnly`), string length bounds, numeric bounds, immutable foreign keys, and server timestamp (`request.time`).
7. **Photo Size Cap**: Compressed homework photo data URLs in `submissionPhotos` are strictly bounded to `sizeBytes <= 200000` and `dataUrl.size() <= 280000`.
8. **Zero Self-Assigned Privilege**: Users cannot grant themselves access to another teacher's class, add themselves as `co_teacher`, or spoof `studentEmail` when joining via code.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Class Create**: `{ ...validClass, isAdmin: true }` -> Rejected by `hasOnly(...)`.
2. **Teacher UID Spoofing**: `{ ...validClass, teacherUid: "other_teacher_uid" }` -> Rejected by `incoming().teacherUid == request.auth.uid`.
3. **Unverified Email Token**: Request with `email_verified: false` attempting any read/write -> Rejected by `isVerifiedSignedIn()`.
4. **Join Code Scraping**: `list /classCodes` -> Rejected by `allow list: if false`.
5. **ID Poisoning Attack**: `create /classes/<1500-char-id>` -> Rejected by `isValidId(classId)`.
6. **Fake Student Email Join**: Student `eve@school.edu` creates `/enrollments/{id}` with `studentEmail: "maya@school.edu"` -> Rejected by `incoming().studentEmail == verifiedEmail()`.
7. **Cross-Student Submission Peek**: Student `eve@school.edu` attempts `get` on `maya@school.edu`'s submission -> Rejected by submission read rule.
8. **Parent Cross-Child Peek**: Parent of `alex@school.edu` attempts `get` on `maya@school.edu`'s submission -> Rejected because `"maya@school.edu" in member.linkedStudentEmails` is false.
9. **Student Self-Grade Mutation**: Student updates `submissions/{id}` setting `teacherFeedback: "A+ verified"` or `status: "graded"` -> Rejected by `affectedKeys().hasOnly(...)` and status lock.
10. **Client-Spoofed Timestamp**: `create /classes/{id}` with `createdAt: "2020-01-01T00:00:00Z"` -> Rejected by `incoming().createdAt == request.time`.
11. **Oversized Photo Payload**: `create /classes/{id}/submissionPhotos/{photoId}` with `dataUrl` of 500KB -> Rejected by `dataUrl.size() <= 280000`.
12. **Member Role Escalation**: Student updates their own `/classes/{id}/members/{id}` doc to `role: "co_teacher"` -> Rejected because only `isClassTeacher(classId)` can create/modify `co_teacher` member docs.
