"use client";

import { useState, type FormEvent } from "react";
import { ExternalLink, UserRound } from "lucide-react";
import { FollowCounts } from "@/components/follows/follow-counts";
import { FollowList } from "@/components/follows/follow-list";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/form-controls";
import { useApiClient } from "@/hooks/use-api-client";
import { useAuth } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api/client";
import { updateMe } from "@/lib/api/users";
import { useApplicationUser } from "@/providers/application-provider";

export default function ProfilePage() {
  const client = useApiClient();
  const auth = useAuth();
  const { user, setUser } = useApplicationUser();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [followList, setFollowList] = useState<
    "followers" | "following" | null
  >(null);
  const fullName =
    `${user.first_name} ${user.last_name}`.trim() ||
    auth.user?.fullName ||
    user.email;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const firstName = String(form.get("first_name") ?? "").trim();
      const lastName = String(form.get("last_name") ?? "").trim();
      const qualifications = String(form.get("qualifications") ?? "").trim();
      const changes: {
        first_name?: string;
        last_name?: string;
        qualifications?: string;
      } = {};
      if (firstName !== user.first_name) changes.first_name = firstName;
      if (lastName !== user.last_name) changes.last_name = lastName;
      if (
        user.teacher_profile &&
        qualifications !== (user.teacher_profile.qualifications ?? "")
      ) {
        changes.qualifications = qualifications;
      }
      if (Object.keys(changes).length === 0) {
        setMessage("Your profile is already up to date.");
        return;
      }
      const updated = await updateMe(client, changes);
      setUser(updated);
      setMessage("Profile saved successfully.");
    } catch (reason) {
      setError(
        reason instanceof ApiError
          ? reason.message
          : "Your profile could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
        Profile
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Your profile</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        Review and update your personal information.
      </p>
      <div className="mt-8 grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
        <Card className="p-6 text-center">
          <Avatar name={fullName} className="mx-auto size-20 text-2xl" />
          <h2 className="mt-4 text-xl font-bold">{fullName}</h2>
          <p className="mt-1 text-sm text-slate-500">{user.email}</p>
          <FollowCounts
            followers={user.followers_count}
            following={user.following_count}
            onSelect={setFollowList}
          />
          <div className="mt-5 rounded-xl bg-slate-50 p-3 text-left text-sm dark:bg-slate-800">
            <p className="text-xs font-semibold text-slate-500 uppercase">
              Account status
            </p>
            <p className="mt-1 capitalize">{user.status.toLowerCase()}</p>
          </div>
          <Button
            className="mt-6 w-full"
            variant="secondary"
            onClick={() => void auth.manageAccount()}
          >
            Manage account <ExternalLink className="size-4" />
          </Button>
        </Card>
        <Card className="p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <UserRound className="size-5 text-indigo-600" />
            <h2 className="text-lg font-bold">Personal information</h2>
          </div>
          {message && (
            <p
              className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200"
              role="status"
            >
              {message}
            </p>
          )}
          {error && (
            <p
              className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200"
              role="alert"
            >
              {error}
            </p>
          )}
          <form className="mt-6 grid gap-5" onSubmit={submit}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Label>
                First name
                <Input
                  name="first_name"
                  defaultValue={user.first_name}
                  minLength={1}
                  maxLength={100}
                  required
                />
              </Label>
              <Label>
                Last name
                <Input
                  name="last_name"
                  defaultValue={user.last_name}
                  minLength={1}
                  maxLength={100}
                  required
                />
              </Label>
            </div>
            {user.teacher_profile && (
              <Label>
                Qualifications
                <Textarea
                  name="qualifications"
                  defaultValue={user.teacher_profile.qualifications ?? ""}
                  maxLength={2000}
                />
              </Label>
            )}
            <Button className="justify-self-start" disabled={saving}>
              {saving ? "Saving…" : "Save profile"}
            </Button>
          </form>
        </Card>
      </div>
      {followList && (
        <FollowList
          userId={user.id}
          relationship={followList}
          onClose={() => setFollowList(null)}
        />
      )}
    </div>
  );
}
