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

## 2A. Initial provider shortlist and regional fit

**Research snapshot:** 12 December 2026. Pricing, service regions and feature entitlements change; re-check the linked vendor pages and obtain written contractual confirmation before procurement. This shortlist is evidence for a decision, not a provider selection.

| Option | Hosting and data location | B2B capabilities | Published pricing snapshot | Main trade-off |
|---|---|---|---|---|
| **Auth0** | Public cloud regions listed by Auth0 include US, UK, Europe, Australia, Japan and Canada. Auth0 describes Private Cloud deployments in 60+ regions, including UAE; private deployment is an enterprise add-on. | Organizations, enterprise SSO, SCIM, MFA, delegated administration and audit-log streaming. | Free plan lists up to 25,000 MAUs. Auth0's FAQ lists B2B Essentials from US$150/month and Professional from US$800/month at 500 MAUs; enterprise/private deployment is custom. | Strong B2B feature set and a possible UAE private-cloud route, but regional private deployment and full data-residency scope require a sales/contract review and likely higher cost. |
| **ZITADEL Cloud / Self-hosted** | Cloud pricing lists EU, US, Switzerland and Australia data-residency choices. Self-hosted can be deployed in an infrastructure region selected by OPSFLOW. | Multi-organization model, OIDC, SAML, MFA/passkeys, identity brokering and audit trail. | Cloud pricing lists Free with 100 daily active users and Pro at US$100/month with 25,000 daily active users included; enterprise cloud/self-hosted is custom. | Attractive standards-based B2B option and self-hosting flexibility. The managed Cloud region list does not currently list Qatar or UAE; self-hosting transfers operations, backup and availability responsibility to OPSFLOW. |
| **WorkOS AuthKit** | WorkOS's published security review says AuthKit customer data is stored in AWS us-east-1, with backups replicated to us-west-2. | Hosted sign-in, sessions, MFA, organizations, SAML/OIDC SSO, SCIM and customer self-service setup. | AuthKit lists up to 1 million MAUs free; enterprise SSO and Directory Sync connections are separately charged. The pricing page lists per-connection rates. | Very strong B2B integration experience and low entry price, but the currently published US storage/backup locations may not satisfy Qatar/GCC residency requirements. Obtain a DPA and regional commitment before considering it. |
| **Keycloak (self-hosted)** | Run in a cloud region or data center selected and operated by OPSFLOW. | Standards-based OIDC, OAuth 2.0 and SAML; supports federation with external identity providers. | Open-source software has no per-MAU SaaS subscription; infrastructure, operations, support and security maintenance are OPSFLOW costs. | Maximum hosting control and portability, but OPSFLOW must operate high availability, upgrades, patching, backups, monitoring, abuse protection and recovery. |

