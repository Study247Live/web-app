"use client";

import Link from "next/link";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { currentReturnPath } from "@/lib/auth/redirects";

export function AuthGuard({ children }: { children: ReactNode }) {
  const auth = useAuth();
  if (auth.isLoading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        role="status"
      >
        <LoaderCircle className="size-8 animate-spin text-indigo-600" />
        <span className="sr-only">Restoring your session</span>
      </div>
    );
  }
  if (!auth.isAuthenticated) {
    const returnTo = currentReturnPath();
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <Card className="max-w-md p-8 text-center">
          <LockKeyhole className="mx-auto size-10 text-indigo-600" />
          <h1 className="mt-5 text-2xl font-bold">Sign in to continue</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-400">
            This area belongs to your private study247live workspace.
          </p>
          {auth.status === "session-expired" && (
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
              Your session expired. Sign in again to continue.
            </p>
          )}
          {auth.error && (
            <p
              role="alert"
              className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200"
            >
              {auth.error}
            </p>
          )}
          <Button asChild className="mt-6 w-full">
            <Link href={`/login/?returnTo=${encodeURIComponent(returnTo)}`}>
              Sign in
            </Link>
          </Button>
          <Button asChild className="mt-2 w-full" variant="ghost">
            <Link href="/">Return home</Link>
          </Button>
        </Card>
      </main>
    );
  }
  return children;
}
