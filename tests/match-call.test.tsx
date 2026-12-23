import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MatchCall } from "@/components/livekit/match-call";
import type { ApiClient } from "@/lib/api/client";

const client = vi.fn();
const roomConnect = vi.hoisted(() => vi.fn());
const enableMicrophone = vi.hoisted(() => vi.fn());
const enableCamera = vi.hoisted(() => vi.fn());
const getUserMedia = vi.hoisted(() => vi.fn());
const stopMediaTrack = vi.hoisted(() => vi.fn());

vi.mock("@/hooks/use-api-client", () => ({
  useApiClient: () => client as ApiClient,
}));

vi.mock("@livekit/components-react", () => ({
  RoomContext: {
    Provider: ({ children }: { children: React.ReactNode }) => children,
  },
  LayoutContextProvider: ({ children }: { children: React.ReactNode }) =>
    children,
  ControlBar: () => <div>Media controls</div>,
  ParticipantTile: () => <div>Participant video</div>,
  RoomAudioRenderer: () => <div>Remote audio</div>,
  useTracks: () => [
    { participant: { identity: "local", isLocal: true } },
    { participant: { identity: "remote", isLocal: false } },
  ],
}));

vi.mock("livekit-client", () => ({
  DisconnectReason: { CLIENT_INITIATED: 1 },
  RoomEvent: {
    Reconnecting: "reconnecting",
    Reconnected: "reconnected",
    Disconnected: "disconnected",
  },
  Track: { Source: { Camera: "camera" } },
  Room: class Room {
    localParticipant = {
      setMicrophoneEnabled: enableMicrophone,
      setCameraEnabled: enableCamera,
    };
    on = vi.fn();
    off = vi.fn();
    connect = roomConnect;
    disconnect = vi.fn(() => Promise.resolve());
  },
}));

describe("MatchCall", () => {
  beforeEach(() => {
    roomConnect.mockReset().mockResolvedValue(undefined);
    enableMicrophone.mockReset().mockResolvedValue(undefined);
    enableCamera.mockReset().mockResolvedValue(undefined);
    stopMediaTrack.mockReset();
    getUserMedia.mockReset().mockResolvedValue({
      getTracks: () => [{ stop: stopMediaTrack }, { stop: stopMediaTrack }],
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    client.mockReset().mockResolvedValue({
      server_url: "ws://localhost:7880",
      participant_token: "secret-livekit-token",
      room_name: "opaque-room",
      expires_at: "2026-12-21T12:10:00Z",
    });
  });

  it("authorizes the active match and renders a two-participant media stage", async () => {
    const user = userEvent.setup();
    render(<MatchCall matchId="match-1" matchedName="Asha Perera" />);

    await user.click(
      await screen.findByRole("button", {
        name: "Join with camera & microphone",
      }),
    );
    expect(await screen.findByTestId("livekit-room")).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByText("Asha Perera")).toBeInTheDocument();
    expect(screen.getAllByText("Participant video")).toHaveLength(2);
    expect(screen.queryByText("secret-livekit-token")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(roomConnect).toHaveBeenCalledOnce();
      expect(enableMicrophone).toHaveBeenCalledWith(true);
      expect(enableCamera).toHaveBeenCalledWith(true);
      expect(getUserMedia).toHaveBeenCalledWith({ audio: true, video: true });
      expect(stopMediaTrack).toHaveBeenCalledTimes(2);
    });
    await waitFor(() =>
      expect(client).toHaveBeenCalledWith(
        "/matches/match-1/livekit-credentials",
        { method: "POST", signal: expect.any(AbortSignal) },
      ),
    );
  });

  it("offers an immediate reconnect and obtains fresh credentials after a connection failure", async () => {
    roomConnect
      .mockRejectedValueOnce(new Error("could not establish signal connection"))
      .mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<MatchCall matchId="match-1" matchedName="Asha Perera" />);
    await user.click(
      await screen.findByRole("button", { name: "Join without media" }),
    );
    await screen.findByTestId("livekit-room");

    expect(
      await screen.findByText("Media connection interrupted"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Retrying in 2 seconds/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reconnect now" }));
    await waitFor(() => expect(client).toHaveBeenCalledTimes(2));
  });
});
