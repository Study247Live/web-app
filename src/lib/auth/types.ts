import type { KeycloakTokenParsed } from "keycloak-js";

export interface AuthUser {
  id: string;
  issuer: string;
  username: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  email?: string;
  emailVerified: boolean;
}

export type AuthStatus =
  | "initializing"
  | "authenticated"
  | "unauthenticated"
  | "session-expired"
  | "error";

export interface StudyLabsToken extends KeycloakTokenParsed {
  sub?: string;
  iss?: string;
  preferred_username?: string;
  given_name?: string;
  family_name?: string;
  name?: string;
  email?: string;
  email_verified?: boolean;
  realm_access?: { roles: string[] };
  resource_access?: Record<string, { roles: string[] }>;
}

export interface AuthContextValue {
  isInitialized: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  status: AuthStatus;
  user: AuthUser | null;
  roles: string[];
  error: string | null;
  login(returnTo?: string): Promise<void>;
  register(returnTo?: string): Promise<void>;
  logout(): Promise<void>;
  refreshSession(minValidity?: number): Promise<boolean>;
  getAccessToken(): Promise<string | null>;
  handleUnauthorized?(): void;
  changePassword(): Promise<void>;
  manageAccount(): Promise<void>;
  hasRole(role: string): boolean;
  hasAnyRole(roles: string[]): boolean;
}
