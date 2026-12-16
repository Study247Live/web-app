# study247live

study247live is a responsive educational SaaS frontend built as a statically exported Next.js App Router application. Keycloak is the sole identity provider; the SPA never collects passwords, issues tokens, or calls the Admin REST API.

## Architecture

- Next.js static export (`out/`) with client components only where browser state or interaction requires them.
- Official `keycloak-js` adapter using Authorization Code Flow and PKCE S256.
- A module-scoped adapter, initialization promise, and refresh promise make React Strict Mode remounts and concurrent calls safe.
- `AuthProvider` exposes typed identity state and actions; `AuthGuard` delays protected rendering until callback/session processing has settled.
- Access, refresh, and ID tokens remain in adapter-managed memory. study247live does not put tokens in local/session storage, IndexedDB, application cookies, logs, analytics, or UI.
- The API client accepts only root-relative resource paths, adds `/api/v1` once, sends requests only to `NEXT_PUBLIC_API_URL`, refreshes before requests, supplies a bearer token, unwraps response envelopes, and retries a `401` once after a successful refresh.
- Protected application startup calls `/api/v1/users/me`; the returned application, student, and teacher profile IDs remain distinct from the Keycloak subject.
- Course, enrollment, and schedule traffic is isolated in typed modules under `src/lib/api/`, while client screens provide loading, empty, recoverable-error, pagination, and pending-mutation states.

Static SPA authentication is operationally simple and works well with Caddy, but JavaScript receives the access token and route guards are UX controls—not authorization boundaries. A server-side BFF could instead use secure, HTTP-only cookies and keep access tokens out of the browser, at the cost of a stateful server, CSRF protections, and more deployment complexity. Every future backend must independently validate JWT signature, issuer, audience, expiration, roles, and resource-level permissions.

## Local development

Requirements: a maintained Node.js LTS release and npm.

```bash
cp .env.example .env.local
npm ci
npm run dev
```

For local Keycloak testing, use a separate development client configuration with explicit localhost redirect and web origins. Do not add broad production wildcards.

All `NEXT_PUBLIC_*` values are public and embedded into JavaScript at **build time**. A deployment must rebuild when they change. Never place client secrets, Resend keys, administrator credentials, or private test credentials in these variables.

`NEXT_PUBLIC_API_URL` is an origin only and must not contain `/api/v1`. The checked-in example targets `https://api.study247live.com`. For a local backend, override it in the ignored `.env.local` file with an origin such as `http://localhost:8080`. The backend must allow the frontend's exact origin in CORS.

## Backend integration

All protected API requests use the current in-memory Keycloak access token. A final `401` clears the local adapter token and displays the session-expired login flow; `403` remains a permission error. API messages for `409` and `422` are shown without exposing raw network exceptions.

The current backend has no teacher directory endpoint. The course screen therefore does not invent a `/teachers` request or accept an application user ID in place of a teacher profile ID. Administrators can view and remove existing course assignments, but assigning a new teacher stays visibly unavailable until the backend can return valid candidate teacher profile IDs.

## Keycloak client configuration

Create only the public OIDC client; do not recreate or modify the realm, database, or infrastructure:

- Realm: `oepdev`
- Client ID: `study247live-web`
- Client authentication: Off (public client)
- Standard flow: On
- Direct access grants: Off
- Implicit flow: Off
- Valid redirect URIs:
  - `https://study247live.com/auth/callback/*`
  - `https://study247live.com/silent-check-sso.html`
- Valid post-logout redirect URIs: `https://study247live.com/`
- Web origins: `https://study247live.com`
- Root/Home URL: `https://study247live.com/`
- PKCE method: `S256` when the client policy/configuration exposes this option

Use exact production origins—no wildcard CORS origins and no broad wildcard redirect hosts. Enable self-registration, email verification, reset-password actions, required actions, MFA policies, federation, and SMTP/Resend only through supported realm administration as required by organizational policy. This frontend needs no administrator credential.

If application roles are needed, add them as realm or `study247live-web` client roles and ensure the access/ID token contains the standard role claims. The stable external user key is `(iss, sub)`, never email.

## Authentication flows

1. **Registration:** `/register/` invokes `keycloak.register()` and returns through `/auth/callback/`.
2. **Email verification:** Keycloak sends and validates the Resend-backed action email; the frontend displays the resulting standard claim.
3. **Sign in / SSO:** `/login/` invokes hosted login. `check-sso` restores an existing session without forcing guests away from the landing page.
4. **Silent restoration:** `/silent-check-sso.html` posts its callback URL only to its exact current origin. Browser privacy restrictions may block third-party silent SSO; guests remain signed out and can explicitly sign in without a loop.
5. **Refresh:** the adapter refreshes in the background and before authenticated requests; concurrent refreshes share one promise.
6. **Expired session:** a failed expiry refresh enters a visible session-expired state and invites reauthentication.
7. **Recovery:** `/forgot-password/` opens hosted login with clear instructions to choose Keycloak's supported “Forgot password?” flow. No unsupported recovery endpoint is invented.
8. **Password change:** the `UPDATE_PASSWORD` application-initiated action returns to `/settings/security/`.
9. **MFA/account management:** sensitive operations open the supported Keycloak account console.
10. **Logout:** `keycloak.logout()` terminates the Keycloak session with an explicit study247live post-logout URI.
11. **Failure recovery:** callback/provider errors show safe local recovery pages without printing callback URLs or token data.

Interactive credential entry must redirect to Keycloak because the identity provider owns the secure login context, cookies, MFA, federation, recovery, and required actions. It must not be embedded in an iframe. A custom study247live Keycloak theme makes that secure redirect visually consistent; see [deployment/KEYCLOAK_THEME_PLAN.md](deployment/KEYCLOAK_THEME_PLAN.md).

