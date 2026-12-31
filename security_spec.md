# Security Specification — CourseDesk Enrollment Portal

## 1. Data Invariants
1. **Unique Enrollment**: A student (`request.auth.uid`) can hold at most one enrollment record per `courseCode`, enforced by deterministic document ID `{userId}_{courseCode}`.
2. **Atomic Count Integrity**: Creating an enrollment document MUST synchronously create (with `enrolledCount == 1`) or increment (`+1`) `/courseStats/{courseCode}` in the same transaction. Deleting an enrollment document MUST synchronously decrement `/courseStats/{courseCode}` by `-1` (never below `0`).
3. **Zero PII Exposure**: `/courseStats/{courseCode}` contains strictly aggregate public data (`courseCode`, `enrolledCount`, `updatedAt`). `/enrollments/{enrollmentId}` and `/studentProfiles/{userId}` are readable exclusively by the owning verified student (`resource.data.userId == request.auth.uid`).
4. **Immutable Ownership & Timestamps**: `userId` and `courseCode` never change after creation. `enrolledAt` and `updatedAt` must equal `request.time`.
5. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
6. **Strict Schema Enforcement**: No shadow/ghost keys allowed on create or update; every string enforces `.size()` bounds and IDs match regex guards.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with `PERMISSION_DENIED`)
1. **Duplicate / Spoofed Enrollment ID**: Authenticated user `alice` creates `/enrollments/bob_19CS405` with `userId: "alice"`.
2. **Identity Spoofing**: Authenticated user `alice` creates `/enrollments/alice_19CS405` with `userId: "bob"`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to enroll in `19CS405`.
4. **Inflated Count Attack**: User updates `/courseStats/19CS405` to `enrolledCount: 999` without enrolling.
5. **Orphaned Enrollment**: User creates `/enrollments/alice_19CS405` alone without updating `/courseStats/19CS405`.
6. **Silent Decrement**: User updates `/courseStats/19CS405` down by `1` without deleting an enrollment doc.
7. **Shadow Field Injection**: User creates `/enrollments/alice_19CS405` with an extra field `{ isAdmin: true }`.
8. **Negative Credits / Poisoning**: User creates `/enrollments/alice_19CS405` with `credits: 999` or `courseName` exceeding 160 chars.
9. **Forged Timestamp**: User creates `/enrollments/alice_19CS405` with `enrolledAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Cross-User Read Scraping**: User `alice` runs `getDocs(collection(db, "enrollments"))` or `getDoc("/enrollments/bob_19CS405")`.
11. **Profile Shadow Update**: User `alice` updates `/studentProfiles/alice` with `{ role: "admin" }`.
12. **Stats Deletion**: Any user attempts to delete `/courseStats/19CS405`.
