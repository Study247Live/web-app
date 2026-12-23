export interface PublicConfig {
  appName: string;
  appUrl: URL;
  keycloakUrl: URL;
  keycloakRealm: string;
  keycloakClientId: string;
  apiUrl: URL;
  matcherUrl: URL;
  livekitUrl: URL;
}

function websocketUrl(name: string, value: string): URL {
  const url = new URL(value);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "wss:" && !(url.protocol === "ws:" && local)) {
    throw new Error(`${name} must use WSS`);
  }
  if (
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      `${name} must be an origin URL without credentials, path, query, or fragment`,
    );
  }
  return url;
}

let cachedConfig: PublicConfig | undefined;

function required(name: string, value: string | undefined): string {
  if (!value?.trim())
    throw new Error(`Missing required public configuration: ${name}`);
  return value.trim();
}

function httpsUrl(name: string, value: string, allowLocalhost = false): URL {
  const url = new URL(value);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(allowLocalhost && local)) {
    throw new Error(`${name} must use HTTPS`);
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new Error(
      `${name} must be an origin URL without credentials, query, or fragment`,
    );
  }
  if (
    [
      "NEXT_PUBLIC_APP_URL",
      "NEXT_PUBLIC_API_URL",
      "NEXT_PUBLIC_MATCHER_URL",
    ].includes(name) &&
    url.pathname !== "/"
  ) {
    throw new Error(`${name} must not include a path`);
  }
  return url;
}

export function getPublicConfig(): PublicConfig {
  if (cachedConfig) return cachedConfig;

  const appUrl = httpsUrl(
    "NEXT_PUBLIC_APP_URL",
    required("NEXT_PUBLIC_APP_URL", process.env.NEXT_PUBLIC_APP_URL),
    process.env.NODE_ENV !== "production",
  );
  const apiUrl = httpsUrl(
    "NEXT_PUBLIC_API_URL",
    required("NEXT_PUBLIC_API_URL", process.env.NEXT_PUBLIC_API_URL),
    process.env.NODE_ENV !== "production",
  );
  const keycloakUrl = httpsUrl(
    "NEXT_PUBLIC_KEYCLOAK_URL",
    required("NEXT_PUBLIC_KEYCLOAK_URL", process.env.NEXT_PUBLIC_KEYCLOAK_URL),
    process.env.NODE_ENV !== "production",
  );
  const matcherUrl = httpsUrl(
    "NEXT_PUBLIC_MATCHER_URL",
    required("NEXT_PUBLIC_MATCHER_URL", process.env.NEXT_PUBLIC_MATCHER_URL),
    process.env.NODE_ENV !== "production",
  );
  const livekitUrl = websocketUrl(
    "NEXT_PUBLIC_LIVEKIT_URL",
    required("NEXT_PUBLIC_LIVEKIT_URL", process.env.NEXT_PUBLIC_LIVEKIT_URL),
  );

  cachedConfig = {
    appName: required("NEXT_PUBLIC_APP_NAME", process.env.NEXT_PUBLIC_APP_NAME),
    appUrl,
    apiUrl,
    matcherUrl,
    livekitUrl,
    keycloakUrl,
    keycloakRealm: required(
      "NEXT_PUBLIC_KEYCLOAK_REALM",
      process.env.NEXT_PUBLIC_KEYCLOAK_REALM,
    ),
    keycloakClientId: required(
      "NEXT_PUBLIC_KEYCLOAK_CLIENT_ID",
      process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID,
    ),
  };
  return cachedConfig;
}

export function trustedAppOrigin(): string {
  const configured = getPublicConfig().appUrl.origin;
  if (typeof window === "undefined") return configured;
  const local = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  if (window.location.origin !== configured && !local) {
    throw new Error("This application is running on an untrusted origin");
  }
  return window.location.origin;
}

export function __resetConfigForTests(): void {
  cachedConfig = undefined;
}
