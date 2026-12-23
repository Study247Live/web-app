"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ControlBar,
  LayoutContextProvider,
  ParticipantTile,
  RoomContext,
  RoomAudioRenderer,
  useTracks,
} from "@livekit/components-react";
import { DisconnectReason, Room, RoomEvent, Track } from "livekit-client";
import { LoaderCircle, Radio, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApiClient } from "@/hooks/use-api-client";
import { ApiError } from "@/lib/api/client";
import {
  getLiveKitCredentials,
  type LiveKitCredentials,
} from "@/lib/api/livekit";

type MediaStatus =
  | "authorizing"
  | "ready"
  | "requesting-permission"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "left"
  | "error";

const MAX_AUTOMATIC_RECONNECTS = 4;

interface MediaSession {
  credentials: LiveKitCredentials;
  room: Room;
}

function safeMediaError(reason: unknown): string {
  const message = reason instanceof Error ? reason.message : "";
  const normalized = message.toLowerCase();
  if (normalized.includes("unauthorized") || normalized.includes("token")) {
    return "The media server rejected the room credential.";
  }
  if (
    normalized.includes("signal") ||
    normalized.includes("websocket") ||
    normalized.includes("network")
  ) {
    return "The secure connection to the media server could not be established.";
  }
  return message.slice(0, 240) || "The media connection failed.";
}

function PortraitStage({ matchedName }: { matchedName: string }) {
  const tracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
  ]);

  return (
    <div className="grid min-h-[28rem] grid-cols-1 gap-3 md:grid-cols-2">
      {tracks.map((trackRef) => (
        <div
          key={trackRef.participant.identity}
          className="relative min-h-80 overflow-hidden rounded-3xl bg-slate-950 shadow-inner [&_.lk-participant-metadata]:hidden [&_.lk-participant-tile]:h-full [&_.lk-participant-tile]:border-0 [&_video]:h-full [&_video]:object-cover"
        >
          <ParticipantTile
            trackRef={trackRef}
            disableSpeakingIndicator={false}
          />
          <div className="pointer-events-none absolute right-4 bottom-4 left-4 flex items-center justify-between rounded-full bg-slate-950/70 px-4 py-2 text-sm font-semibold text-white backdrop-blur">
            <span>{trackRef.participant.isLocal ? "You" : matchedName}</span>
            <span
              className="size-2 rounded-full bg-emerald-400"
              aria-label="Connected"
            />
          </div>
        </div>
      ))}
      {tracks.length < 2 && (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-slate-100 p-8 text-center dark:border-slate-700 dark:bg-slate-800">
          <LoaderCircle
            className="size-8 animate-spin text-indigo-600"
            aria-hidden="true"
          />
          <p className="mt-4 font-semibold">Waiting for {matchedName}</p>
          <p className="mt-1 text-sm text-slate-500">
            They will appear here when their media session connects.
          </p>
        </div>
      )}
    </div>
  );
}

