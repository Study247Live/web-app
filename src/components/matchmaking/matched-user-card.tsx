"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ExternalLink, UserMinus, UserPlus } from "lucide-react";
import { FollowCounts } from "@/components/follows/follow-counts";
import { FollowList } from "@/components/follows/follow-list";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useApiClient } from "@/hooks/use-api-client";
import { ApiError } from "@/lib/api/client";
import type { PublicUserProfile } from "@/lib/api/types";
import {
  followUser,
  getFollowStatus,
  getUserProfile,
  resolveUserBySubject,
  unfollowUser,
} from "@/lib/api/users";
import type { ActiveMatch } from "@/lib/matchmaking/types";

export function MatchedUserCard({ match }: { match: ActiveMatch }) {
  const client = useApiClient();
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [followList, setFollowList] = useState<
    "followers" | "following" | null
  >(null);

  const loadProfile = useCallback(
    async (signal?: AbortSignal) => {
      const resolved = await resolveUserBySubject(
        client,
        match.matchedUserSubject,
        signal,
      );
      const [freshProfile, status] = await Promise.all([
        getUserProfile(client, resolved.id, signal),
        getFollowStatus(client, resolved.id, signal),
      ]);
      return {
        ...freshProfile,
        is_following: status.is_following,
        is_followed_by: status.is_followed_by,
      };
    },
    [client, match.matchedUserSubject],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void loadProfile(controller.signal)
      .then((nextProfile) => {
        if (active) setProfile(nextProfile);
      })
      .catch((reason: unknown) => {
        if (
          !active ||
          (reason instanceof DOMException && reason.name === "AbortError")
        )
          return;
        setError(
          reason instanceof ApiError
            ? reason.message
            : "Your matched learner's profile could not be loaded.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [loadProfile, reloadVersion]);

  async function changeFollowState() {
    if (!profile || updating) return;
    setUpdating(true);
    setError(null);
    try {
      if (profile.is_following) await unfollowUser(client, profile.id);
      else await followUser(client, profile.id);
      setProfile(await loadProfile());
    } catch (reason) {
      setError(
        reason instanceof ApiError
          ? reason.message
          : "The follow relationship could not be updated.",
      );
    } finally {
      setUpdating(false);
    }
  }

  if (loading) {
    return (
      <div
        className="mt-5 rounded-xl border border-emerald-200 p-5 text-sm text-slate-500"
        role="status"
      >
        Loading your matched learner&apos;s profile…
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/50">
        <p className="text-sm text-amber-800 dark:text-amber-200" role="alert">
          {error ?? "The matched profile is not available yet."}
        </p>
        <Button
          className="mt-3"
          size="sm"
          variant="secondary"
          onClick={() => {
            setLoading(true);
            setError(null);
            setReloadVersion((version) => version + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950/60">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Avatar name={profile.display_name} className="size-14 text-lg" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wide text-emerald-700 uppercase dark:text-emerald-300">
            Your study match
          </p>
          <h3 className="truncate text-lg font-bold">{profile.display_name}</h3>
          {profile.is_followed_by && (
            <p className="text-xs text-slate-500">Follows you</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={updating} onClick={() => void changeFollowState()}>
            {profile.is_following ? (
              <UserMinus className="size-4" />
            ) : (
              <UserPlus className="size-4" />
            )}
            {updating
              ? "Updating…"
              : profile.is_following
                ? "Unfollow"
                : "Follow"}
          </Button>
          <Button asChild variant="secondary">
            <Link href={`/users/?id=${encodeURIComponent(profile.id)}`}>
              View profile <ExternalLink className="size-4" />
            </Link>
          </Button>
        </div>
      </div>
      <FollowCounts
        followers={profile.followers_count}
        following={profile.following_count}
        onSelect={setFollowList}
      />
      {error && (
        <p
          className="mt-3 text-sm text-rose-700 dark:text-rose-300"
          role="alert"
        >
          {error}
        </p>
      )}
      {followList && (
        <FollowList
          userId={profile.id}
          relationship={followList}
          onClose={() => setFollowList(null)}
        />
      )}
    </div>
  );
}
