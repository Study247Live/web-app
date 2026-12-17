import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const adapter = vi.hoisted(() => ({
  authenticated: false,
  token: undefined as string | undefined,
  tokenParsed: undefined as Record<string, unknown> | undefined,
  onAuthSuccess: undefined as (() => void) | undefined,
  onAuthRefreshSuccess: undefined as (() => void) | undefined,
  onAuthLogout: undefined as (() => void) | undefined,
  onTokenExpired: undefined as (() => void) | undefined,
  onAuthError: undefined as (() => void) | undefined,
  login: vi.fn(() => Promise.resolve()),
  register: vi.fn(() => Promise.resolve()),
  logout: vi.fn(() => Promise.resolve()),
  accountManagement: vi.fn(() => Promise.resolve()),
}));
const initialize = vi.hoisted(() => vi.fn(() => Promise.resolve(false)));
const reinitialize = vi.hoisted(() => vi.fn(() => Promise.resolve(false)));
const refresh = vi.hoisted(() => vi.fn(() => Promise.resolve(false)));
vi.mock("@/lib/auth/keycloak", () => ({
  getKeycloak: () => adapter,
  initializeKeycloak: initialize,
  reinitializeKeycloak: reinitialize,
  refreshKeycloakToken: refresh,
}));

import { useAuth } from "@/hooks/use-auth";
import { AuthProvider } from "@/providers/auth-provider";

function Probe() {
  const auth = useAuth();
  return (
    <div>
      <output>{auth.status}</output>
      <output>{auth.user?.fullName ?? "guest"}</output>
      <button onClick={() => void auth.login("/profile/")}>login</button>
      <button onClick={() => void auth.register()}>register</button>
      <button onClick={() => void auth.logout()}>logout</button>
    </div>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    adapter.authenticated = false;
    adapter.token = undefined;
    adapter.tokenParsed = undefined;
    initialize.mockReset().mockResolvedValue(false);
    reinitialize.mockReset().mockResolvedValue(false);
    refresh.mockReset().mockResolvedValue(false);
    vi.clearAllMocks();
  });

  it("settles into the guest state", async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("unauthenticated")).toBeInTheDocument();
    expect(screen.getByText("guest")).toBeInTheDocument();
  });

  it("exposes a recoverable error when initialization fails", async () => {
    initialize.mockRejectedValue(new Error("identity provider unavailable"));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("error")).toBeInTheDocument();
  });

  it("maps authenticated identity claims", async () => {
    adapter.authenticated = true;
    adapter.token = "secret";
    adapter.tokenParsed = {
      sub: "abc",
      iss: "issuer",
      preferred_username: "ada",
      name: "Ada Lovelace",
    };
    initialize.mockResolvedValue(true);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("authenticated")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
  });

  it("does not report an authenticated session without valid identity claims", async () => {
    adapter.authenticated = true;
    adapter.tokenParsed = { preferred_username: "incomplete-user" };
    initialize.mockResolvedValue(true);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(await screen.findByText("unauthenticated")).toBeInTheDocument();
    expect(screen.getByText("guest")).toBeInTheDocument();
  });

  it("revalidates a stale guest page restored from browser history", async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText("unauthenticated");

    adapter.authenticated = true;
    adapter.token = "secret";
    adapter.tokenParsed = {
      sub: "abc",
      iss: "issuer",
      preferred_username: "ada",
      name: "Ada Lovelace",
    };
    reinitialize.mockResolvedValue(true);
    const pageShow = new Event("pageshow");
    Object.defineProperty(pageShow, "persisted", { value: true });

    act(() => window.dispatchEvent(pageShow));

    expect(reinitialize).toHaveBeenCalledOnce();
    expect(await screen.findByText("authenticated")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
  });

  it("delegates login, registration, and logout to Keycloak", async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText("unauthenticated");
    await user.click(screen.getByRole("button", { name: "login" }));
    await user.click(screen.getByRole("button", { name: "register" }));
    await user.click(screen.getByRole("button", { name: "logout" }));
    expect(adapter.login).toHaveBeenCalledWith(
      expect.objectContaining({
        redirectUri: expect.stringContaining("returnTo=%2Fprofile%2F"),
      }),
    );
    expect(adapter.register).toHaveBeenCalledOnce();
    expect(adapter.logout).toHaveBeenCalledWith({
      redirectUri: "http://localhost:3000/",
    });
  });

  it("moves to session-expired when refresh is no longer possible", async () => {
    adapter.authenticated = true;
    adapter.tokenParsed = {
      sub: "abc",
      iss: "issuer",
      preferred_username: "ada",
    };
    initialize.mockResolvedValue(true);
    refresh.mockRejectedValue(new Error("offline"));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText("authenticated");
    act(() => adapter.onTokenExpired?.());
    await waitFor(() =>
      expect(screen.getByText("session-expired")).toBeInTheDocument(),
    );
  });
});
