import type { ApiClient } from "@/lib/api/client";
import { getPublicConfig } from "@/lib/config";

export interface LiveKitCredentials {
  server_url: string;
  participant_token: string;
  room_name: string;
  expires_at: string;
}

export async function getLiveKitCredentials(
  client: ApiClient,
  matchId: string,
  signal?: AbortSignal,
): Promise<LiveKitCredentials> {
  const credentials = await client<LiveKitCredentials>(
    `/matches/${encodeURIComponent(matchId)}/livekit-credentials`,
    { method: "POST", signal },
  );
  const serverUrl = new URL(credentials.server_url);
  if (!["ws:", "wss:"].includes(serverUrl.protocol)) {
    throw new Error("The media server returned an invalid URL.");
  }
  if (
    typeof window !== "undefined" &&
    window.location.protocol === "https:" &&
    serverUrl.protocol !== "wss:"
  ) {
    throw new Error("Secure pages require a secure media server.");
  }
  if (serverUrl.origin !== getPublicConfig().livekitUrl.origin) {
    throw new Error("The media server is not an approved LiveKit origin.");
  }
  if (
    !credentials.participant_token ||
    !credentials.room_name ||
    !Number.isFinite(Date.parse(credentials.expires_at))
  ) {
    throw new Error("The media server returned invalid credentials.");
  }
  return credentials;
}
