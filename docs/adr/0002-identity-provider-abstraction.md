# ADR 0002: Provider-neutral identity boundary

- **Status:** Accepted for the authorization foundation; provider selection deferred
- **Date:** 2026-12-12

## Context

OPSFLOW needs a trusted identity source, but the production identity provider has not been selected. Coupling domain authorization to one vendor now would create avoidable migration cost.

## Decision

Define a provider-neutral adapter contract that returns verified identity claims only after validating the configured access-token profile. The API authorization layer consumes an internal principal with a stable OPSFLOW user ID and verified external issuer/subject pair. Provider-specific SDKs and token verification remain outside domain services.

The production selection criteria, token verification sequence, session security decisions and test matrix are maintained in [Identity Provider Selection and Production Verification Plan](../IDENTITY_PROVIDER_SELECTION.md).

## Security constraints

- Never authorize from decoded-but-unverified JWT claims.
- Validate signature, algorithm allowlist, exact issuer, intended audience, expiry, not-before and token type according to the configured access-token profile.
- Validate OIDC ID-token nonce, state and PKCE in the authentication transaction where applicable; do not assume nonce is a generic access-token claim.
- Map the verified issuer/subject pair to an internal user; do not use email alone as a durable identity key.
- Require an active organization membership and explicit permission for every tenant-scoped request.
- Fail closed if verification or trusted-key retrieval cannot be completed.
- Keep provider selection, token transport and session strategy as explicit deployment decisions.

## Consequences

The API can test authorization independently of the identity vendor. A concrete adapter, request principal attachment, key rotation strategy, MFA configuration, logout/revocation and session policy must be completed before production authentication is enabled.
