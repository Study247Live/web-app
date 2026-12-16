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

    const refresh = () => {
      if (document.visibilityState !== "hidden") {
        void refreshKeycloakToken(60)
          .then(() => synchronize())
          .catch(() => undefined);
      }
    };

    try {
      keycloak = getKeycloak();
      keycloak.onAuthSuccess = () => synchronize("authenticated");
      keycloak.onAuthRefreshSuccess = () => synchronize("authenticated");
      keycloak.onAuthRefreshError = () => synchronize("session-expired");
      keycloak.onAuthLogout = () => synchronize("unauthenticated");
      keycloak.onTokenExpired = () => {
        void refreshKeycloakToken(30).catch(() =>
          synchronize("session-expired"),
        );
      };
      keycloak.onAuthError = () => {
        if (mounted.current) {
          setError("The identity provider could not complete authentication.");
          setStatus("error");
        }
      };

      void initializeKeycloak()
        .then((authenticated) =>
          synchronize(authenticated ? "authenticated" : "unauthenticated"),
        )
        .catch((reason: unknown) => {
          if (mounted.current) {
            setError(describeError(reason));
            setStatus("error");
          }
        });
      interval = setInterval(refresh, 30_000);
      document.addEventListener("visibilitychange", refresh);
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
      if (keycloak) {
        keycloak.onAuthSuccess = undefined;
        keycloak.onAuthRefreshSuccess = undefined;
        keycloak.onAuthRefreshError = undefined;
        keycloak.onAuthLogout = undefined;
        keycloak.onTokenExpired = undefined;
        keycloak.onAuthError = undefined;
      }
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
