import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FinderCard } from "@/components/matchmaking/finder-card";
import type { MatchmakingValue } from "@/lib/matchmaking/types";

const search = vi.fn();
const cancel = vi.fn();
const endMatch = vi.fn();
const acknowledgeMatch = vi.fn();
const sync = vi.fn();
const replace = vi.fn();
const matcherApi = vi.hoisted(() => ({
  getOnlineUserCount: vi.fn(() =>
    Promise.resolve({
      onlineUsers: 12,
      generatedAt: "2026-12-20T12:00:00Z",
    }),
  ),
}));

let matchmaking: MatchmakingValue;

vi.mock("@/hooks/use-matchmaking", () => ({
  useMatchmaking: () => matchmaking,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    getAccessToken: vi.fn(),
    refreshSession: vi.fn(),
    handleUnauthorized: vi.fn(),
  }),
}));
vi.mock("@/lib/matchmaking/api", () => ({
  MatcherApiError: class MatcherApiError extends Error {},
  getOnlineUserCount: matcherApi.getOnlineUserCount,
}));

function state(overrides: Partial<MatchmakingValue> = {}): MatchmakingValue {
  return {
    finderState: "idle",
    connectionStatus: "connected",
    isConnected: true,
    connectionId: "connection-1",
    searchId: null,
    matchId: null,
    activeMatch: null,
    matchedUserSubject: null,
    matchedUserIds: [],
    authorizationExpiresAt: "2026-12-20T13:00:00Z",
    error: null,
    pendingOperations: [],
    isOperationPending: () => false,
    search,
    cancel,
    sync,
    endMatch,
    acknowledgeMatch,
    getPresence: vi.fn(),
    ...overrides,
  };
}

describe("FinderCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    matchmaking = state();
  });

  it("shows connection/count status and starts a search only when ready", async () => {
    const user = userEvent.setup();
    render(<FinderCard />);

    expect(await screen.findByText("12 learners online")).toBeInTheDocument();
    const button = screen.getByRole("button", {
      name: "Find a study partner",
    });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(search).toHaveBeenCalledOnce();
  });

  it("offers cancellation while searching", async () => {
    matchmaking = state({
      finderState: "searching",
      searchId: "search-1",
    });
    const user = userEvent.setup();
    render(<FinderCard />);

    expect(screen.getByText("Search ID: search-1")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel search" }));
    expect(cancel).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole("button", { name: "Find a study partner" }),
    ).not.toBeInTheDocument();
  });

  it("shows matched state and safe structured errors", async () => {
    matchmaking = state({
      finderState: "matched",
      matchId: "match-1",
      matchedUserIds: ["subject-1", "subject-2"],
      error: { code: "SERVICE_UNAVAILABLE", message: "Please try again." },
    });
    const user = userEvent.setup();
    render(<FinderCard />);

    expect(replace).toHaveBeenCalledWith("/room/");
    expect(screen.getByText("Match ID: match-1")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("SERVICE_UNAVAILABLE");
    await user.click(screen.getByRole("button", { name: "End match" }));
    await user.click(screen.getByRole("button", { name: "Acknowledge" }));
    expect(endMatch).toHaveBeenCalledOnce();
    expect(acknowledgeMatch).toHaveBeenCalledOnce();
  });

  it("remains readable but disables operations while reconnecting", () => {
    matchmaking = state({
      finderState: "reconnecting",
      connectionStatus: "reconnecting",
      isConnected: false,
    });
    render(<FinderCard />);

    expect(screen.getByText("reconnecting")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Find a study partner" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Recover state" }),
    ).toBeDisabled();
  });
});
