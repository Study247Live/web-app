"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/hooks/use-auth";
import {
  matchmakingWebSocketUrl,
  MatcherApiError,
  requestMatchmakingTicket,
} from "@/lib/matchmaking/api";
import { createActiveMatch } from "@/lib/matchmaking/identity";
import type {
  ActiveMatch,
  FinderState,
  MatchmakingConnectionStatus,
  MatchmakingError,
  MatchmakingErrorCode,
  MatchmakingOperation,
  MatchmakingValue,
} from "@/lib/matchmaking/types";

interface Snapshot {
  finderState: FinderState;
  connectionStatus: MatchmakingConnectionStatus;
  isConnected: boolean;
  connectionId: string | null;
  searchId: string | null;
  matchId: string | null;
  activeMatch: ActiveMatch | null;
  matchedUserSubject: string | null;
  matchedUserIds: readonly string[];
  authorizationExpiresAt: string | null;
  error: MatchmakingError | null;
  pendingOperations: readonly MatchmakingOperation[];
}

interface ServerEnvelope {
  type: string;
  requestId?: string;
  data?: Record<string, unknown>;
  error?: { code: string; message: string };
}

interface PendingRequest {
  operation: MatchmakingOperation;
  sequence?: number;
  timeout: ReturnType<typeof setTimeout>;
  resolvePresence?: (users: Record<string, boolean>) => void;
  reject?: (error: Error) => void;
}

interface Transport {
  send(
    type: string,
    data: Record<string, unknown>,
    operation: MatchmakingOperation,
    stateChanging?: boolean,
  ): string | null;
  presence(userIds: readonly string[]): Promise<Record<string, boolean>>;
}

const INITIAL_SNAPSHOT: Snapshot = {
  finderState: "idle",
  connectionStatus: "disconnected",
  isConnected: false,
  connectionId: null,
  searchId: null,
  matchId: null,
  activeMatch: null,
  matchedUserSubject: null,
  matchedUserIds: [],
  authorizationExpiresAt: null,
  error: null,
  pendingOperations: [],
};

const REQUEST_TIMEOUT_MS = 15_000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const KNOWN_ERROR_CODES = new Set<MatchmakingErrorCode>([
  "UNAUTHORIZED",
  "INVALID_MESSAGE",
  "RATE_LIMITED",
  "UNKNOWN_EVENT",
  "CONFLICT",
  "STALE_SEARCH",
  "NO_ACTIVE_MATCH",
  "SERVICE_UNAVAILABLE",
]);

export const MatchmakingContext = createContext<MatchmakingValue | null>(null);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function stringArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string"))
    return null;
  return value;
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseEnvelope(raw: unknown): ServerEnvelope | null {
  if (typeof raw !== "string") return null;
  try {
    const value = JSON.parse(raw) as unknown;
    if (!isRecord(value) || typeof value.type !== "string") return null;
    const envelope: ServerEnvelope = { type: value.type };
    if (typeof value.requestId === "string") {
      envelope.requestId = value.requestId;
    }
    if (isRecord(value.data)) envelope.data = value.data;
    if (
      isRecord(value.error) &&
      typeof value.error.code === "string" &&
      typeof value.error.message === "string"
    ) {
      envelope.error = {
        code: value.error.code,
        message: value.error.message.slice(0, 300),
      };
    }
    return envelope;
  } catch {
    return null;
  }
}

function safeError(code: string, message: string): MatchmakingError {
  return {
    code: KNOWN_ERROR_CODES.has(code as MatchmakingErrorCode)
      ? (code as MatchmakingErrorCode)
      : "UNKNOWN_EVENT",
    message: message.slice(0, 300) || "Matchmaking request failed.",
  };
}

function connectionError(reason: unknown): MatchmakingError {
  if (reason instanceof MatcherApiError && reason.status === 401) {
    return safeError("UNAUTHORIZED", reason.message);
  }
  return safeError(
    "SERVICE_UNAVAILABLE",
    reason instanceof Error
      ? reason.message
      : "Unable to connect to matchmaking.",
  );
}

function freshSnapshot(): Snapshot {
  return { ...INITIAL_SNAPSHOT, matchedUserIds: [], pendingOperations: [] };
}

