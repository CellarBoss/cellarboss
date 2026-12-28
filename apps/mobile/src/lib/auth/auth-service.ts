import { setSavedEmail } from "./secure-store";
import { getAuthClient, getAuthHeaders } from "./auth-client";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: string;
};

type ClientUser = {
  id: string;
  email: string;
  name: string;
  role?: string | null;
};

function toAuthUser(user: ClientUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role ?? "user",
  };
}

type SignInResult = { ok: true; user: AuthUser } | { ok: false; error: string };

export type SessionResult =
  | { ok: true; user: AuthUser }
  | { ok: false; reason: "signed-out" | "unreachable" };

const SESSION_CHECK_TIMEOUT_MS = 10_000;

export type ServerCheckResult = "ok" | "unreachable" | "not-cellarboss";

let sessionCheck: {
  controller: AbortController;
  done: Promise<SessionResult>;
} | null = null;

/**
 * Abandon a session check that is still running and wait for it to stop. Call
 * this before clearing the stored session, or a late response could store its
 * renewed cookie again.
 */
export async function cancelSessionCheck(): Promise<void> {
  sessionCheck?.controller.abort();
  await sessionCheck?.done;
}

/**
 * Sign in with email and password.
 * The Expo client stores the session cookie in secure store on success.
 */
export async function signIn(
  email: string,
  password: string,
): Promise<SignInResult> {
  const client = await getAuthClient();

  if (!client) {
    return { ok: false, error: "Server URL not configured" };
  }

  try {
    const { data, error } = await client.signIn.email({ email, password });

    if (error || !data) {
      return { ok: false, error: error?.message ?? "Invalid credentials" };
    }

    // Save email for convenience on next login
    await setSavedEmail(email);

    return { ok: true, user: toAuthUser(data.user) };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Unable to connect to server",
    };
  }
}

/**
 * Validate the stored session with the server, which also renews it.
 * "signed-out" means there is no session, or the server says it has ended.
 * "unreachable" means the server gave no usable answer, so the stored session
 * may still be valid.
 */
export function getSession(): Promise<SessionResult> {
  const previous = cancelSessionCheck();
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    SESSION_CHECK_TIMEOUT_MS,
  );
  const done = previous
    .then(() => checkSession(controller.signal))
    .finally(() => clearTimeout(timeout));

  sessionCheck = { controller, done };
  return done;
}

async function checkSession(signal: AbortSignal): Promise<SessionResult> {
  try {
    const client = await getAuthClient();

    if (!client || !(await getAuthHeaders()).Cookie) {
      return { ok: false, reason: "signed-out" };
    }

    if (signal.aborted) {
      return { ok: false, reason: "unreachable" };
    }

    const { data, error } = await client.getSession({
      fetchOptions: { signal },
    });

    if (data?.user) {
      return { ok: true, user: toAuthUser(data.user) };
    }

    const signedOut = error ? error.status === 401 : data === null;
    return { ok: false, reason: signedOut ? "signed-out" : "unreachable" };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}

/**
 * Sign out. The Expo client clears the stored session cookie before it sends
 * the request, so the app forgets the session even if the server call fails.
 */
export async function signOut(): Promise<void> {
  await cancelSessionCheck();
  const client = await getAuthClient();

  try {
    await client?.signOut();
  } catch {
    // Best-effort — the session expires on the server regardless
  }
}

/**
 * Check that a URL points at a CellarBoss backend.
 *
 * Uses the public version endpoint, which only the backend serves as JSON.
 * The web frontend proxies /api/auth/*, so an auth endpoint can't tell the
 * two apart; for /api/version it redirects to its HTML login page instead.
 */
export async function testServerConnection(
  url: string,
): Promise<ServerCheckResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  let res: Response;
  try {
    res = await fetch(`${url}/api/version`, { signal: controller.signal });
  } catch (e) {
    console.debug("Failed to connect to server", e);
    return "unreachable";
  } finally {
    clearTimeout(timeout);
  }

  try {
    const data = await res.json();
    return res.ok && typeof data?.version === "string"
      ? "ok"
      : "not-cellarboss";
  } catch {
    return "not-cellarboss";
  }
}
