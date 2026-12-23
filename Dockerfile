# syntax=docker/dockerfile:1.7

FROM node:24.23.0-alpine3.25@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54 AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG NEXT_PUBLIC_APP_NAME="study247live"
ARG NEXT_PUBLIC_APP_URL="https://app.study247live.com"
ARG NEXT_PUBLIC_KEYCLOAK_URL="https://auth.study247live.com"
ARG NEXT_PUBLIC_KEYCLOAK_REALM="study24live"
ARG NEXT_PUBLIC_KEYCLOAK_CLIENT_ID="study247live-web"
ARG NEXT_PUBLIC_API_URL="https://api.study247live.com"
ARG NEXT_PUBLIC_MATCHER_URL="https://api-me.study247live.com"
ARG NEXT_PUBLIC_LIVEKIT_URL

ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_APP_NAME=${NEXT_PUBLIC_APP_NAME} \
    NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL} \
    NEXT_PUBLIC_KEYCLOAK_URL=${NEXT_PUBLIC_KEYCLOAK_URL} \
    NEXT_PUBLIC_KEYCLOAK_REALM=${NEXT_PUBLIC_KEYCLOAK_REALM} \
    NEXT_PUBLIC_KEYCLOAK_CLIENT_ID=${NEXT_PUBLIC_KEYCLOAK_CLIENT_ID} \
    NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL} \
    NEXT_PUBLIC_MATCHER_URL=${NEXT_PUBLIC_MATCHER_URL} \
    NEXT_PUBLIC_LIVEKIT_URL=${NEXT_PUBLIC_LIVEKIT_URL}

RUN test -n "$NEXT_PUBLIC_APP_URL" \
    && test -n "$NEXT_PUBLIC_KEYCLOAK_URL" \
    && test -n "$NEXT_PUBLIC_KEYCLOAK_REALM" \
    && test -n "$NEXT_PUBLIC_KEYCLOAK_CLIENT_ID" \
    && test -n "$NEXT_PUBLIC_API_URL" \
    && test -n "$NEXT_PUBLIC_MATCHER_URL" \
    && test -n "$NEXT_PUBLIC_LIVEKIT_URL" \
    && npm run build

FROM caddy:2.11.9-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 AS runtime

LABEL org.opencontainers.image.title="study247live" \
      org.opencontainers.image.description="study247live static frontend" \
      org.opencontainers.image.url="https://app.study247live.com"

RUN addgroup -S -g 1000 caddy \
    && adduser -S -D -H -u 1000 -G caddy caddy \
    && chown -R caddy:caddy /config /data /etc/caddy

COPY --from=builder --chown=caddy:caddy /app/out/ /srv/study247live/
COPY --from=builder --chown=caddy:caddy /app/deployment/csp.generated.conf /etc/caddy/csp.generated.conf
COPY --chown=caddy:caddy deployment/Caddyfile.container /etc/caddy/Caddyfile

USER caddy

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --quiet --spider http://127.0.0.1:8080/ || exit 1
