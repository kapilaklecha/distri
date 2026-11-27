# Feature Registry

`feature-registry.json` is the authoritative progress record. Do not maintain a competing hand-edited progress list.

## Write channel

Do not hand-edit `feature-registry.json`, `templates/*.json`, or `ledger.json`. AI agents must use the tracking scripts for every write:

1. `pnpm run tracking:create <sprint|milestone|ticket> <input.json>` creates a record and appends a ledger entry.
2. `pnpm run tracking:transition <id> <status> [reason]` changes status and appends before and after snapshots.
3. `pnpm run tracking:update <id> <patch.json>` changes allowed evidence fields and appends before and after snapshots.
4. `pnpm run tracking:init` creates the ledger once. It fails if a ledger already exists.
5. `pnpm run tracking:recover` restores the registry from the latest ledger snapshot after an interrupted write.
6. `pnpm run check:tracking` verifies file hashes and the ledger hash chain.

Writes take an exclusive lock, reject stale registry state, append the ledger entry before updating the registry, and verify synchronization after the update. `ledger.json` is append-only. The integrity check fails when a tracked file is changed outside a script, an entry is deleted, or an entry is altered. A deliberate actor with filesystem and ledger access can still rewrite history, so branch protection remains required.

## Planning layers

The registry has three layers:

1. Sprint — a short planning window with one clear goal.
2. Milestone — a small delivery step inside a sprint.
3. Ticket — one implementation unit inside a milestone.

Every ticket belongs to exactly one milestone. Every milestone belongs to exactly one sprint.

## Planning limits

- Maximum milestones per sprint: 3.
- Maximum tickets per milestone: 5.
- Agents plan the whole sprint before they start a ticket.
- Agents do not create unplanned active work.

The limits are stored in `planning`. The validator enforces them.

## Sprint rules

- A sprint has `id`, `title`, `description`, `goal`, `status`, `startDate`, `targetEndDate`, `milestoneIds`, and `exitCriteria`.
- `description` says what changes.
- `goal` says the one outcome at the end of the sprint.
- `exitCriteria` says how a human proves the goal is met.
- Sprint statuses: `PLANNED`, `ACTIVE`, `BLOCKED`, `COMPLETE`, `CANCELLED`.
- A sprint cannot be `COMPLETE` while a milestone is open.

## Milestone rules

- A milestone has `id`, `sprintId`, `title`, `description`, `goal`, `status`, `ticketIds`, and `exitCriteria`.
- `description` says what changes.
- `goal` says the one outcome at the end of the milestone.
- `exitCriteria` says how a human proves the goal is met.
- Milestone statuses: `PLANNED`, `ACTIVE`, `BLOCKED`, `COMPLETE`, `CANCELLED`.
- A milestone cannot be `COMPLETE` while a ticket is open.
- A ticket in an active status requires an `ACTIVE` sprint and a workable milestone.

## Ticket rules

- IDs are stable and never reused.
- Ticket statuses: `DRAFT`, `READY`, `IN_PROGRESS`, `IMPLEMENTED`, `VERIFYING`, `REVIEW`, `DONE`, `BLOCKED`, `DEFERRED`, `CANCELLED`.
- Allowed transitions are encoded in `quality/scripts/lib/registry.mjs`.
- `DONE` requires verified acceptance criteria, passing tests, passing verification, and completed review.
- Dependencies must be complete before work starts unless the item is explicitly parallelizable.
- Parent items cannot be `DONE` while children remain active.
- `sourceRefs` and `adrRefs` must resolve to IDs declared in `references`.
- Every required ADR must appear in `traceability` with at least one feature, a status, and a verification method.
- `verified` traceability requires an existing `verificationArtifact`; `pending` traceability must have a null artifact.

## Agent planning procedure

1. Read the current sprint and milestone goals in `quality/reports/PROGRESS.md`.
2. Add or revise the sprint before starting unplanned work.
3. Keep each sprint to at most 3 milestones.
4. Keep each milestone to at most 5 tickets.
5. Give each sprint and milestone a clear `description`, `goal`, and `exitCriteria`.
6. Link every ticket to a sprint and milestone.
7. Validate the registry before changing code.
8. Start only a `READY` ticket in an open sprint and workable milestone.

## Commands

- `pnpm run agent:context` — print canonical agent context and current next work.
- `pnpm run check:tracking` — verify the registry, templates, and ledger hash chain.
- `pnpm run check:registry` — validate the registry.
- `pnpm run progress` — regenerate `quality/reports/PROGRESS.md`.
- `pnpm test` — run validator, architecture, tracking, and verify-mapping tests.
- `pnpm run tracking:init` — initialize the append-only ledger once.
- `pnpm run tracking:create` — create a sprint, milestone, or ticket.
- `pnpm run tracking:transition` — move a record through an allowed status transition.
- `pnpm run tracking:update` — apply an allowed evidence patch.
- `pnpm run tracking:recover` — restore the registry from the latest ledger snapshot.

## Templates

- `templates/sprint.json` — sprint shape.
- `templates/milestone.json` — milestone shape.
- `templates/feature.json` — ticket shape.
