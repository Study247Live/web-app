"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CircleStop,
  LoaderCircle,
  RefreshCw,
  Search,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useMatchmaking } from "@/hooks/use-matchmaking";
import { getOnlineUserCount, MatcherApiError } from "@/lib/matchmaking/api";
import type { OnlineUserCount } from "@/lib/matchmaking/types";

const stateCopy = {
  idle: "Ready to find another learner.",
  connecting: "Connecting to the finder…",
  searching: "Looking for another learner…",
  matched: "You have been matched.",
  cancelled: "Your search was cancelled.",
  expired: "Your search expired. You can start again.",
  reconnecting: "Reconnecting and recovering your finder state…",
  error: "The finder needs attention.",
} as const;

export function FinderCard() {
  const router = useRouter();
  const matchmaking = useMatchmaking();
  const { getAccessToken, handleUnauthorized, refreshSession } = useAuth();
  const [online, setOnline] = useState<OnlineUserCount | null>(null);
  const [countError, setCountError] = useState<string | null>(null);
  const [countLoading, setCountLoading] = useState(true);

  const requestOnlineCount = useCallback(
    (signal?: AbortSignal) =>
      getOnlineUserCount(
        { getAccessToken, handleUnauthorized, refreshSession },
        signal,
      ),
    [getAccessToken, handleUnauthorized, refreshSession],
  );

  const loadOnlineCount = useCallback(
    async (showLoading = true) => {
      if (showLoading) {
        setCountLoading(true);
        setCountError(null);
      }
      try {
        const result = await requestOnlineCount();
        setCountError(null);
        setOnline(result);
      } catch (reason) {
        setCountError(
          reason instanceof MatcherApiError
            ? reason.message
            : "Online count is temporarily unavailable.",
        );
      } finally {
        setCountLoading(false);
      }
    },
    [requestOnlineCount],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void requestOnlineCount(controller.signal)
      .then((result) => {
        if (!active) return;
        setCountError(null);
        setOnline(result);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        if (reason instanceof DOMException && reason.name === "AbortError") {
          return;
        }
        setCountError(
          reason instanceof MatcherApiError
            ? reason.message
            : "Online count is temporarily unavailable.",
        );
      })
      .finally(() => {
        if (active) setCountLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [requestOnlineCount]);

  const canSearch =
    matchmaking.isConnected &&
    ["idle", "cancelled", "expired"].includes(matchmaking.finderState);
  const searching = matchmaking.finderState === "searching";
  const matched = matchmaking.finderState === "matched";

  useEffect(() => {
    if (matched && matchmaking.matchId) router.replace("/room/");
  }, [matched, matchmaking.matchId, router]);

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-200 p-6 dark:border-slate-800">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                <Users className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-xl font-bold">Study partner finder</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {stateCopy[matchmaking.finderState]}
                </p>
              </div>
            </div>
          </div>
          <div
            className="inline-flex items-center gap-2 self-start rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold dark:bg-slate-800"
            role="status"
          >
            {matchmaking.isConnected ? (
              <Wifi className="size-4 text-emerald-600" aria-hidden="true" />
            ) : matchmaking.connectionStatus === "connecting" ||
              matchmaking.connectionStatus === "reconnecting" ? (
              <LoaderCircle
                className="size-4 animate-spin text-indigo-600"
                aria-hidden="true"
              />
            ) : (
              <WifiOff className="size-4 text-slate-500" aria-hidden="true" />
            )}
            <span className="capitalize">{matchmaking.connectionStatus}</span>
          </div>
        </div>
      </div>

      <div className="p-6">
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/70">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {countLoading
              ? "Checking who is online…"
              : online
                ? `${online.onlineUsers} ${online.onlineUsers === 1 ? "learner" : "learners"} online`
                : "Online count unavailable"}
          </span>
          <Button
            className="ml-auto"
            size="sm"
            variant="ghost"
            disabled={countLoading}
            onClick={() => void loadOnlineCount()}
          >
            <RefreshCw
              className={countLoading ? "size-4 animate-spin" : "size-4"}
              aria-hidden="true"
            />
            Refresh
          </Button>
        </div>
        {countError && (
          <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
            {countError}
          </p>
        )}

        {matchmaking.error && (
          <div
            className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200"
            role="alert"
          >
            <p className="font-semibold">{matchmaking.error.code}</p>
            <p className="mt-1">{matchmaking.error.message}</p>
          </div>
        )}

        {searching && matchmaking.searchId && (
          <div className="mt-5 rounded-xl border border-indigo-200 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950/70">
            <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-200">
              Search in progress
            </p>
            <p className="mt-1 text-xs break-all text-indigo-600 dark:text-indigo-300">
              Search ID: {matchmaking.searchId}
            </p>
          </div>
        )}

        {matched && matchmaking.matchId && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/70">
            <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
              Match found
            </p>
            <p className="mt-1 text-xs break-all text-emerald-700 dark:text-emerald-300">
              Match ID: {matchmaking.matchId}
            </p>
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {searching ? (
            <Button
              variant="danger"
              disabled={matchmaking.isOperationPending("cancel")}
              onClick={matchmaking.cancel}
            >
              <CircleStop className="size-4" aria-hidden="true" />
              {matchmaking.isOperationPending("cancel")
                ? "Cancelling…"
                : "Cancel search"}
            </Button>
          ) : matched ? (
            <>
              <Button
                variant="danger"
                disabled={matchmaking.isOperationPending("endMatch")}
                onClick={matchmaking.endMatch}
              >
                <CircleStop className="size-4" aria-hidden="true" />
                {matchmaking.isOperationPending("endMatch")
                  ? "Ending…"
                  : "End match"}
              </Button>
              <Button
                variant="secondary"
                disabled={matchmaking.isOperationPending("acknowledgeMatch")}
                onClick={matchmaking.acknowledgeMatch}
              >
                Acknowledge
              </Button>
            </>
          ) : (
            <Button
              disabled={!canSearch || matchmaking.isOperationPending("search")}
              onClick={matchmaking.search}
            >
              <Search className="size-4" aria-hidden="true" />
              {matchmaking.isOperationPending("search")
                ? "Starting…"
                : "Find a study partner"}
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={
              !matchmaking.isConnected || matchmaking.isOperationPending("sync")
            }
            onClick={matchmaking.sync}
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            Recover state
          </Button>
        </div>
      </div>
    </Card>
  );
}
