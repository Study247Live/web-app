import Keycloak from "keycloak-js";
import { getPublicConfig, trustedAppOrigin } from "@/lib/config";

let keycloak: Keycloak | undefined;
let initialization: Promise<boolean> | undefined;
let refresh: Promise<boolean> | undefined;
const INITIALIZATION_TIMEOUT_MS = 15_000;

function withTimeout<T>(promise: Promise<T>, message: string): Promise<T> {
  let timeout: ReturnType<typeof setTimeout>;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeout = setTimeout(
      () => reject(new Error(message)),
      INITIALIZATION_TIMEOUT_MS,
    );
  });
  return Promise.race([promise, timeoutPromise]).finally(() =>
    clearTimeout(timeout),
  );
}

export function getKeycloak(): Keycloak {
  if (typeof window === "undefined")
    throw new Error("Keycloak is only available in the browser");
  if (!keycloak) {
    const config = getPublicConfig();
    keycloak = new Keycloak({
      url: config.keycloakUrl.toString().replace(/\/$/, ""),
      realm: config.keycloakRealm,
      clientId: config.keycloakClientId,
    });
  }
  return keycloak;
}

export function initializeKeycloak(): Promise<boolean> {
  if (initialization) return initialization;
  const instance = getKeycloak();
  const origin = trustedAppOrigin();
  initialization = withTimeout(
    instance.init({
      onLoad: "check-sso",
      flow: "standard",
      pkceMethod: "S256",
      scope: "openid profile email",
      checkLoginIframe: false,
      silentCheckSsoRedirectUri: `${origin}/silent-check-sso.html`,
      silentCheckSsoFallback: false,
      enableLogging: false,
    }),
    "Authentication initialization timed out",
  ).catch((error: unknown) => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}

export function reinitializeKeycloak(): Promise<boolean> {
  keycloak = undefined;
  initialization = undefined;
  refresh = undefined;
  return initializeKeycloak();
}

export function refreshKeycloakToken(minValidity = 60): Promise<boolean> {
  if (refresh) return refresh;
  const instance = getKeycloak();
  if (!instance.authenticated) return Promise.resolve(false);
  refresh = instance.updateToken(minValidity).finally(() => {
    refresh = undefined;
  });
  return refresh;
}

export function __resetKeycloakForTests(): void {
  keycloak = undefined;
  initialization = undefined;
  refresh = undefined;
}
