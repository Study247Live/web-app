import type { ApiClient } from "@/lib/api/client";
import type {
  FollowStatus,
  FollowUserPage,
  PublicUserProfile,
  User,
} from "@/lib/api/types";

export interface UpdateProfileRequest {
  first_name?: string;
  last_name?: string;
  qualifications?: string;
}

export function getMe(client: ApiClient, signal?: AbortSignal): Promise<User> {
  return client<User>("/users/me", { signal });
}

export function updateMe(
  client: ApiClient,
  body: UpdateProfileRequest,
  signal?: AbortSignal,
): Promise<User> {
  return client<User>("/users/me", { method: "PATCH", body, signal });
}

export function getUserProfile(
  client: ApiClient,
  userId: string,
  signal?: AbortSignal,
): Promise<PublicUserProfile> {
  return client<PublicUserProfile>(`/users/${encodeURIComponent(userId)}`, {
    authentication: "optional",
    signal,
  });
}

export function resolveUserBySubject(
  client: ApiClient,
  subject: string,
  signal?: AbortSignal,
): Promise<PublicUserProfile> {
  return client<PublicUserProfile>("/users/resolve-subject", {
    method: "POST",
    body: { subject },
    signal,
  });
}

export function getFollowStatus(
  client: ApiClient,
  userId: string,
  signal?: AbortSignal,
): Promise<FollowStatus> {
  return client<FollowStatus>(
    `/users/${encodeURIComponent(userId)}/follow-status`,
    { signal },
  );
}

export function followUser(
  client: ApiClient,
  userId: string,
): Promise<FollowStatus> {
  return client<FollowStatus>(`/users/${encodeURIComponent(userId)}/follow`, {
    method: "PUT",
  });
}

export function unfollowUser(
  client: ApiClient,
  userId: string,
): Promise<FollowStatus> {
  return client<FollowStatus>(`/users/${encodeURIComponent(userId)}/follow`, {
    method: "DELETE",
  });
}

export function getFollowUsers(
  client: ApiClient,
  userId: string,
  relationship: "followers" | "following",
  cursor?: string,
  signal?: AbortSignal,
): Promise<FollowUserPage> {
  return client<FollowUserPage>(
    `/users/${encodeURIComponent(userId)}/${relationship}`,
    {
      query: { cursor, limit: 20 },
      signal,
    },
  );
}
