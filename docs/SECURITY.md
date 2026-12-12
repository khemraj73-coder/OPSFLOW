# OPSFLOW — Security Baseline

Security is a release requirement. This baseline does not claim certification or legal compliance.

## Identity and sessions
Use established authentication standards/provider. Plan MFA for privileged accounts, recovery and session revocation. Use secure HttpOnly SameSite cookies when using cookie sessions. Rate-limit login and recovery. Never store plaintext passwords.

## Authorization
Deny by default. Enforce permissions in API/domain layers. Scope object queries to verified organization membership. Separate platform and tenant administration. Check access for attachments, exports, reports and background jobs. Test horizontal and vertical privilege escalation.

## Tenant isolation
Resolve tenant context from verified membership. Never trust client organization IDs alone. Use composite constraints where possible. Consider PostgreSQL RLS as defense in depth. Automate cross-tenant tests for every module. The API tenant-access guard requires a verified internal principal, resolves an active membership for the organization path parameter, derives permission keys from assigned roles and denies by default. Route handlers must opt in with the guard; health endpoints remain public liveness/readiness probes.

## Application protection
Validate inputs, encode outputs, use parameterized queries, protect against CSRF/XSS/SSRF/injection/IDOR. The API parses and validates `CORS_ORIGINS` at startup; invalid entries prevent startup. It uses an exact allowlist (no wildcard and no credentialed CORS); unset means no cross-origin browser access. Production origins must be HTTPS. The API and web app set baseline anti-sniffing, frame, referrer and permissions headers; production adds HSTS. API responses are marked `Cache-Control: no-store`. Configure TLS, request limits and a deployment-specific Content Security Policy after validating Next.js nonce requirements. Patch dependencies. Scan dependencies and images. Validate uploads, scan malware and use private storage with short-lived signed URLs.

## Secrets and encryption
Use environment-specific secret management. Never commit real credentials. Encrypt transport and sensitive data at rest with managed keys. Redact tokens and personal data from logs. Define key rotation and incident response.

## Audit and monitoring
Audit role/membership changes, task and incident transitions, handover submission/acknowledgement, exports, integrations and AI actions. Record actor, tenant, action, target, timestamp and correlation ID without unnecessary sensitive payloads. Monitor auth anomalies, authorization failures, unusual exports, rate limits and service health.

## Operations
Separate environments and credentials. Back up database and object storage; test restoration. Define RPO/RTO with customers. Maintain incident response and vulnerability patch procedures. Threat-model before external launch.

## Release checklist
- [ ] No secrets or customer data committed
- [ ] Authentication and MFA reviewed
- [ ] Authorization and tenant tests pass
- [ ] Upload/export controls reviewed
- [ ] Dependency/container scans pass
- [ ] Backup restore test completed
- [ ] Logs/alerts avoid sensitive leakage
- [ ] Privacy, retention and data residency reviewed
- [ ] Security review and known-risk sign-off recorded
