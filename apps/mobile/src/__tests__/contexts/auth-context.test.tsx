import { renderHook, act, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { AuthProvider, useAuth } from "@/contexts/auth-context";

// Mock auth service
const mockSignIn = jest.fn();
const mockGetSession = jest.fn();
const mockSignOut = jest.fn();
const mockCancelSessionCheck = jest.fn();

jest.mock("@/lib/auth/auth-service", () => ({
  signIn: (...args: unknown[]) => mockSignIn(...args),
  getSession: () => mockGetSession(),
  signOut: () => mockSignOut(),
  cancelSessionCheck: () => mockCancelSessionCheck(),
}));

// Mock secure store
const mockGetServerUrl = jest.fn();
const mockClearServerUrl = jest.fn();

jest.mock("@/lib/auth/secure-store", () => ({
  getServerUrl: () => mockGetServerUrl(),
  clearServerUrl: () => mockClearServerUrl(),
}));

// Mock auth client storage
const mockClearAuthStorage = jest.fn();

jest.mock("@/lib/auth/auth-client", () => ({
  clearAuthStorage: () => mockClearAuthStorage(),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

describe("AuthContext", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockClearServerUrl.mockResolvedValue(undefined);
    mockClearAuthStorage.mockResolvedValue(undefined);
    mockSignOut.mockResolvedValue(undefined);
  });

  it("starts in loading state", () => {
    mockGetServerUrl.mockReturnValue(new Promise(() => {})); // never resolves
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.status).toBe("loading");
  });

  it("transitions to needs-setup when no server URL", async () => {
    mockGetServerUrl.mockResolvedValue(null);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("needs-setup");
    });
  });

  it("transitions to unauthenticated when session invalid", async () => {
    mockGetServerUrl.mockResolvedValue("https://cellar.example.com");
    mockGetSession.mockResolvedValue({ ok: false, reason: "signed-out" });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("unauthenticated");
    });
  });

  it("transitions to authenticated when session valid", async () => {
    const user = {
      id: "1",
      email: "admin@test.com",
      name: "Admin",
      role: "admin",
    };
    mockGetServerUrl.mockResolvedValue("https://cellar.example.com");
    mockGetSession.mockResolvedValue({ ok: true, user });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("authenticated");
    });
    expect((result.current as { user: typeof user }).user).toEqual(user);
  });

  it("signIn success transitions to authenticated", async () => {
    mockGetServerUrl.mockResolvedValue(null);
    const user = { id: "1", email: "a@b.com", name: "Test", role: "admin" };
    mockSignIn.mockResolvedValue({ ok: true, user });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("needs-setup");
    });

    let signInResult: { ok: boolean };
    await act(async () => {
      signInResult = await result.current.signIn("a@b.com", "pass");
    });

    expect(signInResult!.ok).toBe(true);
    expect(result.current.status).toBe("authenticated");
  });

  it("signIn failure returns error and stays in current state", async () => {
    mockGetServerUrl.mockResolvedValue("https://cellar.example.com");
    mockGetSession.mockResolvedValue({ ok: false, reason: "signed-out" });
    mockSignIn.mockResolvedValue({ ok: false, error: "Invalid credentials" });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("unauthenticated");
    });

    let signInResult: { ok: boolean; error?: string };
    await act(async () => {
      signInResult = await result.current.signIn("a@b.com", "wrong");
    });

    expect(signInResult!.ok).toBe(false);
    expect((signInResult! as { error: string }).error).toBe(
      "Invalid credentials",
    );
    expect(result.current.status).toBe("unauthenticated");
  });

  it("signOut transitions to unauthenticated", async () => {
    const user = { id: "1", email: "a@b.com", name: "Test", role: "admin" };
    mockGetServerUrl.mockResolvedValue("https://cellar.example.com");
    mockGetSession.mockResolvedValue({ ok: true, user });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("authenticated");
    });

    await act(async () => {
      await result.current.signOut();
    });

    expect(result.current.status).toBe("unauthenticated");
    expect(mockSignOut).toHaveBeenCalled();
  });

  it("ignores a second signOut while one is running", async () => {
    const user = { id: "1", email: "a@b.com", name: "Test", role: "admin" };
    mockGetServerUrl.mockResolvedValue("https://cellar.example.com");
    mockGetSession.mockResolvedValue({ ok: true, user });

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => {
      expect(result.current.status).toBe("authenticated");
    });

    await act(async () => {
      await Promise.all([result.current.signOut(), result.current.signOut()]);
    });

    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("unauthenticated");
  });

  it("markServerConfigured transitions to unauthenticated", async () => {
    mockGetServerUrl.mockResolvedValue(null);

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("needs-setup");
    });

    act(() => {
      result.current.markServerConfigured();
    });

    expect(result.current.status).toBe("unauthenticated");
  });

  it("resetServer clears URL and transitions to needs-setup", async () => {
    const user = { id: "1", email: "a@b.com", name: "Test", role: "admin" };
    mockGetServerUrl.mockResolvedValue("https://cellar.example.com");
    mockGetSession.mockResolvedValue({ ok: true, user });

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("authenticated");
    });

    await act(async () => {
      await result.current.resetServer();
    });

    expect(mockCancelSessionCheck).toHaveBeenCalled();
    expect(mockClearServerUrl).toHaveBeenCalled();
    expect(mockClearAuthStorage).toHaveBeenCalled();
    expect(result.current.status).toBe("needs-setup");
  });

  it("reports an unreachable server, and retry checks again", async () => {
    const user = { id: "1", email: "a@b.com", name: "Test", role: "admin" };
    mockGetServerUrl.mockResolvedValue("https://cellar.example.com");
    mockGetSession.mockResolvedValueOnce({ ok: false, reason: "unreachable" });

    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => {
      expect(result.current.status).toBe("unreachable");
    });

    mockGetSession.mockResolvedValue({ ok: true, user });
    act(() => result.current.retry());
    expect(result.current.status).toBe("loading");

    await waitFor(() => {
      expect(result.current.status).toBe("authenticated");
    });
  });

  it("offers a retry when secure storage can't be read", async () => {
    mockGetServerUrl.mockRejectedValue(new Error("Keystore unavailable"));

    const { result } = renderHook(() => useAuth(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("unreachable");
    });
  });

  describe("returning to the foreground", () => {
    async function foregroundWith(session: unknown, whileSigningOut = false) {
      const listeners = new Set<(state: AppStateStatus) => void>();
      const spy = jest
        .spyOn(AppState, "addEventListener")
        .mockImplementation((_, listener) => {
          const typed = listener as (state: AppStateStatus) => void;
          listeners.add(typed);
          return { remove: () => listeners.delete(typed) } as never;
        });
      const user = { id: "1", email: "a@b.com", name: "Test", role: "admin" };
      mockGetServerUrl.mockResolvedValue("https://cellar.example.com");
      mockGetSession.mockResolvedValueOnce({ ok: true, user });

      const { result } = renderHook(() => useAuth(), { wrapper });
      await waitFor(() => {
        expect(result.current.status).toBe("authenticated");
      });

      mockGetSession.mockResolvedValue(session);
      if (whileSigningOut) {
        mockSignOut.mockReturnValue(new Promise(() => {}));
        act(() => void result.current.signOut());
      }
      await act(async () => {
        listeners.forEach((listener) => listener("active"));
      });
      expect(mockGetSession).toHaveBeenCalledTimes(whileSigningOut ? 1 : 2);
      spy.mockRestore();
      return result.current.status;
    }

    it("signs out when the session has ended", async () => {
      expect(await foregroundWith({ ok: false, reason: "signed-out" })).toBe(
        "unauthenticated",
      );
    });

    it("waits for a sign-out that is still running", async () => {
      expect(
        await foregroundWith({ ok: false, reason: "signed-out" }, true),
      ).toBe("authenticated");
    });

    it("stays signed in when the server can't be reached", async () => {
      expect(await foregroundWith({ ok: false, reason: "unreachable" })).toBe(
        "authenticated",
      );
    });
  });
});
