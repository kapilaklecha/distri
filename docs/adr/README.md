# Architecture Decision Records

Only ADR-019 is marked `Accepted`. Do not treat the other statuses as approved decisions.

| ADR | Decision | Status |
|---|---|---|
| ADR-001 | Modular monolith with worker processes | Proposed |
| ADR-002 | PostgreSQL authoritative; Redis is not business truth | Required |
| ADR-003 | Transactional outbox and inbox with at-least-once delivery | Required |
| ADR-004 | One destination publication per plan revision and channel | Required |
| ADR-005 | Unknown provider outcome and reconciliation | Required |
| ADR-006 | Fan-out is bounded, resumable, and idempotent | Required |
| ADR-007 | Provider capability snapshots are account and API-version scoped | Required |
| ADR-008 | Rendition reuse rules and compatibility function | Required |
| ADR-009 | Upload lifecycle is separate from publication lifecycle | Required |
| ADR-010 | Asset ownership, references, leases, and retention | Required |
| ADR-011 | Local versus cloud media execution and budget | Open |
| ADR-012 | Exact provider and account launch set with quota approval | Open |
| ADR-013 | 10K/day workload profile, peak multiplier, and SLO | Open |
| ADR-014 | Plan amendment and repost semantics | Open |
| ADR-015 | Default retention and user-original consent | Open |
| ADR-016 | Authorization policy implementation | Open |
| ADR-017 | Queue technology and Redis durability configuration | Validate |
| ADR-018 | Partitioning and archive thresholds | Defer until measured |
| ADR-019 | pnpm workspaces and Turborepo for monorepo tooling (`ADR-010-monorepo-tooling.md`) | Accepted |
