import type { User } from 'firebase/auth';

export const ADMIN_EMAIL = 'vijayan02072009@gmail.com';

/**
 * UI-level check matching the verified email enforced in firestore.rules.
 * Actual data access is strictly gated by Firestore security rules.
 */
export function isAdminUser(user: User | null | undefined): boolean {
  if (!user || !user.email || !user.emailVerified) return false;
  return user.email.toLowerCase() === ADMIN_EMAIL;
}
