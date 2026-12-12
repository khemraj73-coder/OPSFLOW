# OPSFLOW — Identity provider budget and pilot assumptions

**Decision status:** Planning baseline only; no provider, subscription, production tenant, or paid commitment approved.
**Last reviewed:** 2026-12-13

## Pilot planning envelope

| Item | Working assumption | Guardrail |
|---|---:|---|
| Monthly active users (MAU) | 100–250 | Revisit after the first measured pilot month |
| Identity-service spend | US$0 target; US$50/month hard planning ceiling | No automatic upgrade or paid commitment |
| Enterprise SSO / SCIM | Not included in baseline | Price per customer connection before enabling |
| Custom identity domain | Not included in baseline | Requires separate approval if it pushes total over cap |
| Environment | Free/staging environment for integration and automated tests | No real customer data in test tenants |

The US$50 ceiling applies to the identity provider only. It does not include hosting, database, email delivery, monitoring, backups, support, tax, or payment fees. These must be budgeted separately before production launch. The MAU range is a planning assumption, not observed usage or a vendor quota.

## Provider evaluation shortlist

1. **WorkOS AuthKit — first POC candidate, not selected.** Official pricing currently advertises AuthKit free up to 1 million MAUs and free staging. Enterprise SSO and Directory Sync are separately priced per connection; the pricing page lists US$125 per connection for the first 1–15 connections, and custom domain is US$99/month. This can fit a basic pilot but not necessarily an enterprise SSO/SCIM pilot.
2. **Auth0 — comparison candidate.** Official FAQ says Free supports up to 25,000 MAUs; paid B2B Essentials pricing starts at US$150/month (as of October 2026), above this planning ceiling. Feature availability differs by plan.
3. **ZITADEL Cloud — comparison candidate.** Official pricing lists Free with 100 daily active users and Pro starting at US$100/month with 25,000 DAU included, above this planning ceiling.

Pricing changes and plan entitlements must be rechecked immediately before any purchase or production configuration. MAU and DAU are different billing measures and must not be compared as if equivalent.

## Technical acceptance gates (mandatory)

- Keep the current API verifier contract: RS256 and typ=at+jwt. Prove the selected provider's access-token profile against the real staging issuer/JWKS. Do not relax validation to make a provider fit.
- Use OIDC Authorization Code + PKCE with state and nonce validation.
- Verify ID tokens separately; never accept an ID token as an API access token.
- Link identities only to pre-provisioned OPSFLOW users using an explicit stable issuer/subject mapping. Never auto-link on email alone.
- Keep tokens server-side; use Secure, HttpOnly, SameSite cookies and server-side sessions.
- Implement refresh rotation/reuse detection, logout/revocation, CSRF protection, MFA policy, recovery, rate limits, JWKS rotation and outage handling.
- Test suspended users, revoked sessions, cross-tenant access, callback replay, nonce/state mismatch and token expiry.
- Production stays disabled until security review and full integration/browser E2E pass.

## Decision and spend controls

- WorkOS AuthKit is the first integration POC because the advertised core AuthKit and staging tiers fit a low-cost evaluation. This is only a test order, not a final vendor decision.
- Do not create a paid subscription, enter billing details, enable production connections, or provision a live tenant without a separate explicit approval.
- If SSO/SCIM is required for the pilot, pause and present the per-connection quote and revised total budget before proceeding.
- Reassess MAU, organization count, SSO/SCIM need, data residency, DPA/subprocessors, support SLA, export/deletion and total cost before production approval.

## Official pricing references

- WorkOS: https://workos.com/pricing
- WorkOS staging and production environments: https://workos.com/docs/authkit/environments
- Auth0 pricing FAQ: https://auth0.com/faq
- Auth0 plans: https://auth0.com/pricing
- ZITADEL Cloud pricing: https://zitadel.com/pricing

This document records assumptions for planning and does not constitute a purchase authorization or a compliance assessment.
