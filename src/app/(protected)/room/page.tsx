"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CircleStop, LoaderCircle, UsersRound } from "lucide-react";
import { MatchCall } from "@/components/livekit/match-call";
import { MatchedUserCard } from "@/components/matchmaking/matched-user-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApiClient } from "@/hooks/use-api-client";
import { useMatchmaking } from "@/hooks/use-matchmaking";
import { resolveUserBySubject } from "@/lib/api/users";

export default function RoomPage() {
  const router = useRouter();
  const client = useApiClient();
  const matchmaking = useMatchmaking();
  const [matchedName, setMatchedName] = useState("Your study partner");

  useEffect(() => {
    const subject = matchmaking.activeMatch?.matchedUserSubject;
    if (!subject) return;
    const controller = new AbortController();
    let active = true;
    void resolveUserBySubject(client, subject, controller.signal)
      .then((profile) => {
        if (active) setMatchedName(profile.display_name);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      controller.abort();
    };
  }, [client, matchmaking.activeMatch?.matchedUserSubject]);

  useEffect(() => {
    if (
      matchmaking.connectionStatus === "connected" &&
      matchmaking.finderState === "idle" &&
      !matchmaking.matchId
    ) {
      router.replace("/finder/");
    }
  }, [
    matchmaking.connectionStatus,
    matchmaking.finderState,
    matchmaking.matchId,
    router,
  ]);

  if (!matchmaking.matchId) {
    return (
      <Card className="p-8 text-center">
        {matchmaking.connectionStatus === "connecting" ||
        matchmaking.connectionStatus === "reconnecting" ? (
          <>
            <LoaderCircle className="mx-auto size-8 animate-spin text-indigo-600" />
            <h1 className="mt-4 text-xl font-bold">Recovering your match…</h1>
            <p className="mt-2 text-sm text-slate-500">
              The room will open when matchmaking synchronization completes.
            </p>
          </>
        ) : (
          <>
            <UsersRound className="mx-auto size-9 text-slate-400" />
            <h1 className="mt-4 text-xl font-bold">No active study room</h1>
            <p className="mt-2 text-sm text-slate-500">
              Find a study partner before joining a private room.
            </p>
            <Button asChild className="mt-5">
              <Link href="/finder/">Find a study partner</Link>
            </Button>
          </>
        )}
      </Card>
    );
  }

  return (
    <div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            Active match
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            Private study room
          </h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            Connect with {matchedName} using camera and microphone.
          </p>
        </div>
        <Button
          variant="danger"
          disabled={matchmaking.isOperationPending("endMatch")}
          onClick={matchmaking.endMatch}
        >
          <CircleStop className="size-4" />
          {matchmaking.isOperationPending("endMatch")
            ? "Ending match…"
            : "End match"}
        </Button>
      </div>

      <MatchCall
        key={matchmaking.matchId}
        matchId={matchmaking.matchId}
        matchedName={matchedName}
      />

      {matchmaking.activeMatch && (
        <div className="mt-6">
          <MatchedUserCard match={matchmaking.activeMatch} />
        </div>
      )}
    </div>
  );
}
