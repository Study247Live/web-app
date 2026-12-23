import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);

process.env.NEXT_PUBLIC_APP_NAME = "study247live";
process.env.NEXT_PUBLIC_APP_URL = "http://localhost";
process.env.NEXT_PUBLIC_KEYCLOAK_URL = "http://localhost:8080";
process.env.NEXT_PUBLIC_KEYCLOAK_REALM = "study24live";
process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID = "study247live-web";
process.env.NEXT_PUBLIC_API_URL = "http://localhost:4000";
process.env.NEXT_PUBLIC_MATCHER_URL = "http://localhost:8090";
process.env.NEXT_PUBLIC_LIVEKIT_URL = "ws://localhost:7880";
