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
        new Response(envelope({ id: "course-1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      createApiClient(auth)("/courses", {
        query: { page: 2, status: "PUBLISHED", omitted: undefined },
      }),
    ).resolves.toEqual({ id: "course-1" });
    expect(fetchMock).toHaveBeenCalledWith(
      new URL(
        "https://api.example.test/api/v1/courses?page=2&status=PUBLISHED",
      ),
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

  it.each([
    [401, "session"],
    [403, "permission"],
  ])("distinguishes HTTP %i errors", async (status, word) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("denied", { status }))),
    );
    await expect(
      createApiClient(auth)("/courses", { method: "POST" }),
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
              errors: [{ field: "title", message: "Required" }],
            }),
            { status: 422 },
          ),
        ),
      ),
    );
    await expect(createApiClient(auth)("/courses")).rejects.toMatchObject({
      status: 422,
      message: "Validation failed",
      errors: [{ field: "title", message: "Required" }],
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
      createApiClient(auth)("/courses", {
        method: "POST",
        body: { title: "Biology" },
      }),
    ).resolves.toEqual({ id: "created" });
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
      createApiClient(auth)("/schedules/id", { method: "DELETE" }),
    ).resolves.toBeUndefined();
  });

  it("returns a safe message for network failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("socket details"))),
    );
    await expect(createApiClient(auth)("/courses")).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining("could not reach"),
    });
  });
});
