import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthGuard } from "@/components/auth/auth-guard";
import { AuthContext } from "@/providers/auth-provider";
import type { AuthContextValue } from "@/lib/auth/types";

const base: AuthContextValue = {
  isInitialized: true,
  isAuthenticated: false,
  isLoading: false,
  status: "unauthenticated",
  user: null,
  roles: [],
  error: null,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  refreshSession: vi.fn(),
  getAccessToken: vi.fn(),
  changePassword: vi.fn(),
  manageAccount: vi.fn(),
  hasRole: () => false,
  hasAnyRole: () => false,
};

describe("AuthGuard", () => {
  it("does not expose protected content to a guest", () => {
    render(
      <AuthContext.Provider value={base}>
        <AuthGuard>
          <p>sensitive profile</p>
        </AuthGuard>
      </AuthContext.Provider>,
    );
    expect(screen.queryByText("sensitive profile")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Sign in to continue" }),
    ).toBeInTheDocument();
  });

  it("renders protected content for an authenticated user", () => {
    render(
      <AuthContext.Provider
        value={{ ...base, isAuthenticated: true, status: "authenticated" }}
      >
        <AuthGuard>
          <p>sensitive profile</p>
        </AuthGuard>
      </AuthContext.Provider>,
    );
    expect(screen.getByText("sensitive profile")).toBeInTheDocument();
  });
});
