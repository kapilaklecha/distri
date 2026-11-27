# ClipForge Factory

Status: quality-system bootstrap. Product features are not implemented.

## AI agent entry point

Every agent must use this repository contract in a new chat:

1. Run `pnpm run agent:context`.
2. Read `AGENTS.md`, `.agents/PROCESS.md`, `.agents/CODEBASE_MAP.md`, `.agents/CONVENTIONS.md`, and `.agents/HANDOFF.md`.
3. Read `project/tracking/feature-registry.json` and `quality/reports/PROGRESS.md`.
4. Plan the whole sprint before starting unplanned work.
5. Run `pnpm run verify` before claiming completion.

`CLAUDE.md`, `.github/copilot-instructions.md`, and `.cursor/rules/agent.mdc` are pointers only. The files under `.agents/` are canonical.

Architecture sources:

- `ClipForge_Factory_Implementation_Spec_Architecture_Review.md`
- `ClipForge_Factory_LLD_v2.md`
- `ClipForge_Factory_LLD_v3_AI_Agent_Ready.md`
- `ClipForge_Factory_AI_Agent_Backlog.md`

Target shape: TypeScript monorepo with Next.js web, NestJS API, bounded workers, PostgreSQL as business truth, Redis/BullMQ as transport, and an optional local agent. Package management uses pnpm workspaces; Turborepo runs canonical workspace tasks.

## Commands

- `pnpm install --frozen-lockfile` — install dependencies from the committed lockfile.
- `pnpm run agent:context` — print the canonical agent onboarding context and current next work.
- `pnpm run verify` — run all mandatory local quality checks.
- `pnpm run verify:fast` — run fast checks only. This is not a merge gate.
- `pnpm run check:agent-contract` — validate agent onboarding files and scripts.
- `pnpm run check:tracking` — verify tracking records against the append-only ledger.
- `pnpm run tracking:recover` — restore the registry from the latest ledger snapshot after an interrupted write.
- `pnpm test` — run the quality test suite.
- `pnpm run test:workspaces` — run workspace tests through Turborepo.
- `pnpm run build` — run workspace builds through Turborepo.
- `pnpm run typecheck` — run workspace type checks through Turborepo.
- `pnpm run progress` — regenerate the progress report from the registry.
- `pnpm run check:policy` — report changes to protected quality files.

## Layout

- `.agents/` — canonical agent process, codebase map, conventions, and handoff rules.
- `apps/` — web and API applications.
- `workers/` — media, publishing, source-analysis, and reconciliation workers.
- `local-agent/` — optional local execution agent.
- `packages/` — domain, application, infrastructure, and contracts packages.
- `quality/` — policy, templates, scripts, reports, and architecture rules.
- `project/tracking/` — authoritative feature registry.
- `docs/adr/` — architecture decision records.
- `infrastructure/` — deployment and local environment definitions.

## Current gate scope

No application source exists yet. `verify` checks the registry, file format, lint, architecture boundaries, test integrity, secret scan, dependency advisories, lockfile integrity, quality tests, TypeScript sources, and workspace builds. Architecture and type checks report SKIP when their targets do not exist. They fail when targets exist but required tooling is missing.
