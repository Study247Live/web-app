"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useApiClient } from "@/hooks/use-api-client";
import { ApiError } from "@/lib/api/client";
import type { User } from "@/lib/api/types";
import { getMe } from "@/lib/api/users";

interface ApplicationContextValue {
  user: User;
  refreshUser(): Promise<void>;
  setUser(user: User): void;
}

const ApplicationContext = createContext<ApplicationContextValue | null>(null);
const PROFILE_TIMEOUT_MS = 15_000;

export function useApplicationUser() {
  const context = useContext(ApplicationContext);
  if (!context) {
    throw new Error(
      "useApplicationUser must be used inside ApplicationProvider",
    );
  }
  return context;
}

export function ApplicationProvider({ children }: { children: ReactNode }) {
  const client = useApiClient();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);

  const refreshUser = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(
      () =>
        controller.abort(
          new DOMException("Profile request timed out", "TimeoutError"),
        ),
      PROFILE_TIMEOUT_MS,
    );
    setLoading(true);
    setError(null);
    try {
      setUser(await getMe(client, controller.signal));
    } catch (reason) {
      setError(
        reason instanceof ApiError
          ? reason.message
          : "Your application profile could not be loaded.",
      );
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(
      () =>
        controller.abort(
          new DOMException("Profile request timed out", "TimeoutError"),
        ),
      PROFILE_TIMEOUT_MS,
    );
    void getMe(client, controller.signal)
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(
          reason instanceof ApiError
            ? reason.message
            : "Your application profile could not be loaded.",
        );
      })
      .finally(() => {
        clearTimeout(timeout);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [client, version]);

  const value = useMemo(
    () => (user ? { user, refreshUser, setUser } : null),
    [refreshUser, user],
  );

  if (loading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        role="status"
      >
        <span className="text-sm font-medium text-slate-500">
          Loading your study247live profile…
        </span>
      </div>
    );
  }

  if (error || !value) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4">
        <Card className="max-w-md p-8 text-center">
          <h1 className="text-2xl font-bold">Profile unavailable</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
            {error ?? "The API did not return an application profile."}
          </p>
          <Button
            className="mt-6"
            onClick={() => {
              setLoading(true);
              setError(null);
              setVersion((value) => value + 1);
            }}
          >
            Try again
          </Button>
        </Card>
      </main>
    );
  }

  return (
    <ApplicationContext.Provider value={value}>
      {children}
    </ApplicationContext.Provider>
  );
}
