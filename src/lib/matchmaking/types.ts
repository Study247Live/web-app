export type FinderState =
  | "idle"
  | "connecting"
  | "searching"
  | "matched"
  | "cancelled"
  | "expired"
  | "reconnecting"
  | "error";

export type MatchmakingConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting";

export type MatchmakingErrorCode =
  | "UNAUTHORIZED"
  | "INVALID_MESSAGE"
  | "RATE_LIMITED"
  | "UNKNOWN_EVENT"
  | "CONFLICT"
  | "STALE_SEARCH"
  | "NO_ACTIVE_MATCH"
  | "SERVICE_UNAVAILABLE";

export interface MatchmakingError {
  code: MatchmakingErrorCode;
  message: string;
}

export interface ActiveMatch {
  matchId: string;
  participantSubjects: [string, string];
  matchedUserSubject: string;
  createdAt: number;
  expiresAt: number;
}

export type MatchmakingOperation =
  | "search"
  | "cancel"
  | "sync"
  | "endMatch"
  | "acknowledgeMatch"
  | "presence"
  | "authRefresh";

export interface MatchmakingValue {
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
  isOperationPending(operation: MatchmakingOperation): boolean;
  search(): void;
  cancel(): void;
  sync(): void;
  endMatch(): void;
  acknowledgeMatch(): void;
  getPresence(userIds: readonly string[]): Promise<Record<string, boolean>>;
}

export interface MatchmakingTicket {
  ticket: string;
  expiresAt: string;
}

export interface OnlineUserCount {
  onlineUsers: number;
  generatedAt: string;
}
