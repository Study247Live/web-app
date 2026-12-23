import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
    trace: "retain-on-failure",
  },
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command:
          "NEXT_PUBLIC_APP_NAME='study247live' NEXT_PUBLIC_APP_URL='http://127.0.0.1:3000' NEXT_PUBLIC_KEYCLOAK_URL='http://127.0.0.1:9' NEXT_PUBLIC_KEYCLOAK_REALM='test' NEXT_PUBLIC_KEYCLOAK_CLIENT_ID='study247live-web' NEXT_PUBLIC_API_URL='http://127.0.0.1:4000' NEXT_PUBLIC_MATCHER_URL='http://127.0.0.1:8090' NEXT_PUBLIC_LIVEKIT_URL='ws://127.0.0.1:7880' npm run dev",
        url: "http://127.0.0.1:3000",
        reuseExistingServer: true,
      },
});
