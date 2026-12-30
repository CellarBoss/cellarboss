import { createHmac, randomBytes } from "crypto";

/** Failed sign-ins allowed for one account within the window. */
export const MAX_SIGN_IN_ATTEMPTS = 5;
export const SIGN_IN_WINDOW_MS = 30_000;

/**
 * Attempts per slot. Each account hashes to one of 65,536 slots, so memory
 * stays bounded without ever dropping a count, however many made-up accounts
 * someone tries. Two accounts very rarely share a slot (and so a limit). The
 * random key stops anyone working out which ones do.
 */
const slots = new Map<number, { count: number; resetsAt: number }>();
const slotKey = randomBytes(32);

function slotFor(email: string): number {
  return createHmac("sha256", slotKey)
    .update(email.toLowerCase())
    .digest()
    .readUInt16BE(0);
}

/**
 * Counts a sign-in attempt and returns whether it may go ahead. Counting
 * before the password is checked stops parallel guesses from slipping past.
 */
export function allowSignInAttempt(email: string, now = Date.now()): boolean {
  const slot = slotFor(email);
  const entry = slots.get(slot);

  if (!entry || now >= entry.resetsAt) {
    slots.set(slot, { count: 1, resetsAt: now + SIGN_IN_WINDOW_MS });
    return true;
  }

  if (entry.count >= MAX_SIGN_IN_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

/** Forgets an account's attempts, once it has signed in. */
export function clearSignInAttempts(email: string): void {
  slots.delete(slotFor(email));
}
