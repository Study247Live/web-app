"use client";

import { useState } from "react";
import { FollowCounts } from "@/components/follows/follow-counts";
import { FollowList } from "@/components/follows/follow-list";
import { Card } from "@/components/ui/card";
import { useApplicationUser } from "@/providers/application-provider";

export function CurrentUserNetwork() {
  const { user } = useApplicationUser();
  const [followList, setFollowList] = useState<
    "followers" | "following" | null
  >(null);

  return (
    <Card className="p-6">
      <h2 className="text-lg font-bold">Your study network</h2>
      <p className="mt-1 text-sm text-slate-500">
        Open your followers or the learners you follow.
      </p>
      <FollowCounts
        followers={user.followers_count}
        following={user.following_count}
        onSelect={setFollowList}
      />
      {followList && (
        <FollowList
          userId={user.id}
          relationship={followList}
          onClose={() => setFollowList(null)}
        />
      )}
    </Card>
  );
}
