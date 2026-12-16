"use client";

import {
  ExternalLink,
  KeyRound,
  LogOut,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";

export default function SecurityPage() {
  const { changePassword, manageAccount, logout } = useAuth();
  const rows = [
    {
      icon: KeyRound,
      title: "Password",
      description: "Change your password through the secure identity service.",
      action: "Change password",
      run: changePassword,
    },
    {
      icon: Smartphone,
      title: "Multi-factor authentication",
      description:
        "Add or manage authenticator methods in your account console.",
      action: "Manage MFA",
      run: manageAccount,
    },
    {
      icon: ShieldCheck,
      title: "Active sessions",
      description:
        "Review connected devices and end sessions you no longer recognize.",
      action: "Review sessions",
      run: manageAccount,
    },
  ];
  return (
    <div>
      <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">
        Settings / Security
      </p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">
        Security settings
      </h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        Sensitive changes are completed on secure, hosted account pages.
      </p>
      <Card className="mt-8 max-w-3xl divide-y divide-slate-200 dark:divide-slate-800">
        {rows.map(({ icon: Icon, title, description, action, run }) => (
          <div
            key={title}
            className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
              <Icon className="size-5" />
            </span>
            <div className="flex-1">
              <h2 className="font-bold">{title}</h2>
              <p className="mt-1 text-sm text-slate-500">{description}</p>
            </div>
            <Button variant="secondary" onClick={() => void run()}>
              {action} <ExternalLink className="size-3.5" />
            </Button>
          </div>
        ))}
      </Card>
      <Card className="mt-5 max-w-3xl border-rose-200 p-5 dark:border-rose-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <LogOut className="size-5 text-rose-600" />
          <div className="flex-1">
            <h2 className="font-bold">Sign out everywhere</h2>
            <p className="mt-1 text-sm text-slate-500">
              Sign out of study247live and end the current identity-provider
              session.
            </p>
          </div>
          <Button variant="danger" onClick={() => void logout()}>
            Sign out
          </Button>
        </div>
      </Card>
    </div>
  );
}
