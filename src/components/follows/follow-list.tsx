"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useApiClient } from "@/hooks/use-api-client";
import { ApiError } from "@/lib/api/client";
import type { FollowUser } from "@/lib/api/types";
import { getFollowUsers } from "@/lib/api/users";

interface FollowListProps {
  userId: string;
  relationship: "followers" | "following";
  onClose(): void;
}

export function FollowList({ userId, relationship, onClose }: FollowListProps) {
  const client = useApiClient();
  const [items, setItems] = useState<FollowUser[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void getFollowUsers(
      client,
      userId,
      relationship,
      undefined,
      controller.signal,
    )
      .then((page) => {
        if (!active) return;
        setItems(page.items);
        setCursor(page.next_cursor);
        setHasMore(page.has_more);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        if (reason instanceof DOMException && reason.name === "AbortError") {
          return;
        }
        setError(
          reason instanceof ApiError
            ? reason.message
            : `The ${relationship} list could not be loaded.`,
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [client, relationship, userId]);

  async function loadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await getFollowUsers(client, userId, relationship, cursor);
      setItems((current) => [...current, ...page.items]);
      setCursor(page.next_cursor);
      setHasMore(page.has_more);
    } catch (reason) {
      setError(
        reason instanceof ApiError
          ? reason.message
          : `More ${relationship} could not be loaded.`,
      );
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="follow-list-title"
    >
      <div className="max-h-[80vh] w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-xl dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 id="follow-list-title" className="text-lg font-bold capitalize">
            {relationship}
          </h2>
          <Button
            size="icon"
            variant="ghost"
            onClick={onClose}
            aria-label={`Close ${relationship} list`}
          >
            <X className="size-5" />
          </Button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto p-4">
          {loading && (
            <p
              className="py-8 text-center text-sm text-slate-500"
              role="status"
            >
              Loading {relationship}…
            </p>
          )}
          {error && (
            <p
              className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200"
              role="alert"
            >
              {error}
            </p>
          )}
          {!loading && items.length === 0 && !error && (
            <p className="py-8 text-center text-sm text-slate-500">
              No {relationship} yet.
            </p>
          )}
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/users/?id=${encodeURIComponent(item.id)}`}
                  onClick={onClose}
                  className="flex items-center gap-3 rounded-xl p-3 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Avatar name={item.display_name} />
                  <span className="min-w-0 flex-1 truncate font-semibold">
                    {item.display_name}
                  </span>
                  {item.is_following && (
                    <span className="text-xs font-medium text-slate-500">
                      Following
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          {hasMore && (
            <Button
              className="mt-4 w-full"
              variant="secondary"
              disabled={loadingMore}
              onClick={() => void loadMore()}
            >
              {loadingMore ? "Loading…" : "Load more"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
