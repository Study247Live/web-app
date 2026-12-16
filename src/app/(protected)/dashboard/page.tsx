"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  GraduationCap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { useApplicationUser } from "@/providers/application-provider";

export default function DashboardPage() {
  const { hasRole } = useAuth();
  const { user } = useApplicationUser();
  const capabilities = [
    ...(hasRole("ADMIN") ? ["Manage courses and enrollment decisions"] : []),
    ...(hasRole("TEACHER")
      ? ["View assigned courses and manage sessions"]
      : []),
    ...(hasRole("STUDENT") ? ["Browse courses and manage enrollments"] : []),
  ];
  return (
    <div>
      <div>
        <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
          Dashboard
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">
          Welcome, {user.first_name || user.email}
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Your learning workspace is ready when you are.
        </p>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Your learning</h2>
              <p className="mt-1 text-sm text-slate-500">
                Open the live course catalog and schedules.
              </p>
            </div>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-violet-950 dark:text-violet-300">
              Live API
            </span>
          </div>
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center dark:border-slate-700">
            <BookOpen className="mx-auto size-9 text-indigo-500" />
            <h3 className="mt-4 font-bold">Continue learning</h3>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              Browse the courses the API makes visible to your current roles.
            </p>
            <Button asChild className="mt-5" variant="secondary">
              <Link href="/courses/">
                Browse courses <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="text-lg font-bold">Your access</h2>
          <div className="mt-5 space-y-4">
            {capabilities.map((item, index) => (
              <div key={item} className="flex items-center gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold dark:bg-slate-800">
                  {index + 1}
                </span>
                <span className="text-sm font-medium">{item}</span>
                {index === 0 ? (
                  <GraduationCap className="ml-auto size-4 text-slate-400" />
                ) : (
                  <CalendarDays className="ml-auto size-4 text-slate-400" />
                )}
              </div>
            ))}
          </div>
          {!capabilities.length && (
            <p className="mt-4 text-sm text-slate-500">
              No application role was found. Contact an administrator.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
