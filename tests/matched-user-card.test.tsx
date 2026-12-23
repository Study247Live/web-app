import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MatchedUserCard } from "@/components/matchmaking/matched-user-card";
import type { ApiClient } from "@/lib/api/client";
import type { ActiveMatch } from "@/lib/matchmaking/types";

const client = vi.fn();

vi.mock("@/hooks/use-api-client", () => ({
  useApiClient: () => client as ApiClient,
}));

vi.mock("@/components/livekit/match-call", () => ({
  MatchCall: ({ matchedName }: { matchedName: string }) => (
    <div>Media room for {matchedName}</div>
  ),
}));

const match: ActiveMatch = {
  matchId: "match-1",
  participantSubjects: ["current-subject", "matched-subject"],
  matchedUserSubject: "matched-subject",
  createdAt: 1_797_782_400_000,
  expiresAt: 1_797_784_200_000,
};

const profile = {
  id: "49d13f0e-20f1-4c01-8e63-c58f6e5e8c24",
  first_name: "Asha",
  last_name: "Perera",
  display_name: "Asha Perera",
  followers_count: 25,
  following_count: 18,
  is_following: false,
  is_followed_by: true,
};

describe("MatchedUserCard", () => {
  beforeEach(() => {
    client.mockReset();
    client.mockImplementation((path: string, options?: RequestInit) => {
      if (path === "/users/resolve-subject") return Promise.resolve(profile);
      if (path === `/users/${profile.id}`) return Promise.resolve(profile);
      if (path === `/users/${profile.id}/follow-status`) {
        return Promise.resolve({
          is_following: false,
          is_followed_by: true,
          is_mutual: false,
        });
      }
      if (path === `/users/${profile.id}/follow` && options?.method === "PUT") {
        return Promise.resolve({
          is_following: true,
          is_followed_by: true,
          is_mutual: true,
        });
      }
      return Promise.reject(new Error(`Unexpected request: ${path}`));
    });
  });

  it("resolves the subject without displaying it and follows only after a user action", async () => {
    const user = userEvent.setup();
    render(<MatchedUserCard match={match} />);

    expect(await screen.findByText("Asha Perera")).toBeInTheDocument();
    expect(screen.queryByText("matched-subject")).not.toBeInTheDocument();
    expect(
      client.mock.calls.some(
        ([path, options]) =>
          path === `/users/${profile.id}/follow` && options?.method === "PUT",
      ),
    ).toBe(false);

    await user.click(screen.getByRole("button", { name: "Follow" }));
    await waitFor(() =>
      expect(client).toHaveBeenCalledWith(`/users/${profile.id}/follow`, {
        method: "PUT",
      }),
    );
  });
});
