import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ replace: vi.fn() }));
const authState = vi.hoisted(() => ({
  isInitialized: true,
  isAuthenticated: true,
  status: "authenticated" as const,
}));

vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => authState }));

import AuthCallbackPage from "@/app/auth/callback/page";

describe("AuthCallbackPage", () => {
  beforeEach(() => {
    router.replace.mockClear();
    authState.isInitialized = true;
    authState.isAuthenticated = true;
    authState.status = "authenticated";
    window.history.replaceState(
      null,
      "",
      "/auth/callback/?returnTo=%2Fdashboard%2F",
    );
  });

  it("uses client navigation so in-memory tokens survive the callback", async () => {
    render(<AuthCallbackPage />);
    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith("/dashboard/"),
    );
  });

  it("does not navigate before adapter initialization completes", () => {
    authState.isInitialized = false;
    render(<AuthCallbackPage />);
    expect(router.replace).not.toHaveBeenCalled();
  });
});
