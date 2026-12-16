"use client";

import Link from "next/link";
import {
  ArrowRight,
  LayoutDashboard,
  LoaderCircle,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export function HomeActions() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div
        className="mt-9 flex h-12 items-center gap-2 text-sm text-slate-500"
        role="status"
      >
        <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
        <span>Restoring your session</span>
      </div>
    );
  }

  if (isAuthenticated && user) {
    return (
      <div className="mt-9 flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link href="/dashboard/">
            Open dashboard <LayoutDashboard className="size-4" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/profile/">
            View account <UserRound className="size-4" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-9 flex flex-col gap-3 sm:flex-row">
      <Button asChild size="lg">
        <Link href="/register/">
          Create an account <ArrowRight className="size-4" />
        </Link>
      </Button>
      <Button asChild size="lg" variant="secondary">
        <Link href="/login/">Sign in</Link>
      </Button>
    </div>
  );
}
