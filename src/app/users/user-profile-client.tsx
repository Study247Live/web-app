"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FollowCounts } from "@/components/follows/follow-counts";
import { FollowList } from "@/components/follows/follow-list";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApiClient } from "@/hooks/use-api-client";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api/client";
import type { PublicUserProfile, User } from "@/lib/api/types";
import {
  followUser,
  getMe,
  getUserProfile,
  unfollowUser,
} from "@/lib/api/users";

export function UserProfileClient() {
  const searchParams = useSearchParams();
  const userId = searchParams.get("id") ?? "";
  const client = useApiClient();
  const auth = useAuth();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [loadedUserId, setLoadedUserId] = useState("");
  const [list, setList] = useState<"followers" | "following" | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth.isInitialized || !userId) return;
    const controller = new AbortController();
    let active = true;

    const currentUserRequest = auth.isAuthenticated
      ? getMe(client, controller.signal).catch(() => null)
      : Promise.resolve(null);

    void Promise.all([
      getUserProfile(client, userId, controller.signal),
      currentUserRequest,
    ])
      .then(([loadedProfile, loadedCurrentUser]) => {
        if (!active) return;
        setProfile(loadedProfile);
        setCurrentUser(loadedCurrentUser);
        setList(null);
        setError(null);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        if (reason instanceof DOMException && reason.name === "AbortError") {
          return;
        }
        setProfile(null);
        setError(
          reason instanceof ApiError
            ? reason.message
            : "This user profile could not be loaded.",
        );
      })
      .finally(() => {
        if (!active) return;
        setLoadedUserId(userId);
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [auth.isAuthenticated, auth.isInitialized, client, userId]);

  async function toggleFollow() {
    if (!profile || !currentUser || pending || profile.id === currentUser.id) {
      return;
    }
    const previousProfile = profile;
    const previousCurrentUser = currentUser;
    const nextFollowing = profile.is_following !== true;

    setPending(true);
    setError(null);
    setProfile({
      ...profile,
      is_following: nextFollowing,
      followers_count: Math.max(
        0,
        profile.followers_count + (nextFollowing ? 1 : -1),
      ),
    });
    setCurrentUser({
      ...currentUser,
      following_count: Math.max(
        0,
        currentUser.following_count + (nextFollowing ? 1 : -1),
      ),
    });

    try {
      const status = nextFollowing
        ? await followUser(client, profile.id)
        : await unfollowUser(client, profile.id);
      setProfile((current) =>
        current
          ? {
              ...current,
              is_following: status.is_following,
              is_followed_by: status.is_followed_by,
            }
          : current,
      );

      // Refresh both profiles so backend counts remain authoritative after the
      // idempotent mutation. Confirmed optimistic state remains if either read
      // is temporarily unavailable.
      const [profileResult, currentUserResult] = await Promise.allSettled([
        getUserProfile(client, profile.id),
        getMe(client),
      ]);
      if (profileResult.status === "fulfilled") {
        setProfile(profileResult.value);
      }
      if (currentUserResult.status === "fulfilled") {
        setCurrentUser(currentUserResult.value);
      }
    } catch (reason) {
      setProfile(previousProfile);
      setCurrentUser(previousCurrentUser);
      setError(
        reason instanceof ApiError
          ? reason.message
          : "The follow status could not be updated.",
      );
    } finally {
      setPending(false);
    }
  }

  if (!userId) {
    return (
      <Card className="p-8 text-center">
        <h1 className="text-2xl font-bold">Profile unavailable</h1>
        <p className="mt-3 text-sm text-slate-500" role="alert">
          A user ID is required.
        </p>
      </Card>
    );
  }

  if (!auth.isInitialized || loading || loadedUserId !== userId) {
    return <p role="status">Loading profile…</p>;
  }

  if (!profile) {
    return (
      <Card className="p-8 text-center">
        <h1 className="text-2xl font-bold">Profile unavailable</h1>
        <p className="mt-3 text-sm text-slate-500" role="alert">
          {error ?? "The API did not return a user profile."}
        </p>
      </Card>
    );
  }

  const isOwnProfile = currentUser?.id === profile.id;

  return (
    <div>
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
        Community profile
      </p>
      <Card className="mt-4 p-8 text-center">
        <Avatar
          name={profile.display_name}
          className="mx-auto size-24 text-2xl"
        />
        <h1 className="mt-4 text-3xl font-bold">{profile.display_name}</h1>
        <FollowCounts
          followers={profile.followers_count}
          following={profile.following_count}
          onSelect={setList}
        />
        {!isOwnProfile && auth.isAuthenticated && currentUser && (
          <Button
            className="mt-6 min-w-32"
            variant={profile.is_following ? "secondary" : "primary"}
            disabled={pending}
            onClick={() => void toggleFollow()}
          >
            {pending
              ? "Updating…"
              : profile.is_following
                ? "Following"
                : "Follow"}
          </Button>
        )}
        {!auth.isAuthenticated && (
          <Button asChild className="mt-6">
            <Link
              href={`/login/?returnTo=${encodeURIComponent(`/users/?id=${profile.id}`)}`}
            >
              Sign in to follow
            </Link>
          </Button>
        )}
        {profile.is_followed_by === true && !isOwnProfile && (
          <p className="mt-3 text-xs font-medium text-slate-500">Follows you</p>
        )}
        {error && (
          <p className="mt-4 text-sm text-rose-600" role="alert">
            {error}
          </p>
        )}
      </Card>
      {list && (
        <FollowList
          userId={profile.id}
          relationship={list}
          onClose={() => setList(null)}
        />
      )}
    </div>
  );
}
