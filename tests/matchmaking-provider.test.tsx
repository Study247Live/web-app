import { StrictMode, useEffect } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useMatchmaking } from "@/hooks/use-matchmaking";
import type { MatchmakingValue } from "@/lib/matchmaking/types";
import { MatchmakingProvider } from "@/providers/matchmaking-provider";

const auth = vi.hoisted(() => ({
  isAuthenticated: false,
  user: { id: "subject-1" },
  getAccessToken: vi.fn(() => Promise.resolve("access-token" as string | null)),
  refreshSession: vi.fn(() => Promise.resolve(true)),
  handleUnauthorized: vi.fn(),
}));

const requestTicket = vi.hoisted(() =>
  vi.fn((...args: unknown[]) => {
    void args;
    return Promise.resolve({
      ticket: "ticket-1",
      expiresAt: "2026-12-20T12:00:30Z",
    });
  }),
);

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => auth }));
vi.mock("@/lib/matchmaking/api", () => ({
  MatcherApiError: class MatcherApiError extends Error {
    constructor(
      message: string,
      public readonly status: number,
    ) {
      super(message);
    }
  },
  requestMatchmakingTicket: requestTicket,
  matchmakingWebSocketUrl: (ticket: string) =>
    new URL(
      `wss://api-me.study247live.com/api/v1/ws?ticket=${encodeURIComponent(ticket)}`,
    ),
}));

class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  static instances: FakeWebSocket[] = [];

  readonly url: string;
  readyState = FakeWebSocket.CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  sent: string[] = [];
  closeCalls: Array<{ code: number; reason: string }> = [];

  constructor(url: string | URL) {
    this.url = String(url);
    FakeWebSocket.instances.push(this);
  }

  send(data: string) {
    if (this.readyState !== FakeWebSocket.OPEN) throw new Error("not open");
    this.sent.push(data);
  }

  close(code = 1000, reason = "") {
    if (this.readyState === FakeWebSocket.CLOSED) return;
    this.closeCalls.push({ code, reason });
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({ code, reason } as CloseEvent);
  }

  open() {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.(new Event("open"));
  }

  message(envelope: unknown) {
    this.onmessage?.({ data: JSON.stringify(envelope) } as MessageEvent);
  }

  malformed(data: unknown) {
    this.onmessage?.({ data } as MessageEvent);
  }

  serverClose(code = 1006) {
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.({ code, reason: "server closed" } as CloseEvent);
  }
}

let latest: MatchmakingValue | undefined;

function Probe() {
  const matchmaking = useMatchmaking();
  useEffect(() => {
    latest = matchmaking;
  }, [matchmaking]);
  return (
    <div>
      <output aria-label="finder-state">{matchmaking.finderState}</output>
      <output aria-label="connection-status">
        {matchmaking.connectionStatus}
      </output>
      <output aria-label="search-id">{matchmaking.searchId ?? "none"}</output>
      <output aria-label="match-id">{matchmaking.matchId ?? "none"}</output>
      <output aria-label="matched-subject">
        {matchmaking.matchedUserSubject ?? "none"}
      </output>
      <output aria-label="authorization-expiry">
        {matchmaking.authorizationExpiresAt ?? "none"}
      </output>
      <output aria-label="error-code">
        {matchmaking.error?.code ?? "none"}
      </output>
    </div>
  );
}

