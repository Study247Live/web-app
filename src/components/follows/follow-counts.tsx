"use client";

interface FollowCountsProps {
  followers: number;
  following: number;
  onSelect(relationship: "followers" | "following"): void;
}

export function FollowCounts({
  followers,
  following,
  onSelect,
}: FollowCountsProps) {
  return (
    <div className="mt-5 flex justify-center gap-8">
      <button
        type="button"
        className="text-center"
        onClick={() => onSelect("followers")}
      >
        <span className="block text-lg font-bold">{followers}</span>
        <span className="text-sm text-slate-500">Followers</span>
      </button>
      <button
        type="button"
        className="text-center"
        onClick={() => onSelect("following")}
      >
        <span className="block text-lg font-bold">{following}</span>
        <span className="text-sm text-slate-500">Following</span>
      </button>
    </div>
  );
}
