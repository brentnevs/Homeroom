/**
 * Homeroom Firestore Security Rules Verification Suite (Phase 0 TDD)
 * Covers the Dirty Dozen adversarial payloads defined in security_spec.md.
 * Run against Firebase Local Emulator Suite when @firebase/rules-unit-testing is installed.
 */

export const DIRTY_DOZEN_CASES = [
  '1. Shadow field injection (isAdmin: true) on class create -> PERMISSION_DENIED',
  '2. Teacher UID spoofing on class create -> PERMISSION_DENIED',
  '3. Unverified email token accessing classes -> PERMISSION_DENIED',
  '4. Scraping join codes via list /classCodes -> PERMISSION_DENIED',
  '5. ID poisoning with 1500-char classId -> PERMISSION_DENIED',
  '6. Student joining via code with spoofed studentEmail -> PERMISSION_DENIED',
  '7. Cross-student submission read -> PERMISSION_DENIED',
  '8. Parent reading unlinked student submission -> PERMISSION_DENIED',
  '9. Student updating teacherFeedback or status to graded -> PERMISSION_DENIED',
  '10. Client-spoofed createdAt timestamp -> PERMISSION_DENIED',
  '11. Oversized submissionPhoto (>280KB dataUrl) -> PERMISSION_DENIED',
  '12. Student escalating member role to co_teacher -> PERMISSION_DENIED',
];
