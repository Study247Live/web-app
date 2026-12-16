import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  isInitialized: false,
  isAuthenticated: false,
  isLoading: true,
  status: "initializing" as
    | "initializing"
    | "authenticated"
    | "unauthenticated"
    | "session-expired"
    | "error",
  user: null as {
    id: string;
    issuer: string;
    username: string;
    firstName?: string;
    fullName: string;
    emailVerified: boolean;
  } | null,
  roles: [] as string[],
  error: null,
  login: vi.fn(() => Promise.resolve()),
  register: vi.fn(() => Promise.resolve()),
  logout: vi.fn(() => Promise.resolve()),
  refreshSession: vi.fn(() => Promise.resolve(false)),
  getAccessToken: vi.fn(() => Promise.resolve(null)),
  changePassword: vi.fn(() => Promise.resolve()),
  manageAccount: vi.fn(() => Promise.resolve()),
  hasRole: vi.fn(() => false),
  hasAnyRole: vi.fn(() => false),
}));

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => auth }));
vi.mock("@/components/ui/theme-toggle", () => ({
  ThemeToggle: () => <button aria-label="Toggle theme" />,
}));

import { HomeActions } from "@/components/auth/home-actions";
import { PublicHeader } from "@/components/layout/public-header";

function PublicAuthenticationUi() {
  return (
    <>
      <PublicHeader />
      <HomeActions />
    </>
  );
}

describe("public authentication navigation", () => {
  beforeEach(() => {
    auth.isInitialized = false;
    auth.isAuthenticated = false;
    auth.isLoading = true;
    auth.status = "initializing";
    auth.user = null;
    auth.logout.mockClear();
  });

  it("does not flash guest actions while restoring a session", () => {
    render(<PublicAuthenticationUi />);
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
    expect(screen.queryByText("Create an account")).not.toBeInTheDocument();
    expect(screen.queryByText("Sign in")).not.toBeInTheDocument();
  });

  it("shows sign-in and registration actions to guests", () => {
    auth.isInitialized = true;
    auth.isLoading = false;
    auth.status = "unauthenticated";
    render(<PublicAuthenticationUi />);
    expect(screen.getAllByText("Sign in").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Create an account").length).toBeGreaterThan(0);
    expect(
      screen.queryByLabelText("View your account"),
    ).not.toBeInTheDocument();
  });

  it("shows account controls and logout to authenticated users", async () => {
    const user = userEvent.setup();
    auth.isInitialized = true;
    auth.isAuthenticated = true;
    auth.isLoading = false;
    auth.status = "authenticated";
    auth.user = {
      id: "student-1",
      issuer: "https://auth.study247live.com/realms/study24live",
      username: "ada",
      firstName: "Ada",
      fullName: "Ada Lovelace",
      emailVerified: true,
    };
    render(<PublicAuthenticationUi />);

    expect(
      screen.getAllByLabelText("View your account").length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("Dashboard").length).toBeGreaterThan(0);
    expect(screen.getByText("View account")).toBeInTheDocument();
    expect(screen.queryByText("Create an account")).not.toBeInTheDocument();
    expect(screen.queryByText("Sign in")).not.toBeInTheDocument();

    await user.click(screen.getAllByRole("button", { name: "Sign out" })[0]);
    expect(auth.logout).toHaveBeenCalledOnce();
  });
});
