import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import { getLiveKitCredentials } from "@/lib/api/livekit";

describe("LiveKit credential API", () => {
  it("requests credentials through the authenticated API client", async () => {
    const response = {
      server_url: "ws://localhost:7880",
      participant_token: "private-token",
      room_name: "opaque-room",
      expires_at: "2026-12-21T12:10:00Z",
    };
    const client = vi.fn(() => Promise.resolve(response)) as ApiClient;

    await expect(getLiveKitCredentials(client, "match/id")).resolves.toEqual(
      response,
    );
    expect(client).toHaveBeenCalledWith(
      "/matches/match%2Fid/livekit-credentials",
      { method: "POST", signal: undefined },
    );
  });

  it("rejects non-WebSocket media URLs", async () => {
    const client = vi.fn(() =>
      Promise.resolve({
        server_url: "https://media.study247live.com",
        participant_token: "private-token",
        room_name: "opaque-room",
        expires_at: "2026-12-21T12:10:00Z",
      }),
    ) as ApiClient;
    await expect(getLiveKitCredentials(client, "match-1")).rejects.toThrow(
      "invalid URL",
    );
  });
});