export function MatchmakingProvider({ children }: { children: ReactNode }) {
  const {
    getAccessToken,
    handleUnauthorized,
    isAuthenticated,
    refreshSession,
    user,
  } = useAuth();
  const authenticatedSubject = user?.id ?? null;
  const [snapshot, setSnapshot] = useState<Snapshot>(freshSnapshot);
  const snapshotRef = useRef(snapshot);
  const socketRef = useRef<WebSocket | null>(null);
  const generationRef = useRef(0);
  const transportRef = useRef<Transport | null>(null);

  useEffect(() => {
    const generation = ++generationRef.current;
    let stopped = false;
    let reconnectAttempt = 0;
    let connectInFlight = false;
    let forceRefreshNextTicket = false;
    let renewingAuthorization = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let matchExpiryTimer: ReturnType<typeof setTimeout> | null = null;
    let ticketController: AbortController | null = null;
    let stateSequence = 0;
    let lastAppliedSequence = 0;
    const pending = new Map<string, PendingRequest>();
    const matcherAuth = {
      getAccessToken,
      handleUnauthorized,
      refreshSession,
    };

    const current = () => !stopped && generationRef.current === generation;

    const update = (patch: Partial<Snapshot>) => {
      if (!current()) return;
      const next = { ...snapshotRef.current, ...patch };
      snapshotRef.current = next;
      setSnapshot(next);
    };

    const clearMatchExpiry = () => {
      if (matchExpiryTimer) clearTimeout(matchExpiryTimer);
      matchExpiryTimer = null;
    };

    const scheduleMatchExpiry = (match: ActiveMatch) => {
      clearMatchExpiry();
      const delay = Math.max(0, match.expiresAt - Date.now());
      matchExpiryTimer = setTimeout(() => {
        if (!current() || snapshotRef.current.matchId !== match.matchId) return;
        update({
          finderState: "expired",
          matchId: null,
          activeMatch: null,
          matchedUserSubject: null,
          matchedUserIds: [],
        });
      }, delay);
    };

    const clearMatch = () => {
      clearMatchExpiry();
      return {
        matchId: null,
        activeMatch: null,
        matchedUserSubject: null,
        matchedUserIds: [],
      } satisfies Partial<Snapshot>;
    };

    const updatePendingOperations = () => {
      const operations = [
        ...new Set([...pending.values()].map((request) => request.operation)),
      ];
      update({ pendingOperations: operations });
    };

    const removePending = (requestId: string): PendingRequest | undefined => {
      const request = pending.get(requestId);
      if (!request) return undefined;
      clearTimeout(request.timeout);
      pending.delete(requestId);
      updatePendingOperations();
      return request;
    };

    const rejectPending = (message: string) => {
      for (const request of pending.values()) {
        clearTimeout(request.timeout);
        request.reject?.(new Error(message));
      }
      pending.clear();
      updatePendingOperations();
      renewingAuthorization = false;
    };

    const socketIsCurrent = (ws: WebSocket) =>
      current() && socketRef.current === ws;

    const applyStateBarrier = (request?: PendingRequest): boolean => {
      if (request?.sequence !== undefined) {
        if (request.sequence < lastAppliedSequence) return false;
        lastAppliedSequence = request.sequence;
      } else {
        lastAppliedSequence = ++stateSequence;
      }
      return true;
    };

    const send = (
      type: string,
      data: Record<string, unknown>,
      operation: MatchmakingOperation,
      stateChanging = false,
      presenceHandlers?: Pick<PendingRequest, "resolvePresence" | "reject">,
    ): string | null => {
      const ws = socketRef.current;
      if (
        !ws ||
        ws.readyState !== WebSocket.OPEN ||
        !snapshotRef.current.isConnected
      ) {
        const error = new Error("Matchmaking is not connected.");
        presenceHandlers?.reject?.(error);
        update({ error: safeError("SERVICE_UNAVAILABLE", error.message) });
        return null;
      }

      const requestId = crypto.randomUUID();
      const sequence = stateChanging ? ++stateSequence : undefined;
      const timeout = setTimeout(() => {
        const request = removePending(requestId);
        if (!request || !current()) return;
        const error = new Error("The matchmaking request timed out.");
        request.reject?.(error);
        update({ error: safeError("SERVICE_UNAVAILABLE", error.message) });
        if (request.operation === "authRefresh") {
          renewingAuthorization = false;
          forceRefreshNextTicket = true;
          socketRef.current?.close(4001, "authorization renewal timed out");
        }
      }, REQUEST_TIMEOUT_MS);

      pending.set(requestId, {
        operation,
        sequence,
        timeout,
        ...presenceHandlers,
      });
      updatePendingOperations();
      try {
        ws.send(JSON.stringify({ type, requestId, data }));
        return requestId;
      } catch {
        const request = removePending(requestId);
        request?.reject?.(new Error("Unable to send the matchmaking request."));
        return null;
      }
    };

    const sync = () => {
      send("matchmaking.sync", {}, "sync", true);
    };

    const renewAuthorization = async (ws: WebSocket) => {
      if (renewingAuthorization || !socketIsCurrent(ws)) return;
      renewingAuthorization = true;
      const controller = new AbortController();
      ticketController?.abort();
      ticketController = controller;
      try {
        const freshTicket = await requestMatchmakingTicket(
          matcherAuth,
          controller.signal,
        );
        if (!socketIsCurrent(ws)) return;
        if (
          !send("auth.refresh", { ticket: freshTicket.ticket }, "authRefresh")
        ) {
          throw new Error("Unable to renew matchmaking authorization.");
        }
      } catch (reason) {
        if (!socketIsCurrent(ws)) return;
        if (reason instanceof DOMException && reason.name === "AbortError") {
          return;
        }
        renewingAuthorization = false;
        forceRefreshNextTicket = true;
        update({ error: connectionError(reason) });
        ws.close(4001, "authorization renewal failed");
      }
    };

    const handleErrorEnvelope = (envelope: ServerEnvelope, ws: WebSocket) => {
      const request = envelope.requestId
        ? removePending(envelope.requestId)
        : undefined;
      const error = safeError(
        envelope.error?.code ?? "UNKNOWN_EVENT",
        envelope.error?.message ?? "Matchmaking request failed.",
      );
      request?.reject?.(new Error(error.message));
      if (request?.operation === "authRefresh") renewingAuthorization = false;

      if (error.code === "STALE_SEARCH") {
        update({ error });
        sync();
        return;
      }
      if (error.code === "NO_ACTIVE_MATCH") {
        if (applyStateBarrier(request)) {
          update({
            finderState: "idle",
            searchId: null,
            ...clearMatch(),
            error,
          });
        }
        return;
      }
      update({ finderState: "error", error });
      if (error.code === "UNAUTHORIZED") {
        forceRefreshNextTicket = true;
        handleUnauthorized?.();
        ws.close(4001, "authorization rejected");
      }
    };

    const handleMessage = (event: MessageEvent, ws: WebSocket) => {
      if (!socketIsCurrent(ws)) return;
      const envelope = parseEnvelope(event.data);
      if (!envelope) return;
      const data = envelope.data ?? {};

      if (envelope.type === "error") {
        handleErrorEnvelope(envelope, ws);
        return;
      }

      switch (envelope.type) {
        case "connection.ready": {
          const connectionId = stringValue(data.connectionId);
          const expiresAt = stringValue(data.authorizationExpiresAt);
          if (!connectionId || !expiresAt) return;
          reconnectAttempt = 0;
          update({
            connectionStatus: "connected",
            isConnected: true,
            connectionId,
            authorizationExpiresAt: expiresAt,
            error: null,
          });
          sync();
          return;
        }
        case "auth.expiring":
          void renewAuthorization(ws);
          return;
        case "auth.refreshed": {
          if (!envelope.requestId) return;
          const request = removePending(envelope.requestId);
          if (request?.operation !== "authRefresh") return;
          renewingAuthorization = false;
          const expiresAt = stringValue(data.expiresAt);
          if (expiresAt) update({ authorizationExpiresAt: expiresAt });
          return;
        }
        case "presence.status": {
          if (!envelope.requestId) return;
          const request = removePending(envelope.requestId);
          if (request?.operation !== "presence" || !isRecord(data.users)) {
            request?.reject?.(new Error("Invalid presence response."));
            return;
          }
          const users: Record<string, boolean> = {};
          for (const [userId, online] of Object.entries(data.users)) {
            if (typeof online !== "boolean") {
              request.reject?.(new Error("Invalid presence response."));
              return;
            }
            users[userId] = online;
          }
          request.resolvePresence?.(users);
          return;
        }
        case "matchmaking.waiting": {
          if (!envelope.requestId) return;
          const request = removePending(envelope.requestId);
          const searchId = stringValue(data.searchId);
          if (
            request?.operation !== "search" ||
            !searchId ||
            !applyStateBarrier(request)
          )
            return;
          update({
            finderState: "searching",
            searchId,
            ...clearMatch(),
            error: null,
          });
          return;
        }
        case "matchmaking.cancelled": {
          if (!envelope.requestId) return;
          const request = removePending(envelope.requestId);
          const cancelledSearchId = stringValue(data.searchId);
          if (
            request?.operation !== "cancel" ||
            cancelledSearchId !== snapshotRef.current.searchId ||
            !applyStateBarrier(request)
          )
            return;
          update({
            finderState: "cancelled",
            searchId: null,
            error: null,
          });
          return;
        }
        case "matchmaking.matched": {
          const matchId = stringValue(data.matchId);
          const users = stringArray(data.users);
          const createdAt = numberValue(data.createdAt);
          const expiresAt = numberValue(data.expiresAt);
          if (
            !matchId ||
            !users ||
            createdAt === null ||
            expiresAt === null ||
            !authenticatedSubject
          )
            return;
          let activeMatch: ActiveMatch;
          try {
            activeMatch = createActiveMatch(
              { matchId, users, createdAt, expiresAt },
              authenticatedSubject,
            );
          } catch {
            update({
              error: safeError(
                "INVALID_MESSAGE",
                "The matched participant could not be verified.",
              ),
            });
            return;
          }
          applyStateBarrier();
          scheduleMatchExpiry(activeMatch);
          update({
            finderState: "matched",
            searchId: null,
            matchId,
            activeMatch,
            matchedUserSubject: activeMatch.matchedUserSubject,
            matchedUserIds: users,
            error: null,
          });
          return;
        }
        case "matchmaking.expired": {
          const expiredSearchId = stringValue(data.searchId);
          if (
            !expiredSearchId ||
            (snapshotRef.current.searchId &&
              expiredSearchId !== snapshotRef.current.searchId)
          )
            return;
          applyStateBarrier();
          update({
            finderState: "expired",
            searchId: null,
            error: null,
          });
          return;
        }
        case "matchmaking.ended": {
          const endedMatchId = stringValue(data.matchId);
          if (
            !endedMatchId ||
            (snapshotRef.current.matchId &&
              endedMatchId !== snapshotRef.current.matchId)
          )
            return;
          applyStateBarrier();
          if (envelope.requestId) removePending(envelope.requestId);
          update({
            finderState: "idle",
            searchId: null,
            ...clearMatch(),
            error: null,
          });
          return;
        }
        case "matchmaking.state": {
          if (!envelope.requestId) return;
          const request = removePending(envelope.requestId);
          if (!request) return;
          if (request.operation === "acknowledgeMatch") return;
          if (request.operation !== "sync" || !applyStateBarrier(request)) {
            return;
          }
          const state = stringValue(data.state);
          if (state === "WAITING") {
            const searchId = stringValue(data.searchId);
            if (!searchId) return;
            update({
              finderState: "searching",
              searchId,
              ...clearMatch(),
              error: null,
            });
          } else if (state === "MATCHED") {
            const matchId = stringValue(data.matchId);
            if (!matchId) return;
            const retainedMatch =
              snapshotRef.current.activeMatch?.matchId === matchId
                ? snapshotRef.current.activeMatch
                : null;
            if (retainedMatch) scheduleMatchExpiry(retainedMatch);
            else clearMatchExpiry();
            update({
              finderState: "matched",
              searchId: null,
              matchId,
              activeMatch: retainedMatch,
              matchedUserSubject: retainedMatch?.matchedUserSubject ?? null,
              matchedUserIds: retainedMatch?.participantSubjects ?? [],
              error: null,
            });
          } else if (state === "IDLE") {
            update({
              finderState: "idle",
              searchId: null,
              ...clearMatch(),
              error: null,
            });
          }
          return;
        }
      }
    };

    const connect = async () => {
      if (!current() || connectInFlight || socketRef.current) return;
      connectInFlight = true;
      update({
        finderState: reconnectAttempt > 0 ? "reconnecting" : "connecting",
        connectionStatus: reconnectAttempt > 0 ? "reconnecting" : "connecting",
        isConnected: false,
      });
      ticketController?.abort();
      const controller = new AbortController();
      ticketController = controller;
      try {
        const ticket = await requestMatchmakingTicket(
          matcherAuth,
          controller.signal,
          forceRefreshNextTicket,
        );
        forceRefreshNextTicket = false;
        if (!current()) return;
        const ws = new WebSocket(matchmakingWebSocketUrl(ticket.ticket));
        socketRef.current = ws;
        ws.onmessage = (event) => handleMessage(event, ws);
        ws.onclose = (event) => {
          if (!socketIsCurrent(ws)) return;
          ticketController?.abort();
          ticketController = null;
          socketRef.current = null;
          rejectPending("The matchmaking connection was interrupted.");
          update({
            isConnected: false,
            connectionId: null,
            authorizationExpiresAt: null,
          });
          if (event.code === 4001) forceRefreshNextTicket = true;
          scheduleReconnect();
        };
        ws.onerror = () => {
          // The close event owns reconnect scheduling to avoid duplicate timers.
        };
      } catch (reason) {
        if (!current()) return;
        if (reason instanceof DOMException && reason.name === "AbortError") {
          return;
        }
        update({ error: connectionError(reason) });
        scheduleReconnect();
      } finally {
        connectInFlight = false;
      }
    };

    const scheduleReconnect = () => {
      if (!current() || reconnectTimer) return;
      const base = Math.min(
        MAX_RECONNECT_DELAY_MS,
        1_000 * 2 ** reconnectAttempt,
      );
      reconnectAttempt += 1;
      const jittered = Math.floor(base * (0.75 + Math.random() * 0.5));
      const delay = Math.min(MAX_RECONNECT_DELAY_MS, jittered);
      update({
        finderState: "reconnecting",
        connectionStatus: "reconnecting",
        isConnected: false,
        connectionId: null,
        authorizationExpiresAt: null,
      });
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        void connect();
      }, delay);
    };

    transportRef.current = {
      send,
      presence(userIds) {
        const unique = [...new Set(userIds)];
        if (
          unique.length === 0 ||
          unique.length > 100 ||
          unique.some((userId) => !userId)
        ) {
          return Promise.reject(
            new Error("Presence requires between 1 and 100 user IDs."),
          );
        }
        return new Promise<Record<string, boolean>>((resolve, reject) => {
          send("presence.get", { userIds: unique }, "presence", false, {
            resolvePresence: resolve,
            reject,
          });
        });
      },
    };

    if (isAuthenticated) {
      queueMicrotask(() => void connect());
    } else {
      queueMicrotask(() => {
        if (current()) {
          snapshotRef.current = freshSnapshot();
          setSnapshot(snapshotRef.current);
        }
      });
    }

    return () => {
      stopped = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearMatchExpiry();
      ticketController?.abort();
      rejectPending("Matchmaking disconnected.");
      const ws = socketRef.current;
      socketRef.current = null;
      if (ws) {
        ws.onclose = null;
        ws.onmessage = null;
        ws.onerror = null;
        if (
          ws.readyState === WebSocket.OPEN ||
          ws.readyState === WebSocket.CONNECTING
        ) {
          ws.close(1000, "matchmaking stopped");
        }
      }
      transportRef.current = null;
    };
  }, [
    authenticatedSubject,
    getAccessToken,
    handleUnauthorized,
    isAuthenticated,
    refreshSession,
  ]);

  const search = useCallback(() => {
    if (
      !["idle", "cancelled", "expired"].includes(
        snapshotRef.current.finderState,
      ) ||
      snapshotRef.current.pendingOperations.includes("search")
    )
      return;
    transportRef.current?.send("matchmaking.search", {}, "search", true);
  }, []);

  const cancel = useCallback(() => {
    const searchId = snapshotRef.current.searchId;
    if (
      snapshotRef.current.finderState !== "searching" ||
      !searchId ||
      snapshotRef.current.pendingOperations.includes("cancel")
    )
      return;
    transportRef.current?.send(
      "matchmaking.cancel",
      { searchId },
      "cancel",
      true,
    );
  }, []);

  const sync = useCallback(() => {
    if (snapshotRef.current.pendingOperations.includes("sync")) return;
    transportRef.current?.send("matchmaking.sync", {}, "sync", true);
  }, []);

  const endMatch = useCallback(() => {
    if (
      snapshotRef.current.finderState !== "matched" ||
      snapshotRef.current.pendingOperations.includes("endMatch")
    )
      return;
    transportRef.current?.send("matchmaking.end", {}, "endMatch", true);
  }, []);

  const acknowledgeMatch = useCallback(() => {
    if (
      snapshotRef.current.finderState !== "matched" ||
      snapshotRef.current.pendingOperations.includes("acknowledgeMatch")
    )
      return;
    transportRef.current?.send("matchmaking.ack", {}, "acknowledgeMatch");
  }, []);

  const getPresence = useCallback((userIds: readonly string[]) => {
    const transport = transportRef.current;
    if (!transport) return Promise.reject(new Error("Matchmaking is offline."));
    return transport.presence(userIds);
  }, []);

  const isOperationPending = useCallback(
    (operation: MatchmakingOperation) =>
      snapshotRef.current.pendingOperations.includes(operation),
    [],
  );

  const value = useMemo<MatchmakingValue>(
    () => ({
      ...snapshot,
      search,
      cancel,
      sync,
      endMatch,
      acknowledgeMatch,
      getPresence,
      isOperationPending,
    }),
    [
      acknowledgeMatch,
      cancel,
      endMatch,
      getPresence,
      isOperationPending,
      search,
      snapshot,
      sync,
    ],
  );

  return (
    <MatchmakingContext.Provider value={value}>
      {children}
    </MatchmakingContext.Provider>
  );
}
