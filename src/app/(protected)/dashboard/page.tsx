"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  KeyRound,
  Mail,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApplicationUser } from "@/providers/application-provider";

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default function DashboardPage() {
  const { user } = useApplicationUser();
  const name = `${user.first_name} ${user.last_name}`.trim() || user.email;

  return (
    <div>
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
        Dashboard
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">
        Welcome, {name}
      </h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        Your study247live account is ready.
      </p>
      <Card className="mt-8 overflow-hidden">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-start sm:justify-between sm:p-8">
          <div>
            <div className="flex items-center gap-3">
              <UserRound className="size-6 text-indigo-600" />
              <h2 className="text-xl font-bold">Account profile</h2>
            </div>
            <dl className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Full name
                </dt>
                <dd className="mt-1 font-medium">{name}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Email address
                </dt>
                <dd className="mt-1 flex items-center gap-2 font-medium break-all">
                  <Mail className="size-4 shrink-0 text-slate-400" />
                  {user.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Member since
                </dt>
                <dd className="mt-1 font-medium">
                  {formatDate(user.created_at)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Account status
                </dt>
                <dd className="mt-1">
                  <span
                    className={
                      user.status === "ACTIVE"
                        ? "inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : "inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                    }
                  >
                    {user.status === "ACTIVE" ? "Active" : "Suspended"}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
          <Button asChild variant="secondary" className="shrink-0">
            <Link href="/profile/">
              Edit profile <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
      </Card>

      {(user.student_profile || user.teacher_profile) && (
        <section className="mt-8" aria-labelledby="learning-profiles-heading">
          <h2 id="learning-profiles-heading" className="text-xl font-bold">
            Learning profiles
          </h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            {user.student_profile && (
              <Card className="p-6">
                <GraduationCap className="size-8 text-indigo-600" />
                <h3 className="mt-4 text-lg font-bold">Student profile</h3>
                <p className="mt-2 text-sm text-slate-500">Student number</p>
                <p className="mt-1 font-semibold">
                  {user.student_profile.student_number}
                </p>
              </Card>
            )}
            {user.teacher_profile && (
              <Card className="p-6">
                <BookOpen className="size-8 text-indigo-600" />
                <h3 className="mt-4 text-lg font-bold">Teacher profile</h3>
                <dl className="mt-3 space-y-3">
                  <div>
                    <dt className="text-sm text-slate-500">Teacher number</dt>
                    <dd className="mt-1 font-semibold">
                      {user.teacher_profile.teacher_number}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-slate-500">Qualifications</dt>
                    <dd className="mt-1 font-medium">
                      {user.teacher_profile.qualifications || "Not provided"}
                    </dd>
                  </div>
                </dl>
              </Card>
            )}
          </div>
        </section>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Card className="p-6">
          <UserRound className="size-8 text-indigo-600" />
          <h2 className="mt-5 text-lg font-bold">Personal information</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Review your personal information and keep your account details up to
            date.
          </p>
          <Button asChild className="mt-5" variant="secondary">
            <Link href="/profile/">
              View profile <ArrowRight className="size-4" />
            </Link>
          </Button>
        </Card>
        <Card className="p-6">
          <KeyRound className="size-8 text-indigo-600" />
          <h2 className="mt-5 text-lg font-bold">Account security</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Manage your password, multi-factor authentication, and active
            sessions.
          </p>
          <Button asChild className="mt-5" variant="secondary">
            <Link href="/settings/security/">
              Security settings <ArrowRight className="size-4" />
            </Link>
          </Button>
        </Card>
      </div>
    </div>
  );
}
