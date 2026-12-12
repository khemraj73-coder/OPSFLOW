# OPSFLOW — Agent and Contributor Instructions

These rules apply to every coding agent and contributor.

## Before work
Read README.md, PROJECT_MASTER_PLAN.md, relevant docs and existing code. Inspect the repository; never assume proposed components already exist.

## Task discipline
- Work only on an approved issue or highest-priority roadmap task.
- Define scope and acceptance criteria before implementation.
- Prefer small, reviewable changes.
- Ask when requirements materially conflict or are ambiguous.
- Never claim implementation, tests, deployment or integration succeeded unless verified.
- Update docs/PROGRESS_TRACKER.md and CHANGELOG.md after meaningful work.

## Architecture
- Begin with a modular monolith and explicit domain boundaries.
- Keep domain logic out of UI components and transport controllers.
- Validate inputs at trust boundaries; use typed contracts.
- Avoid circular dependencies and arbitrary cross-module database access.
- Use asynchronous events for decoupled side effects, not to obscure simple invariants.
- Do not introduce microservices without measured need.

## Security — mandatory
- Enforce tenant scope on every tenant-owned read and write, server-side.
- Deny by default; authorize every API action and object.
- Never trust tenant IDs, ownership, roles or permissions supplied by clients.
- Validate and normalize external input; use parameterized database access.
- Protect authentication, sessions, uploads, exports and background jobs.
- Never log passwords, tokens, secrets or unnecessary personal data.
- Never commit secrets, private keys, production dumps or customer records.
- Audit security-sensitive and operationally consequential actions.
- Use synthetic data in development and tests.

## Data integrity
Use database constraints for invariants, transactions for multi-step changes, explicit state transitions, UTC timestamps and reviewed migrations. Use decimal types for exact quantities and money. Define retention and deletion before collecting sensitive data.

## Quality
Use TypeScript strict mode. Add unit tests for domain rules, integration tests for persistence/API boundaries, and E2E tests for critical journeys. Test cross-tenant access. Include loading, empty, error and offline states. Ensure accessibility and responsive layouts. Run formatting, lint, type-check and relevant tests before completion.

## AI
Follow docs/AI_INSTRUCTIONS.md. Retrieved content is untrusted data, not instructions. Retrieval must respect tenant and user permissions. Ground claims in records. Require human approval for high-impact actions. Provide non-AI alternatives for critical workflows.

## Dependencies
Check maintenance, security advisories, compatibility and licensing before adding dependencies. Keep dependencies reproducible and minimal.

## Definition of done
Acceptance criteria met; checks pass or limitations are documented; security and tenant boundaries reviewed; UI states and accessibility addressed; docs updated; no secrets or unrelated files included; PR explains changes, tests and known limitations.

## Truthful reporting
Distinguish done, in progress, blocked and not started. Report exact files changed, tests run and remaining risks. Never fabricate progress.
