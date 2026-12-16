"use client";

import { useState, type FormEvent } from "react";
import { ExternalLink, UserRound } from "lucide-react";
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
      const updated = await updateMe(client, {
        first_name: String(form.get("first_name") ?? "").trim(),
        last_name: String(form.get("last_name") ?? "").trim(),
        ...(user.teacher_profile
          ? { qualifications: String(form.get("qualifications") ?? "").trim() }
          : {}),
      });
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
        Your application profile and role-specific identifiers.
      </p>
      <div className="mt-8 grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
        <Card className="p-6 text-center">
          <Avatar name={fullName} className="mx-auto size-20 text-2xl" />
          <h2 className="mt-4 text-xl font-bold">{fullName}</h2>
          <p className="mt-1 text-sm text-slate-500">{user.email}</p>
          <div className="mt-5 space-y-2 text-left text-sm">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <p className="text-xs font-semibold text-slate-500 uppercase">
                Application user ID
              </p>
              <p className="mt-1 break-all">{user.id}</p>
            </div>
            {user.student_profile && (
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Student number
                </p>
                <p className="mt-1">{user.student_profile.student_number}</p>
              </div>
            )}
            {user.teacher_profile && (
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <p className="text-xs font-semibold text-slate-500 uppercase">
                  Teacher number
                </p>
                <p className="mt-1">{user.teacher_profile.teacher_number}</p>
                <p className="mt-1 text-xs break-all text-slate-500">
                  Profile ID: {user.teacher_profile.id}
                </p>
              </div>
            )}
          </div>
          <Button
            className="mt-6 w-full"
            variant="secondary"
            onClick={() => void auth.manageAccount()}
          >
            Manage Keycloak account <ExternalLink className="size-4" />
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
                  rows={6}
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  Leave empty to clear qualifications.
                </span>
              </Label>
            )}
            <Button className="justify-self-start" disabled={saving}>
              {saving ? "Saving…" : "Save profile"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
