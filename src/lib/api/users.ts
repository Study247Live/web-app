import type { ApiClient } from "@/lib/api/client";
import type { User } from "@/lib/api/types";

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
