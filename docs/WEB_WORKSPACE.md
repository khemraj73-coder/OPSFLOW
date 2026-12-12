# Web Workspace

## Current shell
The Next.js root page provides a responsive operational workspace frame:
- Desktop sidebar and compact mobile navigation.
- Operations overview and four metric placeholders.
- Task, digital handover and incident workflow entry points.
- Workspace connection state and recent-activity empty state.

## Resilience and accessibility
Dedicated module routes provide a shared accessible loading skeleton and a recoverable route-level error boundary. The loading state announces progress to assistive technology, respects reduced-motion preferences and uses no customer data. The error state offers an explicit retry and return-to-overview action without exposing internal error details.

## Data integrity
The page intentionally displays em dashes and explicit no-live-data messaging. It must not display invented counts, sample customer data or pretend that a user is authenticated. API-backed data remains unavailable until a trusted server-side session is delivered through the production authentication work tracked in issue #24.

## Server-side API boundary
The web app includes `src/lib/server-api.ts`, a server-only, tenant-scoped API client. It accepts only a verified `ServerSession` supplied by a future authentication adapter, checks expiry and the database UUID format of the organization identifier, binds every request to the session organization, requires HTTPS outside localhost development, disables caching/redirects/ambient credentials, and attaches the access token only to the server-side request. It does not read browser storage or invent a cookie/session format. A real session resolver remains blocked on issue #24.

## Integration requirements
- Use server-side session/cookie handling; never store access or refresh tokens in browser localStorage/sessionStorage.
- Resolve organization context on the server and enforce tenant permissions in the API on every request.
- Treat browser UI visibility as presentation only; backend guards remain authoritative.
- Add loading, empty, error and permission-denied states to each data view.
- Add Playwright browser E2E after the secure sign-in/session lifecycle exists.
- Keep tenant metrics data-backed and scoped to the active organization.

## Available module routes
The workspace uses a shared server-rendered shell for consistent navigation, active-route semantics and page context. It has dedicated `/tasks`, `/handovers`, `/incidents`, `/audit`, `/administration` and `/notifications` routes; unsupported module slugs are rejected with a non-streamed 404. The audit preview describes the `audit:read`-protected API but does not display data until a trusted session is available. The organization administration preview outlines the `members:read`, `roles:read`, `members:manage` and `roles:manage` API foundations without exposing member data or enabling mutations before a trusted session is available. These module previews describe the delivered API capabilities and the secure integration steps, but intentionally show no fabricated records or active mutation controls. Live data/actions remain blocked until issue #24 delivers a trusted server-side session. The overview cards and navigation link to these routes.