## Quality checks

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npx playwright test e2e/public.spec.ts
npm run build
```

Vitest/React Testing Library uses mocked Keycloak behavior and covers initialization deduplication, guest/authenticated state, guards, return URLs, actions, refresh concurrency, expiry, roles, trusted API origins, retry rules, and errors. Public Playwright tests require no account.

Live integration tests are opt-in and must use a dedicated disposable test account—not a real user:

```bash
PLAYWRIGHT_BASE_URL=https://study247live.com \
KEYCLOAK_TEST_USERNAME=dedicated-test-user \
KEYCLOAK_TEST_PASSWORD='provided-at-runtime' \
npx playwright test e2e/live-auth.spec.ts
```

Credentials are never committed. The live test performs sign-in/sign-out only and does not register, delete, or modify users.

## Docker image deployment

The multi-stage `Dockerfile` runs the static build in pinned Node 24, then copies only `out/`, the matching generated CSP, and the internal server configuration into a pinned Caddy image. The final container runs as an unprivileged user on port 8080 and contains no Node.js runtime, source tree, or credentials.

All `NEXT_PUBLIC_*` values are build-time public configuration. The Dockerfile defaults match the documented study247live production endpoints, so the production image can be built for the VM architecture with:

```bash
version=1.0.0
docker build --platform linux/amd64 \
  --tag "study247live:$version" \
  .
```

To build for another environment, override the public values explicitly:

```bash
docker build --platform linux/amd64 \
  --tag study247live:staging \
  --build-arg NEXT_PUBLIC_APP_NAME="study247live" \
  --build-arg NEXT_PUBLIC_APP_URL=https://study247live.com \
  --build-arg NEXT_PUBLIC_KEYCLOAK_URL=https://auth.study247live.com \
  --build-arg NEXT_PUBLIC_KEYCLOAK_REALM=oepdev \
  --build-arg NEXT_PUBLIC_KEYCLOAK_CLIENT_ID=study247live-web \
  --build-arg NEXT_PUBLIC_API_URL=https://api.study247live.com \
  .
```

The validation guard still fails if an override supplies an empty required value. The build generates the exported HTML and CSP together, preventing a release from pairing HTML with stale script hashes. For an arm64 VM, use `--platform linux/arm64` instead.

### Transfer without a registry

```bash
docker save "study247live:$version" | gzip > "study247live-$version.tar.gz"
scp "study247live-$version.tar.gz" root@YOUR_VM_IP:/root/deployment/
```

On the VM:

```bash
version=1.0.0
gzip -dc "/root/deployment/study247live-$version.tar.gz" | docker load
docker image inspect "study247live:$version" >/dev/null
```

### Add the service to the existing Compose project

Merge `deployment/docker-compose.frontend.example.yml` into the existing `/root/deployment/docker-compose.yml`. The existing public Caddy service and `study247live` must share a Compose network; when both services are in the same Compose file, its default network is sufficient. Do not publish port 8080 to the VM host.

Set the deployed version in the Compose project's existing `.env` file:

```dotenv
STUDY247LIVE_VERSION=1.0.0
```

Replace the old static site block with `deployment/Caddyfile.proxy.example`:

```caddyfile
study247live.com {
    reverse_proxy study247live:8080
}
```

The internal study247live container supplies CSP, caching, MIME, framing, and 404 behavior. The existing public Caddy remains responsible for HTTPS and must not add a second conflicting CSP header.

Validate Compose, start only the frontend, then validate and reload the existing Caddy:

```bash
cd /root/deployment
docker compose config --quiet
docker compose up -d --no-deps study247live
docker compose ps study247live
docker compose exec caddy caddy validate --config /etc/caddy/Caddyfile
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
```

Verify `https://study247live.com/`, `/dashboard/`, `/silent-check-sso.html`, and a missing `.js` path. The missing asset must return 404 rather than the landing page.

### Rollback

Keep prior versioned images on the VM. Change `STUDY247LIVE_VERSION` back to the previous tag and recreate only this service:

```bash
cd /root/deployment
docker compose up -d --no-deps --force-recreate study247live
docker compose ps study247live
```

The static files and CSP roll back together because both are in the same image. Do not recreate or restart Keycloak or PostgreSQL.

### Alternative direct static deployment

If a separate static-serving container is not desired, `npm run build` still produces `out/` for the existing `/root/deployment/frontend/` mount. Use `deployment/Caddyfile.example` and deploy its matching `deployment/csp.generated.conf`. Do not mix the direct-file and reverse-proxy configurations for the same hostname.

## Troubleshooting and limitations

- **Configuration error:** confirm every `.env.example` key existed when `next build` ran and that deployed origin matches `NEXT_PUBLIC_APP_URL`.
- **Invalid redirect:** compare the client redirect/logout URI character-for-character, including HTTPS and trailing slash.
- **Silent SSO not restored:** third-party cookie/storage restrictions can prevent it by design. Explicit sign-in remains supported.
- **CSP error after deploy:** deploy the generated CSP from the same build as `out/`; never add `unsafe-inline` as a shortcut.
- **Profile claim missing:** configure supported client scopes/mappers for `profile` and `email`; never query the Admin API from the browser.
- Assigning a new teacher is intentionally unavailable until the backend exposes a teacher-profile directory. Existing assignments remain visible and removable.
- Account-console return behavior depends on the deployed Keycloak version and account-console configuration.
- Client guards cannot protect backend resources. Backend authorization is mandatory.
- Live authentication is not proven by mocked tests; run the opt-in dedicated-account suite against the configured environment before release.
