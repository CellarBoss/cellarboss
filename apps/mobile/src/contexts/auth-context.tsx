import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import type { AuthUser } from "@/lib/auth/auth-service";
import * as authService from "@/lib/auth/auth-service";
import { clearAuthStorage } from "@/lib/auth/auth-client";
import { getServerUrl, clearServerUrl } from "@/lib/auth/secure-store";

type AuthState =
  | { status: "loading" }
  | { status: "needs-setup" }
  | { status: "unauthenticated" }
  | { status: "unreachable" }
  | { status: "authenticated"; user: AuthUser };

type AuthContextValue = AuthState & {
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  signOut: () => Promise<void>;
  retry: () => void;
  markServerConfigured: () => void;
  resetServer: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const signingOut = useRef(false);

  // On mount and on retry: check if server is configured, then validate session
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const serverUrl = await getServerUrl();

      if (!serverUrl) {
        if (!cancelled) setState({ status: "needs-setup" });
        return;
      }

      const result = await authService.getSession();

      if (cancelled) return;

      if (result.ok) {
        setState({ status: "authenticated", user: result.user });
      } else {
        setState({
          status:
            result.reason === "unreachable" ? "unreachable" : "unauthenticated",
        });
      }
    }

    bootstrap().catch(() => {
      // Secure storage failed. Offer a retry instead of loading forever.
      if (!cancelled) setState({ status: "unreachable" });
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Android can keep the app in memory for weeks, so also check the session
  // when it returns to the foreground. Only this check renews the session.
  const isAuthenticated = state.status === "authenticated";
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    const subscription = AppState.addEventListener("change", async (next) => {
      if (next !== "active" || signingOut.current) return;

      const result = await authService.getSession();
      if (
        !cancelled &&
        !signingOut.current &&
        !result.ok &&
        result.reason === "signed-out"
      ) {
        setState({ status: "unauthenticated" });
      }
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [isAuthenticated]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await authService.signIn(email, password);

    if (result.ok) {
      setState({ status: "authenticated", user: result.user });
      return { ok: true as const };
    }

    return { ok: false as const, error: result.error };
  }, []);

  const signOut = useCallback(async () => {
    if (signingOut.current) return;

    // Signing out clears the session before the request finishes. Without this,
    // a foreground check would open the login screen too early.
    signingOut.current = true;
    try {
      await authService.signOut();
    } finally {
      signingOut.current = false;
    }
    setState({ status: "unauthenticated" });
  }, []);

  const markServerConfigured = useCallback(() => {
    setState({ status: "unauthenticated" });
  }, []);

  const resetServer = useCallback(async () => {
    await authService.cancelSessionCheck();
    await Promise.all([clearServerUrl(), clearAuthStorage()]);
    setState({ status: "needs-setup" });
  }, []);

  const value: AuthContextValue = {
    ...state,
    signIn,
    signOut,
    retry,
    markServerConfigured,
    resetServer,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within <AuthProvider>");
  }
  return ctx;
}
