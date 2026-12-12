# OPSFLOW Operations Runbook

**Status:** deployment template — not evidence of a completed production deployment or restore exercise.

This runbook describes the minimum operational controls for a production OPSFLOW deployment. Replace every environment-specific placeholder and obtain an owner-approved recovery objective before production launch.

## 1. Production readiness gates

Do not enable production traffic until all of the following are true:

- [ ] Production identity provider and OIDC/session lifecycle are approved and issue #24 is complete.
- [ ] Hosting region, database region, data residency, privacy and retention requirements are approved.
- [ ] API and web origins use HTTPS; `CORS_ORIGINS` contains only exact approved web origins.
- [ ] `DATABASE_URL`, `OPSFLOW_API_URL` and identity-provider secrets are stored in a managed secrets service, not source control.
- [ ] PostgreSQL backups are encrypted, off-site and access-controlled.
- [ ] RPO, RTO, backup frequency and retention are approved by the service owner.
- [ ] Restore rehearsal has completed successfully in an isolated environment.
- [ ] Health checks, alerts, incident ownership and rollback procedures are tested.
- [ ] Tenant-isolation, permission and audit tests pass for the release candidate.

Production authentication remains disabled until the identity-provider decision and implementation gates are complete.

## 2. Recovery objectives and ownership

Record these values before go-live; do not infer them from development defaults.

| Control | Required decision |
|---|---|
| Service owner / incident commander | Named primary and backup |
| Recovery Point Objective (RPO) | Approved maximum data-loss window |
| Recovery Time Objective (RTO) | Approved maximum restoration window |
| Backup frequency | Derived from the approved RPO |
| Retention period | Approved by privacy, legal and service owner |
| Backup storage region | Approved data-residency location |
| Encryption key owner | Named key custodian and break-glass process |
| Restore approver | Named person authorized to approve cutover |

## 3. Backup procedure

Use a trusted PostgreSQL client version compatible with the deployed PostgreSQL major version. Run backup jobs from a restricted host or managed backup service with access to the database and encrypted backup destination.

Use a dedicated `BACKUP_DATABASE_URL` in standard PostgreSQL/libpq URI format, supplied by the secrets manager. It must not contain Prisma-only query parameters such as `?schema=public`; keep the normal Prisma `DATABASE_URL` separate.

Example manual logical backup:

```bash
set -euo pipefail
umask 077

: "${BACKUP_DATABASE_URL:?BACKUP_DATABASE_URL must be supplied by the secrets manager}"
backup_dir="${BACKUP_WORK_DIR:-/var/backups/opsflow}"
mkdir -p "$backup_dir"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
backup_file="$backup_dir/opsflow-$timestamp.dump"

pg_dump "$BACKUP_DATABASE_URL" \
  --format=custom \
  --no-owner \
  --no-acl \
  --file="$backup_file"

sha256sum "$backup_file" > "$backup_file.sha256"
pg_restore --list "$backup_file" >/dev/null

printf 'Backup created and archive listing verified: %s\n' "$backup_file"
```

The example creates a local restricted backup file. It does **not** encrypt, upload, retain or schedule the backup. Before production use:

1. Encrypt the backup with an approved KMS-backed or equivalent encryption process before it leaves the restricted host.
2. Upload it to an approved off-site object store with server-side encryption, least-privilege access and immutable retention where required.
3. Store the checksum and backup metadata separately from the database credentials.
4. Verify upload completion and archive readability.
5. Apply the approved retention policy; keep encryption keys available for the full retention period.
6. Alert on missing, late, corrupt or inaccessible backups.
7. Never commit database dumps, encryption keys, credentials or production data to Git.

A database snapshot or provider-managed point-in-time recovery may complement logical dumps, but its configuration and restore process must be separately documented and tested.

## 4. Restore rehearsal

Perform restore rehearsals only in an isolated, access-controlled environment. Never restore over production as an experiment.

1. Obtain an approved backup and its separately stored checksum.
2. Verify the checksum before decryption or restore:

   ```bash
   sha256sum --check "$BACKUP_FILE.sha256"
   ```

