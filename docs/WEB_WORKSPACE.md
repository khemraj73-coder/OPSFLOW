# Web Workspace

## Current shell
The Next.js root page provides a responsive operational workspace frame:
- Desktop sidebar and compact mobile navigation.
- Operations overview and four metric placeholders.
- Task, digital handover and incident workflow entry points.
- Workspace connection state and recent-activity empty state.

## Data integrity
The page intentionally displays em dashes and explicit no-live-data messaging. It must not display invented counts, sample customer data or pretend that a user is authenticated. API-backed data remains unavailable until a trusted server-side session is delivered through the production authentication work tracked in issue #24.

## Integration requirements
- Use server-side session/cookie handling; never store access or refresh tokens in browser localStorage/sessionStorage.
- Resolve organization context on the server and enforce tenant permissions in the API on every request.
- Treat browser UI visibility as presentation only; backend guards remain authoritative.
- Add loading, empty, error and permission-denied states to each data view.
- Add Playwright browser E2E after the secure sign-in/session lifecycle exists.
- Keep tenant metrics data-backed and scoped to the active organization.

## Server-side API boundary
The web app now includes `src/lib/server-api.ts`, a server-only, tenant-scoped API client. It accepts only a verified `ServerSession` supplied by a future authentication adapter, checks expiry, binds every request to the session organization, requires HTTPS outside localhost development, disables caching/redirects/credentials, and attaches the access token only to the server-side request. It does not read browser storage or invent a cookie/session format. A real session resolver remains blocked on issue #24.

## Routes planned
The current implementation uses in-page workflow anchors as the shell foundation. Dedicated task, handover, incident and notification routes are added alongside their authenticated data integration.
