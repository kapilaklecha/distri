# Codebase Map

Use this map before editing any file. The owning area decides where a change belongs.

## Runtime authority

Read these files in order:

1. `AGENTS.md` — short agent loop.
2. `.agents/PROCESS.md` — detailed required process.
3. `.agents/CONVENTIONS.md` — code and documentation conventions.
4. `.agents/HANDOFF.md` — session start and end checklist.
5. `project/tracking/feature-registry.json` — authoritative sprint, milestone, and ticket state.
6. `quality/reports/PROGRESS.md` — generated current sprint and next work.
7. `quality/architecture/RULES.md` — ownership and import boundaries.
8. `docs/adr/README.md` — ADR status index.

Original requirement documents are evidence, not runtime instructions. If a source document conflicts with the registry or agent docs, the registry and agent docs win.

## Source precedence

Use this order when documents conflict:

1. `project/tracking/feature-registry.json` for status, dependencies, sprints, and milestones.
2. `AGENTS.md` and `.agents/` for agent process.
3. `quality/POLICY.md` for quality rules.
4. `quality/architecture/RULES.md` for ownership boundaries.
5. `docs/adr/README.md` and Accepted ADRs for architecture decisions.
6. `ClipForge_Factory_LLD_v3_AI_Agent_Ready.md` over v2 where they conflict.
7. Other original documents as historical evidence.

## Workspace ownership

| Path | Owns | Do not put here |
|---|---|---|
| `apps/web/` | Web UI, routes, and browser-facing components | Business rules, provider clients, database access |
| `apps/api/` | HTTP adapters and API composition | Domain rules, direct cross-context writes |
| `workers/media/` | Media transformation work | Publishing decisions, business truth |
| `workers/publishing/` | Provider publication adapters and publication execution | Autonomous publish policy without explicit approval |
| `workers/reconciliation/` | Unknown-outcome reconciliation | New publication intent |
| `workers/source-analysis/` | Source ingestion and analysis | Asset ownership decisions |
| `packages/domain/` | Entities, value objects, and domain rules | Frameworks, provider SDKs, infrastructure |
| `packages/application/` | Use cases, ports, and orchestration | Infrastructure repository implementations |
| `packages/infrastructure/` | Database and provider adapters | Business rules |
| `packages/contracts/` | Shared DTOs, events, and port contracts | Implementation logic |
| `local-agent/` | Optional local execution adapter | Remote control-plane authority |

`infrastructure/` is reserved for deployment and local environment definitions. It has no product code yet.

## Quality and tracking ownership

| Path | Purpose |
|---|---|
| `project/tracking/` | Registry, templates, tracking rules, and append-only ledger |
| `quality/scripts/` | Enforceable gates and helper scripts |
| `quality/tests/` | Tests for gates, validator, and process contracts |
| `quality/reports/PROGRESS.md` | Generated report; never hand-edit |
| `quality/reports/REVIEW.md` | Independent review evidence |
| `quality/reports/MANUAL_SETUP.md` | Remote setup actions and blockers |
| `quality/feature-contract/` | Feature, review, and completion templates |
| `.github/` | CI workflow and pull request evidence template |
| `.cursor/rules/` | Cursor pointer to canonical instructions |
| `CLAUDE.md` | Claude Code pointer to canonical instructions |

## Change placement rules

1. Find the ticket in the registry before editing code.
2. Change tracking records only through the tracking scripts. Do not hand-edit the registry, templates, or ledger.
3. Use the ticket owner and bounded context to select the workspace.
4. Keep domain rules in `packages/domain/`.
5. Keep use cases in `packages/application/`.
6. Keep external systems in `packages/infrastructure/` or the owning worker.
7. Put shared contracts in `packages/contracts/`.
8. Put gate tests in `quality/tests/`.
9. Regenerate `quality/reports/PROGRESS.md`; do not hand-edit it.
10. Do not create a new top-level directory without explicit approval.