export function MatchCall({
  matchId,
  matchedName,
}: {
  matchId: string;
  matchedName: string;
}) {
  const client = useApiClient();
  const [session, setSession] = useState<MediaSession | null>(null);
  const [status, setStatus] = useState<MediaStatus>("authorizing");
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [joinRequested, setJoinRequested] = useState(false);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const automaticRetriesRef = useRef(0);
  const restartingRef = useRef(false);
  const enableMediaRef = useRef(true);
  const joinRequestedRef = useRef(false);

  const beginReconnect = useCallback((resetAttempts: boolean) => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    retryTimerRef.current = null;
    if (resetAttempts) automaticRetriesRef.current = 0;
    restartingRef.current = true;
    joinRequestedRef.current = true;
    setSession(null);
    setJoinRequested(true);
    setError(null);
    setStatus("authorizing");
    setAttempt((value) => value + 1);
  }, []);

  const scheduleReconnect = useCallback(
    (message: string) => {
      if (retryTimerRef.current) return;
      if (automaticRetriesRef.current >= MAX_AUTOMATIC_RECONNECTS) {
        setStatus("error");
        setError(`${message} Use Reconnect now to try again.`);
        return;
      }
      const delay = Math.min(30_000, 2_000 * 2 ** automaticRetriesRef.current);
      automaticRetriesRef.current += 1;
      setStatus("reconnecting");
      setError(`${message} Retrying in ${Math.ceil(delay / 1_000)} seconds…`);
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        beginReconnect(false);
      }, delay);
    },
    [beginReconnect],
  );

  useEffect(
    () => () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void getLiveKitCredentials(client, matchId, controller.signal)
      .then((result) => {
        if (!active) return;
        restartingRef.current = false;
        setSession({
          credentials: result,
          room: new Room({ adaptiveStream: true, dynacast: true }),
        });
        setStatus(joinRequestedRef.current ? "connecting" : "ready");
      })
      .catch((reason: unknown) => {
        if (
          !active ||
          (reason instanceof DOMException && reason.name === "AbortError")
        )
          return;
        const message =
          reason instanceof ApiError
            ? reason.message
            : safeMediaError(reason) ||
              "The private media room could not be authorized.";
        if (
          reason instanceof ApiError &&
          (reason.status === 0 || reason.status === 429 || reason.status >= 500)
        ) {
          scheduleReconnect(message);
        } else {
          setStatus("error");
          setError(message);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt, client, matchId, scheduleReconnect]);

  useEffect(() => {
    if (!session || !joinRequested) return;
    const { credentials, room } = session;
    let active = true;

    const handleReconnecting = () => {
      if (!active || restartingRef.current) return;
      setStatus("reconnecting");
      setError("The media transport was interrupted. LiveKit is reconnecting…");
    };
    const handleReconnected = () => {
      if (!active) return;
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
      automaticRetriesRef.current = 0;
      setStatus("connected");
      setError(null);
    };
    const handleDisconnected = (reason?: DisconnectReason) => {
      if (!active || restartingRef.current) return;
      if (reason === DisconnectReason.CLIENT_INITIATED) {
        setStatus("left");
        setError(null);
        return;
      }
      scheduleReconnect("The media connection was interrupted.");
    };

    room.on(RoomEvent.Reconnecting, handleReconnecting);
    room.on(RoomEvent.Reconnected, handleReconnected);
    room.on(RoomEvent.Disconnected, handleDisconnected);

    void (async () => {
      await room.connect(
        credentials.server_url,
        credentials.participant_token,
        { autoSubscribe: true },
      );
      let permissionError = false;
      if (enableMediaRef.current) {
        const results = await Promise.allSettled([
          room.localParticipant.setMicrophoneEnabled(true),
          room.localParticipant.setCameraEnabled(true),
        ]);
        permissionError = results.some(
          (result) => result.status === "rejected",
        );
      }
      if (active) {
        if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
        automaticRetriesRef.current = 0;
        setStatus("connected");
        setError(
          permissionError
            ? "The room connected, but camera or microphone permission was not granted. Use the media controls to try again."
            : null,
        );
      }
    })().catch((reason: unknown) => {
      if (!active || restartingRef.current) return;
      scheduleReconnect(safeMediaError(reason));
    });

    return () => {
      active = false;
      room.off(RoomEvent.Reconnecting, handleReconnecting);
      room.off(RoomEvent.Reconnected, handleReconnected);
      room.off(RoomEvent.Disconnected, handleDisconnected);
      void room.disconnect();
    };
  }, [joinRequested, scheduleReconnect, session]);

  async function joinRoom(enableMedia: boolean) {
    enableMediaRef.current = enableMedia;
    setError(null);
    if (enableMedia) {
      setStatus("requesting-permission");
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Media devices are unavailable in this browser.");
        }
        const permissionStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: true,
        });
        for (const track of permissionStream.getTracks()) track.stop();
      } catch {
        setStatus("ready");
        setError(
          "Camera and microphone permission was not granted. Allow access in your browser's site settings, or join without media.",
        );
        return;
      }
    }
    joinRequestedRef.current = true;
    setStatus("connecting");
    setJoinRequested(true);
  }

  if (!session) {
    return (
      <div className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 dark:border-indigo-900 dark:bg-indigo-950/40">
        <div className="flex items-center gap-3">
          {status === "error" ? (
            <Radio className="size-5 text-rose-600" />
          ) : (
            <LoaderCircle className="size-5 animate-spin text-indigo-600" />
          )}
          <p className="font-semibold">
            {status === "error"
              ? "Media room unavailable"
              : status === "reconnecting"
                ? "Reconnecting to your private media room…"
                : "Preparing your private media room…"}
          </p>
        </div>
        {error && (
          <p
            className="mt-2 text-sm text-rose-700 dark:text-rose-300"
            role="alert"
          >
            {error}
          </p>
        )}
        {(status === "error" || status === "reconnecting") && (
          <Button
            className="mt-4"
            size="sm"
            variant="secondary"
            onClick={() => beginReconnect(true)}
          >
            <RefreshCw className="size-4" /> Reconnect now
          </Button>
        )}
      </div>
    );
  }

  if (!joinRequested) {
    return (
      <section
        className="mt-5 overflow-hidden rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-6 shadow-xl dark:border-indigo-900 dark:from-indigo-950 dark:via-slate-900 dark:to-violet-950"
        aria-label="Join private study room"
      >
        <div className="mx-auto max-w-xl text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/25">
            <Radio className="size-7" aria-hidden="true" />
          </div>
          <h2 className="mt-5 text-2xl font-bold">
            Your private study room is ready
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Join with media to let your browser request camera and microphone
            permission. Nothing is enabled before you choose.
          </p>
          {error && (
            <p
              className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200"
              role="alert"
            >
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button
              size="lg"
              disabled={status === "requesting-permission"}
              onClick={() => void joinRoom(true)}
            >
              {status === "requesting-permission"
                ? "Waiting for permission…"
                : "Join with camera & microphone"}
            </Button>
            <Button
              size="lg"
              variant="secondary"
              disabled={status === "requesting-permission"}
              onClick={() => void joinRoom(false)}
            >
              Join without media
            </Button>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            If permission was previously blocked, allow camera and microphone
            from your browser&apos;s site settings.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      className="mt-5 overflow-hidden rounded-3xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      aria-label="Study partner call"
    >
      <div className="flex flex-wrap items-center gap-3 px-3 py-3">
        <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-bold">Private study room</h3>
          <p className="text-xs text-slate-500">
            Camera and microphone remain off until you enable them.
          </p>
        </div>
        <span
          className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize dark:bg-slate-800"
          role="status"
        >
          {status}
        </span>
      </div>
      {(status === "left" ||
        status === "error" ||
        status === "reconnecting") && (
        <div className="mb-3 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900 dark:bg-amber-950/50">
          <div>
            <p className="font-semibold text-amber-900 dark:text-amber-100">
              {status === "left"
                ? "You left the media room"
                : "Media connection interrupted"}
            </p>
            <p
              className="mt-1 text-sm text-amber-800 dark:text-amber-200"
              role="alert"
            >
              {error ?? "Your match remains active and you can rejoin."}
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => beginReconnect(true)}
          >
            <RefreshCw className="size-4" /> Reconnect now
          </Button>
        </div>
      )}
      <div
        key={`${session.credentials.room_name}-${attempt}`}
        data-testid="livekit-room"
        data-lk-theme="default"
        className="lk-room-container !block !h-auto !bg-transparent"
      >
        <RoomContext.Provider value={session.room}>
          <LayoutContextProvider>
            <PortraitStage matchedName={matchedName} />
            <RoomAudioRenderer />
            <div className="mt-3 rounded-2xl bg-slate-950 p-2 [&_.lk-button]:rounded-xl">
              <ControlBar
                variation="minimal"
                saveUserChoices={false}
                controls={{
                  microphone: true,
                  camera: true,
                  screenShare: false,
                  chat: false,
                  settings: true,
                  leave: true,
                }}
              />
            </div>
          </LayoutContextProvider>
        </RoomContext.Provider>
      </div>
    </section>
  );
}
