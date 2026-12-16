"use client";

import Link from "next/link";
import { ChevronRight, KeyRound, Moon, UserCog } from "lucide-react";
import { useTheme } from "next-themes";
import { Card } from "@/components/ui/card";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  return (
    <div>
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
        Settings
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">Preferences</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        Make study247live comfortable for you.
      </p>
      <div className="mt-8 max-w-3xl space-y-5">
        <Card className="p-6">
          <div className="flex items-center gap-3">
            <Moon className="size-5 text-indigo-600" />
            <div>
              <h2 className="font-bold">Appearance</h2>
              <p className="text-sm text-slate-500">
                Choose how study247live looks on this device.
              </p>
            </div>
          </div>
          <fieldset className="mt-5 grid grid-cols-3 gap-3">
            <legend className="sr-only">Color theme</legend>
            {["light", "dark", "system"].map((choice) => (
              <button
                key={choice}
                onClick={() => setTheme(choice)}
                className={`rounded-xl border p-3 text-sm font-semibold capitalize transition ${theme === choice ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200" : "border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"}`}
              >
                {choice}
              </button>
            ))}
          </fieldset>
        </Card>
        <Card className="divide-y divide-slate-200 dark:divide-slate-800">
          <Link
            href="/profile/"
            className="flex items-center gap-4 p-5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <UserCog className="size-5 text-indigo-600" />
            <div>
              <h2 className="font-bold">Profile and account</h2>
              <p className="text-sm text-slate-500">
                Review personal information and account details.
              </p>
            </div>
            <ChevronRight className="ml-auto size-5 text-slate-400" />
          </Link>
          <Link
            href="/settings/security/"
            className="flex items-center gap-4 p-5 hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <KeyRound className="size-5 text-indigo-600" />
            <div>
              <h2 className="font-bold">Security</h2>
              <p className="text-sm text-slate-500">
                Password, multi-factor authentication, and sessions.
              </p>
            </div>
            <ChevronRight className="ml-auto size-5 text-slate-400" />
          </Link>
        </Card>
      </div>
    </div>
  );
}
