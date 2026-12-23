import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "@/lib/api/client";
import {
  followUser,
  getFollowUsers,
  getFollowStatus,
  getUserProfile,
  resolveUserBySubject,
  unfollowUser,
} from "@/lib/api/users";

describe("follower API helpers", () => {
  it("uses the authenticated follower endpoints and cursor query", async () => {
    const client = vi.fn(() => Promise.resolve({})) as ApiClient;

    await getUserProfile(client, "user id");
    await resolveUserBySubject(client, "keycloak subject");
    await followUser(client, "target");
    await unfollowUser(client, "target");
    await getFollowStatus(client, "target");
    await getFollowUsers(client, "target", "followers", "next-page");

    expect(client).toHaveBeenNthCalledWith(1, "/users/user%20id", {
      authentication: "optional",
      signal: undefined,
    });
    expect(client).toHaveBeenNthCalledWith(2, "/users/resolve-subject", {
      method: "POST",
      body: { subject: "keycloak subject" },
      signal: undefined,
    });
    expect(client).toHaveBeenNthCalledWith(3, "/users/target/follow", {
      method: "PUT",
    });
    expect(client).toHaveBeenNthCalledWith(4, "/users/target/follow", {
      method: "DELETE",
    });
    expect(client).toHaveBeenNthCalledWith(5, "/users/target/follow-status", {
      signal: undefined,
    });
    expect(client).toHaveBeenNthCalledWith(6, "/users/target/followers", {
      query: { cursor: "next-page", limit: 20 },
      signal: undefined,
    });
  });
});
