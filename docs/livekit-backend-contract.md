# LiveKit backend contract

The frontend expects the main authenticated API at `api.study247live.com` to mint a short-lived LiveKit join token for an active match.

## Endpoint

```http
POST /api/v1/matches/{matchId}/livekit-credentials
Authorization: Bearer <keycloak-access-token>
Accept: application/json
```

There is no request body and the client must never send a user ID, room name, LiveKit identity, API key, or API secret.

Successful response:

```json
{
  "success": true,
  "message": "LiveKit credentials issued successfully",
  "data": {
    "server_url": "wss://study247live-xxxx.livekit.cloud",
    "participant_token": "short-lived-livekit-jwt",
    "room_name": "opaque-room-name",
    "expires_at": "2026-12-21T12:10:00Z"
  }
}
```

Use `Cache-Control: no-store, private` and `Pragma: no-cache` on this response.

## Required authorization flow

1. Validate the Keycloak access token with the same issuer, audience, signature, and expiry validation used by `/users/me`.
2. Read the requesting identity from the verified principal. Never accept an initiating user ID from the request.
3. Load the match by `matchId` from authoritative matcher state, an internal matcher API, or a locally maintained projection of matcher events.
4. Require the match to be active, unexpired, and to contain the verified Keycloak issuer/subject exactly once.
5. Reject nonparticipants with `403`, missing matches with `404`, and ended/expired matches with `409`.
6. Derive one deterministic opaque LiveKit room name from the match ID. An HMAC of the match ID is preferable; do not put emails, names, or Keycloak subjects in the room name.
7. Derive a unique opaque participant identity from the verified issuer and subject, also preferably using an HMAC. Both participants must receive tokens for the same room and different participant identities.
8. Mint a token with only `roomJoin`, `canPublish`, and `canSubscribe` for that exact room. Disable `roomAdmin`, recording, ingress, and other administrative grants. Set `canPublishData` to false unless data messages are explicitly required.
9. Limit the room to two participants. Enforce this using LiveKit room configuration or server-side room management in addition to application authorization.
10. Use a join-token TTL of at most 10 minutes. A new authenticated request may issue a fresh token while the match remains active.

## Go implementation outline

Use the official LiveKit Go protocol package on the server only:

```bash
go get github.com/livekit/protocol
```

Environment variables:

```env
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=server-api-key
LIVEKIT_API_SECRET=server-api-secret
LIVEKIT_IDENTITY_HMAC_SECRET=separate-random-secret
```

`LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, and the HMAC secret are backend secrets. Never expose them through `NEXT_PUBLIC_*`, Docker frontend build arguments, logs, or API responses.

Token generation outline:

```go
grant := &auth.VideoGrant{
    RoomJoin: true,
    Room: opaqueRoomName,
}
grant.SetCanPublish(true)
grant.SetCanSubscribe(true)
grant.SetCanPublishData(false)

token, err := auth.NewAccessToken(cfg.LiveKitAPIKey, cfg.LiveKitAPISecret).
    SetIdentity(opaqueParticipantIdentity).
    SetVideoGrant(grant).
    SetValidFor(10 * time.Minute).
    ToJWT()
```

The handler should return the API envelope shown above. Never log the generated token or return the API secret.

## Match-state integration

The safest ownership is for the matcher service to authorize and mint this token because it already owns active-match state. If the endpoint remains in the main user API, that API needs an authenticated service-to-service lookup against the matcher or an event-driven active-match projection. Do not authorize solely because a syntactically valid match UUID was supplied.

When `matchmaking.ended` or expiry occurs, the backend should remove both participants from the LiveKit room through the server API. Token expiry prevents new joins but does not itself disconnect an already connected participant.

## Error responses

- `400`: malformed match ID.
- `401`: missing, expired, or invalid Keycloak access token.
- `403`: caller is not a participant.
- `404`: match not found.
- `409`: match ended or expired.
- `429`: credential requests are rate limited.
- `503`: matcher or LiveKit is unavailable.

Return safe messages in the normal API error envelope. Do not return matcher internals, LiveKit errors, participant subjects, stack traces, or secrets.

## Operational requirements

- Allow the web application origin `https://app.study247live.com` through API CORS.
- Ensure the browser can reach the returned LiveKit `wss://` endpoint.
- Configure LiveKit TURN/TLS for restrictive networks.
- Rate-limit credential issuance per authenticated subject and match.
- Record an audit event containing the match ID and outcome, but never the tokens or subjects in plaintext.
- Add tests proving that each participant gets the same room, identities differ, nonparticipants are denied, expired matches are denied, grants are restricted, and secrets/tokens never enter logs.