Official references:
- Auth0 [pricing](https://auth0.com/pricing), [cloud deployment and regions](https://auth0.com/platform/cloud-deployment), and [B2B FAQ](https://auth0.com/faq).
- ZITADEL [pricing and data residency](https://zitadel.com/pricing), [deployment options](https://zitadel.com/docs), and [features](https://zitadel.com/features).
- WorkOS [AuthKit environments and pricing](https://workos.com/docs/authkit/environments), [pricing](https://workos.com/pricing), and [published data storage/security review](https://workos.com/blog/workos-security-review).
- Keycloak [protocol overview](https://www.keycloak.org/securing-apps/overview) and [production/deployment guides](https://www.keycloak.org/guides.html).

### Qatar/GCC residency decision

If OPSFLOW customer identity data, authentication profiles, audit logs or backups must remain in Qatar/GCC, do not assume a provider's general "regional hosting" statement is sufficient. Confirm the exact region, backup/replica locations, support access, telemetry/log locations, subprocessors, deletion timelines and contractual commitments.

Based on the currently published information:
- Auth0 Private Cloud lists UAE among its possible deployment regions, but the actual tenant region and scope must be confirmed contractually.
- ZITADEL Cloud lists EU, US, Switzerland and Australia; self-hosting is the route to a customer-selected Qatar/GCC region.
- WorkOS currently documents US primary storage and US backup replication, so it should be treated as unsuitable if strict local residency is mandatory unless WorkOS confirms a compliant alternative in writing.
- Keycloak can be hosted in a selected region, but the operational responsibility remains with OPSFLOW.

### Mandatory access-token compatibility gate

The existing OPSFLOW verifier requires an RS256 access token with `typ=at+jwt`, exact issuer/audience, trusted JWKS and a stable `iss|sub` mapping. Do **not** assume that a provider's default access token uses this exact profile. During a staging proof-of-concept, obtain a real access token and verify its header, issuer, audience, scopes, lifetime, JWKS rotation and revocation behavior. If the provider uses a different documented profile, implement and test an explicit provider adapter/profile; never accept an ID token as an API access token or weaken verification to accept arbitrary JWTs.

### Decisions required before implementation

1. **Data residency:** Must all identity data and backups remain in Qatar/GCC, or are named regions such as UAE, EU or US contractually acceptable?
2. **Operating model:** Is a fully managed identity service required, or can OPSFLOW operate Keycloak/ZITADEL in its own infrastructure?
3. **Enterprise requirements:** Are customer-managed SAML/OIDC SSO and SCIM provisioning required in the first release, or can they be a later enterprise tier?
4. **Scale and budget:** What are the expected active users and maximum monthly identity-provider budget, including enterprise connections and support?
5. **Ownership:** Who will own provider billing, production tenant configuration, security notices and break-glass administration?

No vendor is selected by this document. The implementation remains blocked until the service owner approves the hosting/data-residency model and a provider passes the token-profile proof-of-concept.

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


## 9. Service-owner decisions recorded — 13 December 2026

The service owner has approved the following direction:

- **Data residency:** No strict Qatar/GCC-only residency requirement. EU, US and other provider-supported regions may be considered, subject to privacy, contract and customer obligations.
- **Operating model:** Prefer a fully managed identity service to reduce infrastructure operations and accelerate delivery. Self-hosted Keycloak/ZITADEL is not the default direction.

These approvals narrow the shortlist but do not select a vendor or authorize a production tenant, paid plan or contract.

### Managed-provider evaluation focus

Prioritize managed options with B2B organizations, hosted sign-in, MFA, secure server-side sessions, OIDC/OAuth support, enterprise SSO/SCIM upgrade path, auditability, clear data-processing terms, and pricing that fits the approved budget.

Current evidence to re-check before selection:

- **WorkOS AuthKit:** Strong B2B organization and Next.js-oriented integration story; its public pricing currently advertises User Management free up to 1 million monthly active users, while SSO and Directory Sync are priced per enterprise connection. Confirm custom-domain and session/token integration details.
- **ZITADEL Cloud:** Managed multi-organization OIDC service; public Pro pricing currently starts at US$100/month and includes 25,000 daily active users. Published regions include EU, US, Switzerland and Australia. Confirm support SLA and token profile.
- **Auth0:** Mature managed identity platform with organizations, MFA and enterprise options. Published B2B Essentials pricing currently starts at US$150/month at 500 MAUs; confirm required features, environment and support costs.

Public evidence is not a procurement quote. Feature entitlements, prices, data locations and terms can change.

### Remaining approval gates

1. Confirm whether customer-managed SAML/OIDC SSO and SCIM are required in the first release or can be an enterprise-tier follow-up.
2. Confirm expected monthly active users and maximum monthly identity-provider budget.
3. Run a staging proof-of-concept against OPSFLOW's current API trust boundary. The existing verifier requires RS256 access tokens with `typ=at+jwt`; if the selected service does not issue that profile, implement a narrow, explicitly configured provider adapter and retain strict issuer, audience, signature, expiry, subject mapping and JWKS validation. Never weaken verification or treat an ID token as an API access token.
4. Approve a provider ADR after feature, token-profile, privacy, support and cost evidence is complete.

**Current status:** Managed-service operating model approved; provider selection and production authentication remain pending.
