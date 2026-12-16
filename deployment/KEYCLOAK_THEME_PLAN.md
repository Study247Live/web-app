# study247live Keycloak theme plan

Keep the identity theme in a separate repository and deployment lifecycle from this frontend. Keycloakify is the preferred implementation because it supports a maintainable React/TypeScript theme while preserving Keycloak's forms, flow state, accessibility semantics, and security behavior.

## Scope

- Build shared study247live tokens (indigo/violet palette, slate neutrals, typography, focus rings, spacing, and logo) without importing frontend runtime code.
- Theme login, registration, forgot password, email verification, update password, OTP/WebAuthn enrollment, required actions, and authentication errors.
- Preserve every Keycloak-generated field, hidden flow value, validation message, tab order, password-manager behavior, locale, and accessibility label.
- Test current supported Keycloak version pages with keyboard-only navigation, screen readers, mobile viewports, long validation messages, and dark/high-contrast preferences.
- Package the generated theme artifact into a versioned, immutable Keycloak image or mounted theme volume. First deploy to a non-production realm, then select it in Realm settings → Themes only after review.

## Rollout

1. Record the running Keycloak version and select a compatible Keycloakify release.
2. Create visual regression and flow tests for all pages above, including MFA and required actions.
3. Build and scan the artifact; deploy it without changing the active realm theme.
4. Test with dedicated accounts in a staging realm or controlled non-production client.
5. Activate through supported realm configuration, monitor authentication failures, and retain the prior theme for immediate rollback.

Do not modify authentication flows, realm data, database tables, security headers, or iframe protections. Theme work does not belong in this frontend image and this plan does not deploy or activate anything.
