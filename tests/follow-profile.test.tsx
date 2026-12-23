import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserProfileClient } from "@/app/users/user-profile-client";
import { ApiError, type ApiClient } from "@/lib/api/client";

const client = vi.fn();
const currentUser = {
  id: "viewer",
  email: "viewer@example.test",
  first_name: "Current",
  last_name: "User",
  status: "ACTIVE" as const,
  followers_count: 1,
  following_count: 2,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
};

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("id=target"),
}));

vi.mock("@/hooks/use-api-client", () => ({
  useApiClient: () => client as ApiClient,
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ isAuthenticated: true, isInitialized: true }),
}));

const profile = {
  id: "target",
  first_name: "Target",
  last_name: "User",
  display_name: "Target User",
  followers_count: 3,
  following_count: 4,
  is_following: false,
  is_followed_by: true,
};

describe("public follower profile", () => {
  beforeEach(() => {
    client.mockReset();
    client.mockImplementation((path: string) => {
      if (path === "/users/me") return Promise.resolve(currentUser);
      if (path === "/users/target") return Promise.resolve(profile);
      return Promise.resolve({});
    });
  });

  it("optimistically follows and prevents repeated submissions", async () => {
    let resolveFollow: ((value: unknown) => void) | undefined;
    let profileReads = 0;
    client.mockImplementation((path: string) => {
      if (path === "/users/me") return Promise.resolve(currentUser);
      if (path === "/users/target") {
        profileReads += 1;
        return Promise.resolve(
          profileReads === 1
            ? profile
            : { ...profile, followers_count: 4, is_following: true },
        );
      }
      if (path === "/users/target/follow") {
        return new Promise((resolve) => {
          resolveFollow = resolve;
        });
      }
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });
    const user = userEvent.setup();
    render(<UserProfileClient />);

    const button = await screen.findByRole("button", { name: "Follow" });
    await user.click(button);
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Updating…");
    expect(
      screen.getByRole("button", { name: /4\s*Followers/ }),
    ).toBeInTheDocument();

    resolveFollow?.({
      is_following: true,
      is_followed_by: true,
      is_mutual: true,
    });
    expect(
      await screen.findByRole("button", { name: "Following" }),
    ).toBeEnabled();
  });

  it("rolls back optimistic state when following fails", async () => {
    client.mockImplementation((path: string) => {
      if (path === "/users/me") return Promise.resolve(currentUser);
      if (path === "/users/target") return Promise.resolve(profile);
      if (path === "/users/target/follow") {
        return Promise.reject(new ApiError("Follow failed", 500));
      }
      return Promise.reject(new Error(`Unexpected path: ${path}`));
    });
    const user = userEvent.setup();
    render(<UserProfileClient />);

    await user.click(await screen.findByRole("button", { name: "Follow" }));

    expect(await screen.findByText("Follow failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Follow" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: /3\s*Followers/ }),
    ).toBeInTheDocument();
  });
});