3. Decrypt into a restricted temporary directory using the approved key-management procedure. Do not put key material on the command line or in shell history.
4. Provision a new, empty PostgreSQL database using the supported major version and approved network controls.
5. Restore the archive into that empty database:

   ```bash
   : "${RESTORE_DATABASE_URL:?Set an isolated restore database URL}"
   pg_restore \
     --no-owner \
     --no-acl \
     --exit-on-error \
     --dbname="$RESTORE_DATABASE_URL" \
     "$BACKUP_FILE"
   ```

6. Point a non-production OPSFLOW API instance at the restored database using an isolated configuration.
7. Validate the Prisma schema and apply only the migrations appropriate to the release being restored:

   ```bash
   pnpm --filter @opsflow/api prisma:validate
   pnpm --filter @opsflow/api db:migrate:deploy
   ```

8. Verify API health and readiness, read-only operations queries, audit history and representative tenant-scoped records.
9. Run the automated tenant-isolation, authorization and operations E2E suites against the restored environment.
10. Record backup timestamp, restore duration, validation results, data checks, gaps and approver. Compare actual recovery point/time with the approved RPO/RTO.

Do not use `--clean` or `--if-exists` against a live or shared database. If a non-empty isolated restore target must be reused, explicitly verify its identity and obtain approval before any destructive restore.

## 5. Deployment and migration controls

- Deploy immutable application artifacts from a reviewed commit whose CI checks passed.
- Use a managed secret store for runtime configuration; rotate credentials through the approved process.
- Configure exact CORS origins. CORS is not an authorization control; tenant guards and permissions remain authoritative.
- Confirm TLS termination and HSTS behavior at the public edge.
- Back up the database before a production schema migration.
- Prefer expand/contract migrations: add compatible structures first, deploy code that can handle both versions, migrate data, then remove obsolete structures in a later release.
- Do not assume database migrations are automatically reversible. Use a forward fix or restore plan rather than improvising a destructive down migration.
- Verify API health/readiness and web route smoke checks after deployment.
- Roll back the application artifact only when it is compatible with the current schema. If schema compatibility is uncertain, stop and follow the approved recovery plan.

## 6. Monitoring and incident response

Monitor and alert on at least:

- API health and readiness failures.
- HTTP 5xx rate, latency percentiles and request volume.
- Database availability, connection saturation, storage and migration failures.
- Authentication failures, denied permissions and unusual authorization patterns.
- Backup age, backup job failures, checksum failures and restore-test age.
- Notification delivery/backlog once external delivery channels are implemented.
- Application restarts, resource saturation and deployment failures.

For a suspected data or tenant-isolation incident:

1. Notify the incident commander and security owner.
2. Preserve relevant audit records and application/database logs under the approved retention policy.
3. Restrict affected access or writes only under the incident commander’s authority; preserve evidence.
4. Do not copy production records into tickets, chat or development environments.
5. Assess tenant scope, data integrity and legal/privacy notification obligations.
6. Recover using the approved restore/cutover plan, then verify tenant isolation and audit continuity.
7. Record timeline, impact, decisions, corrective actions and follow-up owners.

## 7. Release checklist

- [ ] Release commit and CI run SHA match.
- [ ] Production authentication and session lifecycle are enabled only after issue #24 approval.
- [ ] Environment variables and secrets are present in the managed secret store.
- [ ] CORS origins and TLS settings match the approved deployment.
- [ ] Backup completed and verified before migration.
- [ ] Migration plan and rollback compatibility reviewed.
- [ ] Health/readiness and web/API smoke tests pass after deployment.
- [ ] Alerts and incident contacts are active.
- [ ] Release owner approves traffic cutover.

## 8. Evidence log

Record each production deployment and restore rehearsal in the organization’s approved operations system. At minimum capture:

- Release commit SHA and CI run URL.
- Deployment environment and UTC start/end time.
- Migration identifier and result.
- Backup identifier, timestamp and checksum (never the secret or encryption key).
- Restore-test database identifier (never production data in a public record).
- Health checks, tenant-isolation test results and approver.
- Incidents, deviations and corrective actions.

This repository contains the runbook template only. No production backup schedule, retention policy, RPO/RTO, restore exercise, deployment or operational alerting is claimed complete.
