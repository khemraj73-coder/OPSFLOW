# OPSFLOW — Identity Provider Selection and Production Verification Plan

**Status:** Decision pending; no identity vendor is selected or integrated.  
**Applies to:** API authentication and trusted-principal establishment.

## 1. Decision principles

Choose an identity provider only after comparing actual deployment requirements. Do not couple OPSFLOW domain services, tenant authorization or database models to a vendor SDK.

The selected provider must support:

- Standards-based OIDC authentication and OAuth 2.0 access tokens.
- Authorization Code flow with PKCE for browser/mobile public clients.
- Secure signing keys, published JWKS and documented key rotation.
- Exact issuer and audience configuration, token lifetime controls and supported revocation/session termination.
- MFA and stronger authentication policies for privileged users.
- Stable immutable subject identifiers; email must not be treated as the durable identity key.
- Administrative lifecycle, account recovery, audit logs and least-privilege administration.
- Required data residency, privacy, contractual and regulatory obligations for target customers.
- Reliable SDKs, security advisories, support, availability, migration/export options and predictable total cost.

## 2. Provider evaluation scorecard

Evaluate at least two viable providers using evidence, not brand familiarity. Score each category 1–5 and record links or test evidence.

| Category | Weight | Questions |
|---|---:|---|
| Standards and protocol security | 20% | OIDC conformance, PKCE, signing algorithms, issuer/audience validation, JWKS rotation |
| Account and session security | 15% | MFA, session expiry, logout, revocation, recovery and privileged-user controls |
| Operations and resilience | 15% | Availability, incident history, support, regional redundancy and status transparency |
| Privacy and compliance | 15% | Data residency, subprocessors, DPA, retention, export and deletion |
| Developer integration | 10% | Maintained SDKs, test tooling, documentation and local development support |
| Enterprise lifecycle | 10% | SCIM or equivalent provisioning, organization federation, SSO and audit capabilities |
| Cost and scale | 10% | Predictable pricing, MAU/enterprise fees, rate limits and growth costs |
| Portability | 5% | Standards compliance, subject mapping and practical exit/migration path |

A provider must pass the security and privacy gates regardless of weighted score. Record the decision, rejected alternatives, assumptions, owner and review date in a new ADR before implementation.

## 3. Required trust boundary

The provider adapter is the only component allowed to interpret provider tokens. It must return verified claims; decoded-but-unverified JWT payloads are never trusted.

Before a request receives an OPSFLOW principal:

1. Extract a bearer access token using the configured transport policy; reject missing, malformed or ambiguous credentials.
2. Verify the token signature using a strict algorithm allowlist and trusted issuer JWKS. Support key rotation safely; do not accept arbitrary key material or remote key URLs from token headers.
3. Validate exact configured issuer and intended API audience.
4. Validate expiry and not-before claims with a small documented clock-skew allowance; reject tokens outside their validity window.
5. Validate token type and required scopes/claims according to the provider's access-token profile.
6. For OIDC login, validate the ID token and authentication transaction separately, including nonce, state and PKCE as applicable. A nonce is not assumed to be a generic access-token claim.
7. Map the verified (issuer, subject) pair to one internal OPSFLOW user. Never map identity by email alone or auto-link accounts solely because email addresses match.
8. Check internal user status. The tenant guard must separately resolve an active membership and required permissions for the requested organization.
9. Attach only the internal principal { userId, authSubject } to the request. Never copy client-supplied user or tenant IDs into trusted context.

## 4. Session and browser security decisions

Before enabling browser login, document and test:

- Authorization Code + PKCE; no implicit flow and no resource-owner password flow.
- State and nonce generation, storage and one-time validation.
- Secure, HttpOnly, SameSite cookie strategy if cookies are used; CSRF protections for state-changing requests.
- Access-token lifetime, refresh-token rotation/reuse detection and logout semantics.
- CORS allowlists, redirect URI allowlists and secure callback handling.
- MFA policy for organization administrators and platform-support operators.
- Rate limits and abuse controls for authentication and recovery endpoints.
- Session revocation behavior after user suspension, membership removal or security events.

## 5. Key rotation, outage and incident handling

- Cache JWKS only for a bounded period and refresh on an unknown key ID with rate limiting.
- Accept only configured issuer keys and approved signing algorithms.
- Define behavior for provider outage, stale keys, compromised keys and emergency issuer/audience changes.
- Fail closed when token verification cannot be completed; never fall back to decoded claims or a shared bypass credential.
- Keep credentials and provider secrets in a managed secret store, rotate them and exclude them from logs.
- Monitor verification failures, unknown key IDs, issuer/audience mismatches and unusual authentication volume without logging raw tokens.
- Document account recovery, incident response and provider exit procedures.

## 6. Verification test matrix

The concrete adapter must have automated tests for:

- Valid token with expected issuer, audience, signature and time window.
- Invalid signature, unsupported algorithm, unknown key ID and key rotation.
- Wrong issuer, wrong audience, expired token and not-yet-valid token.
- Malformed token, wrong token type and missing required scope/claim.
- OIDC state/nonce/PKCE failures in the login transaction.
- Unmapped issuer/subject pair, suspended internal user and duplicate email with a different subject.
- Provider/JWKS outage and bounded refresh behavior.
- No principal attachment on any failure; no secrets or token material in logs.
- Tenant guard still denies inactive membership, missing permission and cross-tenant access after successful authentication.

## 7. Provider-neutral verifier implementation

The API now includes a provider-neutral RS256 access-token verifier and request middleware. Configure `OIDC_ISSUER`, `OIDC_AUDIENCE` and `OIDC_JWKS_URL` only after selecting a provider and confirming its access-token profile. The verifier requires `typ=at+jwt`, a trusted HTTPS JWKS URL, exact issuer/audience, a valid signature, expiry and not-before checks, and a bounded JWKS cache. It does not trust token-supplied key URLs or embedded JWKs. The middleware maps the verified `(issuer, subject)` pair to an existing internal `User.authSubject` value in the form `issuer|subject`; it never provisions or links users by email. Missing bearer credentials leave the request unauthenticated so protected routes deny access through `TenantAccessGuard`; malformed or invalid bearer credentials fail closed.

This is a provider-neutral access-token verification boundary, not a complete login/session product. The selected provider must explicitly support RS256 `at+jwt` access tokens or a separately reviewed adapter/profile must be implemented. No provider is selected by this change.

## 8. Current implementation status

Implemented:
- Provider-neutral IdentityProviderAdapter interface.
- VerifiedIdentityClaims shape containing issuer and subject.
- Internal AuthenticatedPrincipal and tenant authorization guard.
- Tests for tenant membership and permission enforcement.

Not implemented and production-blocking:
- Provider selection and provider-specific interoperability verification; a strict provider-neutral RS256 `at+jwt` verifier now exists, but it must be validated against the selected provider's actual token profile.
- Browser/mobile authorization-code callback, state/nonce/PKCE transaction and account onboarding; the API middleware now attaches a principal only after signature verification and exact issuer/subject mapping.
- Session lifecycle, refresh/revocation, MFA, CSRF and account recovery.
- Provider outage and key-rotation integration tests against the selected provider; verifier unit tests cover signature, issuer, audience, time, token type and JWKS outage.

Do not describe OPSFLOW as having production authentication until these items are implemented and independently verified.
