import { Suspense } from "react";
import { PublicHeader } from "@/components/layout/public-header";
import { UserProfileClient } from "./user-profile-client";

export default function UserProfilePage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <Suspense fallback={<p role="status">Loading profile…</p>}>
          <UserProfileClient />
        </Suspense>
      </main>
    </div>
  );
}
