/** Failed sign-ins allowed for one account within the window. */
export const MAX_SIGN_IN_ATTEMPTS = 5;
export const SIGN_IN_WINDOW_MS = 30_000;

// Bounds memory if someone keeps trying made-up accounts
const MAX_TRACKED_ACCOUNTS = 10_000;

const attempts = new Map<string, { count: number; resetsAt: number }>();

const accountKey = (email: string) => email.toLowerCase();

/**
 * Counts a sign-in attempt and returns whether it may go ahead. Counting
 * before the password is checked stops parallel guesses from slipping past.
 */
export function allowSignInAttempt(email: string, now = Date.now()): boolean {
  const key = accountKey(email);
  const entry = attempts.get(key);

  if (entry && now < entry.resetsAt) {
    if (entry.count >= MAX_SIGN_IN_ATTEMPTS) return false;
    entry.count += 1;
    return true;
  }

  // Every window is the same length and re-inserted when it restarts, so the
  // map is ordered by expiry
  attempts.delete(key);
  for (const [oldKey, { resetsAt }] of attempts) {
    if (now < resetsAt && attempts.size < MAX_TRACKED_ACCOUNTS) break;
    attempts.delete(oldKey);
  }
  attempts.set(key, { count: 1, resetsAt: now + SIGN_IN_WINDOW_MS });
  return true;
}

/** Forgets an account's attempts, once it has signed in. */
export function clearSignInAttempts(email: string): void {
  attempts.delete(accountKey(email));
}
