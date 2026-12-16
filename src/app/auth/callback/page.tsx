"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { safeReturnPath } from "@/lib/auth/redirects";

export default function AuthCallbackPage() {
  const auth = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!auth.isInitialized) return;
    if (auth.isAuthenticated) {
      const destination = safeReturnPath(
        new URLSearchParams(window.location.search).get("returnTo"),
      );
      router.replace(destination);
    } else if (auth.status === "error") {
      router.replace("/auth/error/");
    } else {
      router.replace("/login/");
    }
  }, [auth.isAuthenticated, auth.isInitialized, auth.status, router]);
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4">
      <LoaderCircle className="size-8 animate-spin text-indigo-600" />
      <h1 className="text-xl font-bold">Completing sign in</h1>
      <p className="text-sm text-slate-500">
        Please keep this page open for a moment.
      </p>
    </main>
  );
}
