import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getOnlineUserCount,
  matchmakingWebSocketUrl,
  MatcherApiError,
  requestMatchmakingTicket,
} from "@/lib/matchmaking/api";

vi.mock("@/lib/config", () => ({
  getPublicConfig: () => ({
    matcherUrl: new URL("https://api-me.study247live.com"),
  }),
}));

const auth = {
  getAccessToken: vi.fn(() =>
    Promise.resolve("current-access-token" as string | null),
  ),
  refreshSession: vi.fn(() => Promise.resolve(false)),
  handleUnauthorized: vi.fn(),
};

describe("matchmaking HTTP client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("requests a one-time ticket with the current access token", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            ticket: "single-use-ticket",
            expiresAt: "2026-12-20T12:00:30Z",
          }),
          { status: 201 },
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(requestMatchmakingTicket(auth)).resolves.toEqual({
      ticket: "single-use-ticket",
      expiresAt: "2026-12-20T12:00:30Z",
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    expect(url.toString()).toBe(
      "https://api-me.study247live.com/api/v1/ws-ticket",
    );
    expect(init.method).toBe("POST");
    expect((init.headers as Headers).get("Authorization")).toBe(
      "Bearer current-access-token",
    );
  });

  it("forces one refresh and retries a rejected access token", async () => {
    auth.refreshSession.mockResolvedValueOnce(true);
    auth.getAccessToken
      .mockResolvedValueOnce("old-token")
      .mockResolvedValueOnce("new-token");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ticket: "new-ticket",
            expiresAt: "2026-12-20T12:00:30Z",
          }),
          { status: 201 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    await requestMatchmakingTicket(auth);

    expect(auth.refreshSession).toHaveBeenCalledWith(-1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondHeaders = (
      fetchMock.mock.calls[1]?.[1] as unknown as RequestInit
    ).headers as Headers;
    expect(secondHeaders.get("Authorization")).toBe("Bearer new-token");
  });

  it("refreshes authentication before a recovery ticket", async () => {
    auth.refreshSession.mockResolvedValueOnce(true);
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            ticket: "recovery-ticket",
            expiresAt: "2026-12-20T12:00:30Z",
          }),
          { status: 201 },
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await requestMatchmakingTicket(auth, undefined, true);

    expect(auth.refreshSession).toHaveBeenCalledWith(-1);
    expect(auth.getAccessToken).toHaveBeenCalled();
  });

  it("gets the unique online-user count without polling", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            onlineUsers: 42,
            generatedAt: "2026-12-20T12:00:00Z",
          }),
          { status: 200 },
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getOnlineUserCount(auth)).resolves.toEqual({
      onlineUsers: 42,
      generatedAt: "2026-12-20T12:00:00Z",
    });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("returns safe errors for invalid count responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ onlineUsers: -1 }), { status: 200 }),
        ),
      ),
    );

    await expect(getOnlineUserCount(auth)).rejects.toBeInstanceOf(
      MatcherApiError,
    );
  });

  it("derives the secure websocket endpoint without putting a token in it", () => {
    const url = matchmakingWebSocketUrl("ticket with spaces");

    expect(url.toString()).toBe(
      "wss://api-me.study247live.com/api/v1/ws?ticket=ticket+with+spaces",
    );
    expect(url.toString()).not.toContain("current-access-token");
  });
});
