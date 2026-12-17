"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getKeycloak,
  initializeKeycloak,
  refreshKeycloakToken,
  reinitializeKeycloak,
} from "@/lib/auth/keycloak";
import { safeReturnPath } from "@/lib/auth/redirects";
import type {
  AuthContextValue,
  AuthStatus,
  AuthToken,
  AuthUser,
} from "@/lib/auth/types";
import { trustedAppOrigin } from "@/lib/config";

export const AuthContext = createContext<AuthContextValue | null>(null);

function describeError(error: unknown): string {
  return error instanceof Error && error.message.includes("configuration")
    ? error.message
    : "Authentication is temporarily unavailable. Please try again.";
}

function readIdentity(): AuthUser | null {
  const keycloak = getKeycloak();
  const token = keycloak.tokenParsed as AuthToken | undefined;
  if (!keycloak.authenticated || !token?.sub || !token.iss) return null;
  const fullName =
    token.name ??
    [token.given_name, token.family_name].filter(Boolean).join(" ") ??
    token.preferred_username ??
    "User";
  return {
    id: token.sub,
    issuer: token.iss,
    username: token.preferred_username ?? token.sub,
    firstName: token.given_name,
    lastName: token.family_name,
    fullName: fullName || token.preferred_username || "User",
    email: token.email,
    emailVerified: token.email_verified === true,
  };
}

function callbackUri(returnTo: string): string {
  const origin = trustedAppOrigin();
  return `${origin}/auth/callback/?returnTo=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("initializing");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const synchronize = useCallback((nextStatus?: AuthStatus) => {
    if (!mounted.current) return;
    const identity = readIdentity();
    setUser(identity);
    if (nextStatus === "session-expired") setStatus("session-expired");
    else if (nextStatus === "unauthenticated") setStatus("unauthenticated");
    else setStatus(identity ? "authenticated" : "unauthenticated");
    if (identity) setError(null);
  }, []);

  useEffect(() => {
    mounted.current = true;
    let interval: ReturnType<typeof setInterval> | undefined;
    let keycloak: ReturnType<typeof getKeycloak> | undefined;
    let initializationGeneration = 0;

    const clearCallbacks = (instance: ReturnType<typeof getKeycloak>) => {
      instance.onAuthSuccess = undefined;
      instance.onAuthRefreshSuccess = undefined;
      instance.onAuthRefreshError = undefined;
      instance.onAuthLogout = undefined;
      instance.onTokenExpired = undefined;
      instance.onAuthError = undefined;
    };

    const bindCallbacks = (instance: ReturnType<typeof getKeycloak>) => {
      if (keycloak && keycloak !== instance) clearCallbacks(keycloak);
      keycloak = instance;
      instance.onAuthSuccess = () => synchronize("authenticated");
      instance.onAuthRefreshSuccess = () => synchronize("authenticated");
      instance.onAuthRefreshError = () => synchronize("session-expired");
      instance.onAuthLogout = () => synchronize("unauthenticated");
      instance.onTokenExpired = () => {
        void refreshKeycloakToken(30).catch(() =>
          synchronize("session-expired"),
        );
      };
      instance.onAuthError = () => {
        if (mounted.current) {
          setError("The identity provider could not complete authentication.");
          setStatus("error");
        }
      };
    };

    const settleInitialization = (result: Promise<boolean>) => {
      const generation = ++initializationGeneration;
      void result
        .then((authenticated) => {
          if (generation === initializationGeneration) {
            synchronize(authenticated ? "authenticated" : "unauthenticated");
          }
        })
        .catch((reason: unknown) => {
          if (mounted.current && generation === initializationGeneration) {
            setError(describeError(reason));
            setStatus("error");
          }
        });
    };

    const refresh = () => {
      if (document.visibilityState !== "hidden") {
        void refreshKeycloakToken(60)
          .then(() => synchronize())
          .catch(() => undefined);
      }
    };

    const restoreFromHistory = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setStatus("initializing");
      setError(null);
      try {
        const result = reinitializeKeycloak();
        bindCallbacks(getKeycloak());
        settleInitialization(result);
      } catch (reason) {
        setError(describeError(reason));
        setStatus("error");
      }
    };

    try {
      bindCallbacks(getKeycloak());
      settleInitialization(initializeKeycloak());
      interval = setInterval(refresh, 30_000);
      document.addEventListener("visibilitychange", refresh);
      window.addEventListener("pageshow", restoreFromHistory);
    } catch (reason) {
      queueMicrotask(() => {
        if (mounted.current) {
          setError(describeError(reason));
          setStatus("error");
        }
      });
    }

    return () => {
      mounted.current = false;
      if (interval) clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", restoreFromHistory);
      if (keycloak) clearCallbacks(keycloak);
    };
  }, [synchronize]);

  const login = useCallback(async (returnTo = "/dashboard/") => {
    await getKeycloak().login({
      redirectUri: callbackUri(returnTo),
      scope: "openid profile email",
    });
  }, []);

  const register = useCallback(async (returnTo = "/dashboard/") => {
    await getKeycloak().register({
      redirectUri: callbackUri(returnTo),
      scope: "openid profile email",
    });
  }, []);

  const logout = useCallback(async () => {
    await getKeycloak().logout({ redirectUri: `${trustedAppOrigin()}/` });
  }, []);

  const refreshSession = useCallback(
    async (minValidity = 60) => {
      try {
        const refreshed = await refreshKeycloakToken(minValidity);
        synchronize();
        return refreshed;
      } catch {
        synchronize("session-expired");
        return false;
      }
    },
    [synchronize],
  );

  const getAccessToken = useCallback(async () => {
    const keycloak = getKeycloak();
    if (!keycloak.authenticated) return null;
    const refreshed = await refreshSession(60);
    if (!refreshed && !keycloak.authenticated) return null;
    return keycloak.token ?? null;
  }, [refreshSession]);

  const handleUnauthorized = useCallback(() => {
    const keycloak = getKeycloak();
    keycloak.clearToken();
    synchronize("session-expired");
  }, [synchronize]);

  const changePassword = useCallback(async () => {
    await getKeycloak().login({
      action: "UPDATE_PASSWORD",
      redirectUri: callbackUri("/settings/security/"),
    });
  }, []);

  const manageAccount = useCallback(async () => {
    await getKeycloak().accountManagement();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isInitialized: status !== "initializing",
      isAuthenticated: status === "authenticated",
      isLoading: status === "initializing",
      status,
      user,
      error,
      login,
      register,
      logout,
      refreshSession,
      getAccessToken,
      handleUnauthorized,
      changePassword,
      manageAccount,
    }),
    [
      changePassword,
      error,
      getAccessToken,
      handleUnauthorized,
      login,
      logout,
      manageAccount,
      refreshSession,
      register,
      status,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
