"use client";

import Link from "next/link";
import { ArrowRight, KeyRound, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApplicationUser } from "@/providers/application-provider";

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
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Card className="p-6">
          <UserRound className="size-8 text-indigo-600" />
          <h2 className="mt-5 text-lg font-bold">Your profile</h2>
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
