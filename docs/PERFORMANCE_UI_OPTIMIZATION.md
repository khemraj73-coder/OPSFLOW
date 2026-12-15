# OPSFLOW Performance & UI Optimization Plan

**Status:** Source audit completed; implementation and runtime measurements pending.  
**Branch:** `perf/ui-performance-baseline`  
**Scope:** Next.js workspace, NestJS API, PostgreSQL/Prisma. Preserve the existing MVP scope and security model.

## 1. Current architecture confirmed

- pnpm/Turborepo TypeScript monorepo.
- Next.js 15.5.3, React 19.1.1 web application.
- NestJS API and PostgreSQL/Prisma data layer.
- Existing task, handover, incident, notification and audit foundations.
- The workspace shell is currently a server-compatible component (no client directive in the inspected file).
- The current UI uses CSS-only layout and interactions, responsive breakpoints, and a sticky desktop top bar.

Do not replace this architecture with a desktop wrapper or rewrite it in Rust. Keep Rust out of the browser UI; use it only if later profiling identifies a justified CPU-intensive native component.

## 2. Source-audit findings (not runtime measurements)

| Area | Observed in source | Optimization direction |
|---|---|---|
| Workspace shell | Navigation is a small static array rendered with Next Link; no client state in the inspected component | Keep it server-rendered; do not add client state for static navigation |
| Styling | Global stylesheet contains the complete shell and module styles | Keep CSS; split only if route-level CSS ownership measurably reduces transferred/parsed CSS |
| Motion | Navigation and workflow cards use short CSS transitions; workflow cards translate on hover | Respect reduced-motion preferences and avoid adding continuous animation |
| Top bar | Desktop backdrop blur is used | Benchmark on lower-end mobile; remove or reduce blur only if it causes measurable paint/compositing cost |
| Responsive layout | Mobile navigation is horizontally scrollable; grids collapse at narrow widths | Preserve and test at 320px, 360px, 390px, tablet and desktop |
| Runtime dependencies | Web app runtime dependencies are Next, React and React DOM | Avoid adding charting, animation, icon or state libraries without a concrete MVP requirement |

## 3. Performance principles

1. Keep static pages and shell components as Server Components by default.
2. Add `'use client'` only at the smallest interactive boundary.
3. Avoid polling by default. Use request-on-navigation, bounded refresh intervals, or event-driven updates only where the feature needs them.
4. Fetch only the fields and records needed for the current screen; paginate activity and history.
5. Keep database queries tenant-scoped, indexed, bounded and permission-checked on the server.
6. Avoid N+1 query patterns; select explicit fields and use measured query plans before adding indexes.
7. Cache only safe, tenant-aware, permission-aware data. Never allow one tenant's response to be reused for another.
8. Defer non-critical modules and expensive visualizations until opened.
9. Prefer CSS and small inline/vector icons over large image assets or animation libraries.
10. Keep loading, empty, error and success states visually consistent without expensive client-side state machinery.

## 4. Proposed acceptance targets (must be measured)

These are engineering goals, not claims about current performance:

- Lighthouse mobile Performance: target 90+ on a documented, repeatable test environment.
- Core Web Vitals: LCP <= 2.5s, INP <= 200ms, CLS <= 0.1 at the 75th percentile when real-user measurement is available.
- Initial JavaScript: keep route-specific client JavaScript minimal; establish a baseline before setting a hard byte budget.
- No unbounded polling, unbounded in-memory collections, or unpaginated operational history.
- No regression in task, handover acknowledgement, incident, notification, tenant isolation or authorization tests.
- Mobile usability at 320px width without horizontal page overflow.

## 5. Measurement before optimization

Record before/after results using the same environment and test data:

- `pnpm --filter @opsflow/web build`
- `pnpm --filter @opsflow/web typecheck`
- `pnpm --filter @opsflow/web lint`
- `pnpm --filter @opsflow/web test`
- Lighthouse mobile runs on overview, tasks, handovers and incidents.
- Browser performance traces for navigation, initial load and a representative data refresh.
- API p50/p95 latency and PostgreSQL query duration for dashboard, task list, handover list and incident list.
- Browser memory after a cold load and after navigating across all MVP modules.

Do not report RAM, latency or speed improvements unless the measurements and environment are recorded.

## 6. UI quality and accessibility

- Preserve the current dark visual identity while improving spacing, typography hierarchy, contrast and consistency.
- Add a light theme only as a deliberate product feature, not by duplicating ad-hoc CSS overrides.
- Provide visible keyboard focus, semantic landmarks, accessible names and status announcements.
- Support `prefers-reduced-motion`; transitions must not be required to understand state.
- Ensure touch targets, mobile navigation and forms are practical on small screens.
- Keep decorative graphics lightweight and avoid large background images.

## 7. Safe implementation sequence

1. Capture baseline build, Lighthouse, browser trace, API latency and memory measurements.
2. Audit route components for unnecessary client boundaries, duplicate requests and oversized payloads.
3. Optimize the dashboard and one end-to-end task flow; measure again.
4. Optimize handover and incident flows without changing business rules or authorization.
5. Add pagination and query/index improvements only where query plans and measurements justify them.
6. Run all existing CI and critical workflow tests; add regression tests for each optimization.
7. Open a reviewable PR. Do not merge or deploy until CI, security and product acceptance gates pass.

## 8. Explicit non-goals

- No wholesale framework rewrite.
- No removal of tenant isolation, audit history, permission checks or existing APIs.
- No fake performance claims or unverified RAM budgets.
- No production authentication/deployment claims; OPSFLOW remains not production-ready until its separately documented readiness requirements are met.
