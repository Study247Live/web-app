import type { AuthContextValue } from "@/lib/auth/types";
import { getPublicConfig } from "@/lib/config";
import type {
  MatchmakingTicket,
  OnlineUserCount,
} from "@/lib/matchmaking/types";

type MatcherAuth = Pick<AuthContextValue, "getAccessToken" | "refreshSession"> &
  Pick<Partial<AuthContextValue>, "handleUnauthorized">;

export class MatcherApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "MatcherApiError";
  }
}

function matcherUrl(path: string): URL {
  if (!path.startsWith("/api/v1/") || path.includes("://")) {
    throw new Error("Matcher paths must stay under /api/v1");
  }
  const base = getPublicConfig().matcherUrl;
  const url = new URL(path, base.origin);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send credentials to an untrusted origin");
  }
  return url;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function safeMessage(status: number): string {
  if (status === 401) return "Your matchmaking session is no longer valid.";
  if (status === 429)
    return "Matchmaking is receiving too many requests. Try again shortly.";
  if (status === 503)
    return "Matchmaking is temporarily unavailable. Please try again.";
  return "The matchmaking request could not be completed.";
}

async function authorizedFetch(
  path: string,
  auth: MatcherAuth,
  options: RequestInit = {},
  forceRefresh = false,
): Promise<Response> {
  if (forceRefresh && !(await auth.refreshSession(-1))) {
    auth.handleUnauthorized?.();
    throw new MatcherApiError("Authentication is required.", 401);
  }
  let token = await auth.getAccessToken();
  if (!token) {
    auth.handleUnauthorized?.();
    throw new MatcherApiError("Authentication is required.", 401);
  }

  const headers = new Headers(options.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("Accept", "application/json");

  let response: Response;
  try {
    response = await fetch(matcherUrl(path), { ...options, headers });
    if (response.status === 401 && (await auth.refreshSession(-1))) {
      token = await auth.getAccessToken();
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
        response = await fetch(matcherUrl(path), { ...options, headers });
      }
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new MatcherApiError("Unable to reach the matchmaking service.", 0);
  }

  if (!response.ok) {
    if (response.status === 401) auth.handleUnauthorized?.();
    throw new MatcherApiError(safeMessage(response.status), response.status);
  }
  return response;
}

async function json(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new MatcherApiError(
      "The matchmaking service returned an invalid response.",
      response.status,
    );
  }
}

export async function requestMatchmakingTicket(
  auth: MatcherAuth,
  signal?: AbortSignal,
  forceRefresh = false,
): Promise<MatchmakingTicket> {
  const response = await authorizedFetch(
    "/api/v1/ws-ticket",
    auth,
    { method: "POST", signal },
    forceRefresh,
  );
  const body = await json(response);
  if (
    !isRecord(body) ||
    typeof body.ticket !== "string" ||
    body.ticket.length === 0 ||
    typeof body.expiresAt !== "string"
  ) {
    throw new MatcherApiError(
      "The matchmaking service returned an invalid ticket.",
      response.status,
    );
  }
  return { ticket: body.ticket, expiresAt: body.expiresAt };
}

export async function getOnlineUserCount(
  auth: MatcherAuth,
  signal?: AbortSignal,
): Promise<OnlineUserCount> {
  const response = await authorizedFetch("/api/v1/presence/count", auth, {
    method: "GET",
    signal,
  });
  const body = await json(response);
  if (
    !isRecord(body) ||
    typeof body.onlineUsers !== "number" ||
    !Number.isSafeInteger(body.onlineUsers) ||
    body.onlineUsers < 0 ||
    typeof body.generatedAt !== "string"
  ) {
    throw new MatcherApiError(
      "The matchmaking service returned an invalid presence count.",
      response.status,
    );
  }
  return {
    onlineUsers: body.onlineUsers,
    generatedAt: body.generatedAt,
  };
}

export function matchmakingWebSocketUrl(ticket: string): URL {
  const base = getPublicConfig().matcherUrl;
  const url = new URL("/api/v1/ws", base.origin);
  url.protocol = base.protocol === "https:" ? "wss:" : "ws:";
  url.searchParams.set("ticket", ticket);
  return url;
}
