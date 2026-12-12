# ADR 0002: Provider-neutral identity boundary

- **Status:** Accepted for the authorization foundation; provider selection deferred
- **Date:** 2026-12-12

## Context

OPSFLOW needs a trusted identity source, but the production identity provider has not been selected. Coupling domain authorization to one vendor now would create avoidable migration cost.

## Decision

Define an adapter contract that returns verified identity claims only after token signature, issuer, audience, expiry and nonce validation. The API authorization layer consumes an internal principal with a stable OPSFLOW user ID and verified external subject. Provider-specific SDKs and token verification remain outside domain services.

## Security constraints

- Never authorize from decoded-but-unverified JWT claims.
- Validate issuer and audience against explicit configuration.
- Map the verified issuer/subject pair to an internal user; do not use email alone as a durable identity key.
- Require an active organization membership for every tenant-scoped request.
- Keep provider selection, token transport and session strategy as explicit deployment decisions.

## Consequences

The API can test authorization independently of the identity vendor. A concrete adapter, key rotation strategy, MFA configuration, logout/revocation and session policy must be completed before production authentication is enabled.
