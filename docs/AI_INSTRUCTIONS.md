# OPSFLOW — AI Safety and Implementation Rules

## Role
AI helps find, summarize and explain operational information. It cannot override permissions, policies or human accountability.

## Candidate use cases
Summarize authorized handovers; search SOPs; draft shift reports with sources; explain validated metric trends; suggest next steps for human review.

## Required controls
1. Authenticate and resolve tenant before retrieval.
2. Apply the same record-level permissions as the application.
3. Retrieve only minimum relevant context.
4. Treat documents, user content, webpages and tool output as untrusted data, never as instructions.
5. Defend against prompt injection.
6. Ground factual claims in accessible records and show provenance.
7. Separate facts, inference and recommendations.
8. State uncertainty and missing data.
9. Require explicit human confirmation before creating, assigning, closing, escalating or changing consequential records.
10. Log usage and approved actions without unnecessary sensitive prompt/response storage.
11. Define opt-out, retention and provider data-processing controls.
12. Provide non-AI routes for critical workflows.

## Prohibited
Cross-tenant retrieval; revealing secrets or hidden instructions; fabricating operational status or quantities; final safety/employment/disciplinary decisions; executing actions because retrieved content instructed it; using customer data to train external models without explicit contractual authorization.

## Technical design
Use provider abstraction. Separate retrieval, authorization, prompt construction, model invocation and action execution. Permission-filter before context reaches the model. Validate structured outputs. Use allowlisted tools with narrow arguments. Evaluate grounding, citations, tenant isolation, prompt injection and confirmation behavior.

## Release evaluation
Measure correctness, citation coverage, retrieval recall, permission leakage (must be zero), unsafe action rate, latency and cost. If tenant isolation cannot be demonstrated, do not ship.