function view(strict = false) {
  const tree = (
    <MatchmakingProvider>
      <Probe />
    </MatchmakingProvider>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

async function socketAt(index = 0): Promise<FakeWebSocket> {
  await waitFor(() =>
    expect(FakeWebSocket.instances.length).toBeGreaterThan(index),
  );
  return FakeWebSocket.instances[index]!;
}

function sent(socket: FakeWebSocket, type: string) {
  const message = socket.sent
    .map((value) => JSON.parse(value) as Record<string, unknown>)
    .findLast((value) => value.type === type);
  if (!message) throw new Error(`No ${type} message was sent`);
  return message;
}

async function ready(socket: FakeWebSocket, connectionId = "connection-1") {
  socket.open();
  act(() =>
    socket.message({
      type: "connection.ready",
      data: {
        connectionId,
        userId: "subject-1",
        authorizationExpiresAt: "2026-12-20T13:00:00Z",
      },
    }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText("connection-status")).toHaveTextContent(
      "connected",
    ),
  );
}

function respondToSync(socket: FakeWebSocket, data: Record<string, unknown>) {
  const request = sent(socket, "matchmaking.sync");
  act(() =>
    socket.message({
      type: "matchmaking.state",
      requestId: request.requestId,
      data,
    }),
  );
}

describe("MatchmakingProvider", () => {
  beforeEach(() => {
    auth.isAuthenticated = false;
    auth.getAccessToken.mockReset().mockResolvedValue("access-token");
    auth.refreshSession.mockReset().mockResolvedValue(true);
    auth.handleUnauthorized.mockReset();
    requestTicket.mockReset().mockImplementation(() =>
      Promise.resolve({
        ticket: `ticket-${requestTicket.mock.calls.length}`,
        expiresAt: "2026-12-20T12:00:30Z",
      }),
    );
    FakeWebSocket.instances = [];
    latest = undefined;
    vi.stubGlobal("WebSocket", FakeWebSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("does not request a ticket or connect before login", async () => {
    view();
    await act(async () => Promise.resolve());

    expect(requestTicket).not.toHaveBeenCalled();
    expect(FakeWebSocket.instances).toHaveLength(0);
    expect(screen.getByLabelText("finder-state")).toHaveTextContent("idle");
  });

  it("keeps one active socket through Strict Mode and rerenders", async () => {
    auth.isAuthenticated = true;
    const rendered = view(true);
    await socketAt();

    rendered.rerender(
      <StrictMode>
        <MatchmakingProvider>
          <Probe />
        </MatchmakingProvider>
      </StrictMode>,
    );

    await act(async () => Promise.resolve());
    const active = FakeWebSocket.instances.filter(
      (socket) => socket.readyState !== FakeWebSocket.CLOSED,
    );
    expect(active).toHaveLength(1);
  });

  it("closes immediately on logout", async () => {
    auth.isAuthenticated = true;
    const rendered = view();
    const socket = await socketAt();

    auth.isAuthenticated = false;
    rendered.rerender(
      <MatchmakingProvider>
        <Probe />
      </MatchmakingProvider>,
    );

    await waitFor(() => expect(socket.closeCalls).toHaveLength(1));
    expect(socket.closeCalls[0]?.code).toBe(1000);
    expect(screen.getByLabelText("finder-state")).toHaveTextContent("idle");
  });

  it("synchronizes after connection.ready", async () => {
    auth.isAuthenticated = true;
    view();
    const socket = await socketAt();
    await ready(socket);

    expect(sent(socket, "matchmaking.sync")).toMatchObject({ data: {} });
    respondToSync(socket, { state: "IDLE" });
    expect(screen.getByLabelText("finder-state")).toHaveTextContent("idle");
  });

  it("searches, cancels only the latest search, and maps match lifecycle events", async () => {
    auth.isAuthenticated = true;
    view();
    const socket = await socketAt();
    await ready(socket);
    respondToSync(socket, { state: "IDLE" });

    act(() => latest?.search());
    const firstSearch = sent(socket, "matchmaking.search");
    act(() =>
      socket.message({
        type: "matchmaking.waiting",
        requestId: firstSearch.requestId,
        data: { searchId: "search-latest", state: "WAITING" },
      }),
    );
    expect(screen.getByLabelText("search-id")).toHaveTextContent(
      "search-latest",
    );

    act(() => latest?.cancel());
    const cancellation = sent(socket, "matchmaking.cancel");
    expect(cancellation.data).toEqual({ searchId: "search-latest" });
    act(() =>
      socket.message({
        type: "matchmaking.cancelled",
        requestId: cancellation.requestId,
        data: { searchId: "search-latest" },
      }),
    );
    expect(screen.getByLabelText("finder-state")).toHaveTextContent(
      "cancelled",
    );

    act(() => latest?.search());
    const secondSearch = sent(socket, "matchmaking.search");
    act(() =>
      socket.message({
        type: "matchmaking.waiting",
        requestId: secondSearch.requestId,
        data: { searchId: "search-2" },
      }),
    );
    act(() =>
      socket.message({
        type: "matchmaking.expired",
        data: { searchId: "search-2" },
      }),
    );
    expect(screen.getByLabelText("finder-state")).toHaveTextContent("expired");

    act(() => latest?.search());
    act(() =>
      socket.message({
        type: "matchmaking.matched",
        data: {
          matchId: "match-1",
          users: ["subject-1", "subject-2"],
          createdAt: Date.now(),
          expiresAt: Date.now() + 60_000,
        },
      }),
    );
    expect(screen.getByLabelText("match-id")).toHaveTextContent("match-1");
    expect(screen.getByLabelText("matched-subject")).toHaveTextContent(
      "subject-2",
    );
    act(() => latest?.acknowledgeMatch());
    expect(sent(socket, "matchmaking.ack").data).toEqual({});
    act(() => latest?.endMatch());
    const ending = sent(socket, "matchmaking.end");
    expect(ending.data).toEqual({});
    act(() =>
      socket.message({
        type: "matchmaking.ended",
        requestId: ending.requestId,
        data: { matchId: "match-1" },
      }),
    );
    expect(screen.getByLabelText("finder-state")).toHaveTextContent("idle");
    expect(screen.getByLabelText("matched-subject")).toHaveTextContent("none");
  });

  it("synchronizes instead of accepting a stale cancellation", async () => {
    auth.isAuthenticated = true;
    view();
    const socket = await socketAt();
    await ready(socket);
    respondToSync(socket, { state: "WAITING", searchId: "search-current" });

    act(() => latest?.cancel());
    const cancellation = sent(socket, "matchmaking.cancel");
    act(() =>
      socket.message({
        type: "error",
        requestId: cancellation.requestId,
        error: { code: "STALE_SEARCH", message: "Search no longer active" },
      }),
    );

    expect(sent(socket, "matchmaking.sync").requestId).not.toBe(
      cancellation.requestId,
    );
    expect(screen.getByLabelText("error-code")).toHaveTextContent(
      "STALE_SEARCH",
    );
  });

  it("renews authorization with a new one-time ticket", async () => {
    auth.isAuthenticated = true;
    view();
    const socket = await socketAt();
    await ready(socket);

    act(() =>
      socket.message({
        type: "auth.expiring",
        data: { expiresAt: "2026-12-20T12:01:00Z" },
      }),
    );
    await waitFor(() => expect(requestTicket).toHaveBeenCalledTimes(2));
    const refresh = sent(socket, "auth.refresh");
    expect(refresh.data).toEqual({ ticket: "ticket-2" });
    act(() =>
      socket.message({
        type: "auth.refreshed",
        requestId: refresh.requestId,
        data: { expiresAt: "2026-12-20T14:00:00Z" },
      }),
    );
    expect(screen.getByLabelText("authorization-expiry")).toHaveTextContent(
      "2026-12-20T14:00:00Z",
    );
  });

  it("closes and reconnects when authorization renewal fails", async () => {
    auth.isAuthenticated = true;
    requestTicket
      .mockResolvedValueOnce({
        ticket: "ticket-1",
        expiresAt: "2026-12-20T12:00:30Z",
      })
      .mockRejectedValueOnce(new Error("ticket unavailable"));
    view();
    const socket = await socketAt();
    await ready(socket);

    act(() => socket.message({ type: "auth.expiring", data: {} }));

    await waitFor(() => expect(socket.closeCalls[0]?.code).toBe(4001));
    expect(screen.getByLabelText("connection-status")).toHaveTextContent(
      "reconnecting",
    );
  });

  it("gets a fresh ticket with capped exponential backoff on reconnect", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    auth.isAuthenticated = true;
    view();
    await act(async () => Promise.resolve());
    const first = FakeWebSocket.instances[0]!;
    first.serverClose(1006);

    await act(async () => vi.advanceTimersByTime(999));
    expect(requestTicket).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTime(1));
    await act(async () => Promise.resolve());
    expect(requestTicket).toHaveBeenCalledTimes(2);
    const second = FakeWebSocket.instances[1]!;
    expect(second.url).not.toBe(first.url);

    second.serverClose(1006);
    await act(async () => vi.advanceTimersByTime(1_999));
    expect(requestTicket).toHaveBeenCalledTimes(2);
    await act(async () => vi.advanceTimersByTime(1));
    await act(async () => Promise.resolve());
    expect(requestTicket).toHaveBeenCalledTimes(3);
  });

  it("retains a verified counterpart across a short reconnect only for the same match", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    auth.isAuthenticated = true;
    view();
    await act(async () => Promise.resolve());
    const first = FakeWebSocket.instances[0]!;
    first.open();
    act(() =>
      first.message({
        type: "connection.ready",
        data: {
          connectionId: "first",
          authorizationExpiresAt: "2026-12-20T13:00:00Z",
        },
      }),
    );
    respondToSync(first, { state: "IDLE" });
    act(() =>
      first.message({
        type: "matchmaking.matched",
        data: {
          matchId: "match-1",
          users: ["subject-2", "subject-1"],
          createdAt: Date.now(),
          expiresAt: Date.now() + 60_000,
        },
      }),
    );
    expect(screen.getByLabelText("matched-subject")).toHaveTextContent(
      "subject-2",
    );

    first.serverClose(1006);
    expect(screen.getByLabelText("matched-subject")).toHaveTextContent(
      "subject-2",
    );
    await act(async () => vi.advanceTimersByTime(1_000));
    await act(async () => Promise.resolve());
    const second = FakeWebSocket.instances[1]!;
    second.open();
    act(() =>
      second.message({
        type: "connection.ready",
        data: {
          connectionId: "second",
          authorizationExpiresAt: "2026-12-20T13:00:00Z",
        },
      }),
    );
    respondToSync(second, { state: "MATCHED", matchId: "match-1" });
    expect(screen.getByLabelText("matched-subject")).toHaveTextContent(
      "subject-2",
    );

    act(() => latest?.sync());
    respondToSync(second, { state: "MATCHED", matchId: "match-2" });
    expect(screen.getByLabelText("matched-subject")).toHaveTextContent("none");
  });

  it("forces authentication recovery after close code 4001", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    auth.isAuthenticated = true;
    view();
    await act(async () => Promise.resolve());
    FakeWebSocket.instances[0]!.serverClose(4001);
    await act(async () => vi.advanceTimersByTime(1_000));
    await act(async () => Promise.resolve());

    expect(requestTicket.mock.calls[1]?.[2]).toBe(true);
  });

  it("ignores malformed messages and callbacks from obsolete sockets", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    auth.isAuthenticated = true;
    view();
    await act(async () => Promise.resolve());
    const first = FakeWebSocket.instances[0]!;
    first.open();
    first.malformed("not-json");
    first.serverClose(1006);
    await act(async () => vi.advanceTimersByTime(1_000));
    await act(async () => Promise.resolve());
    const second = FakeWebSocket.instances[1]!;
    second.open();
    second.message({
      type: "connection.ready",
      data: {
        connectionId: "new-connection",
        authorizationExpiresAt: "2026-12-20T14:00:00Z",
      },
    });
    first.message({
      type: "matchmaking.matched",
      data: { matchId: "obsolete", users: ["old-1", "old-2"] },
    });

    expect(screen.getByLabelText("match-id")).toHaveTextContent("none");
  });

  it("resolves presence and cleans sockets, timers, and pending requests", async () => {
    auth.isAuthenticated = true;
    const rendered = view();
    const socket = await socketAt();
    await ready(socket);
    const presence = latest!.getPresence(["subject-2", "subject-2"]);
    const request = sent(socket, "presence.get");
    expect(request.data).toEqual({ userIds: ["subject-2"] });
    act(() =>
      socket.message({
        type: "presence.status",
        requestId: request.requestId,
        data: { users: { "subject-2": true } },
      }),
    );
    await expect(presence).resolves.toEqual({ "subject-2": true });

    const pendingPresence = latest!.getPresence(["subject-3"]);
    rendered.unmount();
    await expect(pendingPresence).rejects.toThrow("disconnected");
    expect(socket.readyState).toBe(FakeWebSocket.CLOSED);
  });

  it("does not write access tokens or tickets to logs or browser storage", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const local = vi.spyOn(Storage.prototype, "setItem");
    auth.isAuthenticated = true;
    view();
    const socket = await socketAt();

    expect(socket.url).not.toContain("access-token");
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(local).not.toHaveBeenCalled();
  });
});
