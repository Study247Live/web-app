"use client";

import { useMemo } from "react";
import { useAuth } from "@/hooks/use-auth";
import { createApiClient } from "@/lib/api/client";

export function useApiClient() {
  const { getAccessToken, handleUnauthorized, refreshSession } = useAuth();
  return useMemo(
    () =>
      createApiClient({
        getAccessToken,
        handleUnauthorized,
        refreshSession,
      }),
    [getAccessToken, handleUnauthorized, refreshSession],
  );
}
