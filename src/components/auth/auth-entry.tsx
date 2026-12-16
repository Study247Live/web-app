"use client";

import Link from "next/link";
import { ArrowLeft, LoaderCircle, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Brand } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { safeReturnPath } from "@/lib/auth/redirects";

type EntryKind = "login" | "register" | "recovery";

const copy = {
  login: {
    title: "Welcome back",
    description: "Continue securely to your study247live account.",
    action: "Continue to sign in",
  },
  register: {
    title: "Start your learning journey",
    description:
      "Create your study247live account through our secure identity service.",
    action: "Create an account",
  },
  recovery: {
    title: "Recover your account",
    description:
      "Open the secure sign-in page, then choose “Forgot password?” to receive recovery instructions.",
    action: "Continue to account recovery",
  },
};

export function AuthEntry({ kind }: { kind: EntryKind }) {
  const auth = useAuth();
  const [working, setWorking] = useState(false);
  const content = copy[kind];
  const begin = async () => {
    setWorking(true);
    try {
      const returnTo = safeReturnPath(
        new URLSearchParams(window.location.search).get("returnTo"),
      );
      if (kind === "register") await auth.register(returnTo);
      else await auth.login(returnTo);
    } finally {
      setWorking(false);
    }
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Brand />
        </div>
        <Card className="p-6 sm:p-8">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
            <ShieldCheck />
          </span>
          <h1 className="mt-5 text-center text-2xl font-bold">
            {content.title}
          </h1>
          <p className="mt-2 text-center leading-6 text-slate-600 dark:text-slate-400">
            {content.description}
          </p>
          {auth.error && (
            <p
              role="alert"
              className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-200"
            >
              {auth.error}
            </p>
          )}
          <Button
            className="mt-7 w-full"
            size="lg"
            disabled={working || auth.isLoading}
            onClick={() => void begin()}
          >
            {(working || auth.isLoading) && (
              <LoaderCircle className="size-4 animate-spin" />
            )}
            {content.action}
          </Button>
          <p className="mt-5 text-center text-xs leading-5 text-slate-500">
            Your password is entered only on the secure identity-provider
            screen. study247live never sees or stores it.
          </p>
          <div className="mt-6 border-t border-slate-200 pt-5 text-center text-sm dark:border-slate-800">
            {kind === "login" && (
              <>
                <Link
                  className="text-indigo-600 hover:underline dark:text-indigo-400"
                  href="/forgot-password/"
                >
                  Forgot password?
                </Link>
                <span className="mx-2 text-slate-300">·</span>
                <Link
                  className="text-indigo-600 hover:underline dark:text-indigo-400"
                  href="/register/"
                >
                  Create account
                </Link>
              </>
            )}
            {kind !== "login" && (
              <Link
                className="inline-flex items-center gap-1 text-indigo-600 hover:underline dark:text-indigo-400"
                href="/login/"
              >
                <ArrowLeft className="size-3" /> Back to sign in
              </Link>
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}
