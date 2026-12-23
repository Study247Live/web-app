import { afterEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "@/lib/api/client";

vi.mock("@/lib/config", () => ({
  getPublicConfig: () => ({ apiUrl: new URL("https://api.example.test") }),
}));

const auth = {
  getAccessToken: vi.fn(() => Promise.resolve("access-token" as string | null)),
  refreshSession: vi.fn(() => Promise.resolve(false)),
  handleUnauthorized: vi.fn(),
};

function envelope<T>(data: T, message = "Success") {
  return JSON.stringify({ success: true, message, data });
}

describe("authenticated API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("adds the API prefix, serializes queries, and unwraps data", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(envelope({ id: "user-1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      createApiClient(auth)("/users/me", {
        query: { include: "profile", omitted: undefined },
      }),
    ).resolves.toEqual({ id: "user-1" });
    expect(fetchMock).toHaveBeenCalledWith(
      new URL("https://api.example.test/api/v1/users/me?include=profile"),
      expect.objectContaining({ headers: expect.any(Headers) }),
    );
    const [, request] = fetchMock.mock.calls[0] as unknown as [
      URL,
      RequestInit,
    ];
    expect((request.headers as Headers).get("Authorization")).toBe(
      "Bearer access-token",
    );
    await expect(
      createApiClient(auth)("https://evil.example/collect"),
    ).rejects.toThrow("root-relative");
  });

  it("allows public requests without attaching an access token", async () => {
    auth.getAccessToken.mockResolvedValueOnce(null);
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        new Response(envelope({ id: "public-user" }), { status: 200 }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createApiClient(auth)("/users/public-user", {
        authentication: "optional",
      }),
    ).resolves.toEqual({ id: "public-user" });

    const calls = fetchMock.mock.calls as unknown as Array<[URL, RequestInit]>;
    const headers = calls[0]?.[1].headers as Headers;
    expect(headers.has("Authorization")).toBe(false);
    expect(auth.handleUnauthorized).not.toHaveBeenCalled();
  });

  it.each([
    [401, "session"],
    [403, "permission"],
  ])("distinguishes HTTP %i errors", async (status, word) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("denied", { status }))),
    );
    await expect(
      createApiClient(auth)("/users/me", { method: "PATCH" }),
    ).rejects.toMatchObject({
      status,
      message: expect.stringContaining(word),
    });
  });

  it("preserves API messages and field errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              success: false,
              message: "Validation failed",
              errors: [{ field: "first_name", message: "Required" }],
            }),
            { status: 422 },
          ),
        ),
      ),
    );
    await expect(createApiClient(auth)("/users/me")).rejects.toMatchObject({
      status: 422,
      message: "Validation failed",
      errors: [{ field: "first_name", message: "Required" }],
    });
  });

  it("retries once after a successful refresh, including mutations", async () => {
    auth.refreshSession.mockResolvedValueOnce(true);
    auth.getAccessToken
      .mockResolvedValueOnce("old-token")
      .mockResolvedValueOnce("new-token");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("expired", { status: 401 }))
      .mockResolvedValueOnce(
        new Response(envelope({ id: "created" }), { status: 201 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      createApiClient(auth)("/users/me", {
        method: "PATCH",
        body: { first_name: "Ada" },
      }),
    ).resolves.toEqual({ id: "created" });
    expect(auth.refreshSession).toHaveBeenCalledWith(-1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondHeaders = (fetchMock.mock.calls[1]?.[1] as RequestInit)
      .headers as Headers;
    expect(secondHeaders.get("Authorization")).toBe("Bearer new-token");
  });

  it("handles a successful 204 without parsing JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))),
    );
    await expect(
      createApiClient(auth)("/users/me/sessions/id", { method: "DELETE" }),
    ).resolves.toBeUndefined();
  });

  it("returns a safe message for network failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("socket details"))),
    );
    await expect(createApiClient(auth)("/users/me")).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining("could not reach"),
    });
  });
});
