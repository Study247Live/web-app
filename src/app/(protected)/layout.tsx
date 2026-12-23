import type { ReactNode } from "react";
import { AuthGuard } from "@/components/auth/auth-guard";
import { AppShell } from "@/components/layout/app-shell";
import { ApplicationProvider } from "@/providers/application-provider";
import { MatchmakingProvider } from "@/providers/matchmaking-provider";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <ApplicationProvider>
        <MatchmakingProvider>
          <AppShell>{children}</AppShell>
        </MatchmakingProvider>
      </ApplicationProvider>
    </AuthGuard>
  );
}
