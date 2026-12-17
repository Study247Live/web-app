import { beforeEach, describe, expect, it, vi } from "vitest";
import { StrictMode, useEffect } from "react";
import { render, waitFor } from "@testing-library/react";
import { __resetConfigForTests } from "@/lib/config";

const fake = vi.hoisted(() => ({
  authenticated: true,
  token: "access-token",
  tokenParsed: { sub: "user-1", iss: "http://localhost:8080/realms/oepdev" },
  init: vi.fn(() => Promise.resolve(true)),
  updateToken: vi.fn(() => Promise.resolve(true)),
}));
const KeycloakConstructor = vi.hoisted(() =>
  vi.fn(function KeycloakMock() {
    return fake;
  }),
);
vi.mock("keycloak-js", () => ({ default: KeycloakConstructor }));

import {
  __resetKeycloakForTests,
  getKeycloak,
  initializeKeycloak,
  refreshKeycloakToken,
  reinitializeKeycloak,
} from "@/lib/auth/keycloak";

describe("Keycloak lifecycle", () => {
  beforeEach(() => {
    __resetKeycloakForTests();
    __resetConfigForTests();
    fake.authenticated = true;
    fake.init.mockClear();
    fake.updateToken.mockClear();
    fake.init.mockResolvedValue(true);
    fake.updateToken.mockResolvedValue(true);
    KeycloakConstructor.mockClear();
  });

  it("uses one browser singleton", () => {
    expect(getKeycloak()).toBe(getKeycloak());
    expect(KeycloakConstructor).toHaveBeenCalledOnce();
  });

  it("deduplicates initialization as required by React Strict Mode", async () => {
    function InitializationProbe() {
      useEffect(() => {
        void initializeKeycloak();
      }, []);
      return null;
    }
    render(
      <StrictMode>
        <InitializationProbe />
      </StrictMode>,
    );
    await waitFor(() => expect(fake.init).toHaveBeenCalledOnce());
    expect(fake.init).toHaveBeenCalledWith(
      expect.objectContaining({
        flow: "standard",
        pkceMethod: "S256",
        onLoad: "check-sso",
        checkLoginIframe: false,
      }),
    );
  });

  it("deduplicates concurrent token refresh", async () => {
    await Promise.all([refreshKeycloakToken(60), refreshKeycloakToken(30)]);
    expect(fake.updateToken).toHaveBeenCalledOnce();
  });

  it("creates a fresh adapter when browser history restores stale state", async () => {
    await initializeKeycloak();
    await reinitializeKeycloak();

    expect(KeycloakConstructor).toHaveBeenCalledTimes(2);
    expect(fake.init).toHaveBeenCalledTimes(2);
  });
});
