# Architecture Rules

These rules come from the supplied architecture and LLD documents.

## Global invariants

- PostgreSQL is business truth. Redis and BullMQ are transport only.
- One destination publication exists per plan revision and channel.
- One destination failure must not republish another destination.
- Provider uncertainty is `UNKNOWN`, not success or failure.
- Unknown outcomes are reconciled before another side-effect attempt.
- User-owned originals are never auto-deleted.
- Ready media versions are immutable.
- Rights and policy are checked at execution time.
- Provider capabilities are account-scoped and evidence-backed.
- Work and resource admission are bounded.
- Cross-context writes go through owning interfaces, commands, or events.
- No exactly-once guarantee is claimed for external systems.

## Context ownership

- `packages/domain` owns pure domain logic. It must not import NestJS, Prisma, BullMQ, FFmpeg wrappers, provider SDKs, or `packages/infrastructure`.
- `packages/application` owns use cases and ports. It must not import infrastructure repositories directly.
- `packages/infrastructure` implements ports. It must not define business policy.
- `apps/` and `workers/` call application handlers. They must not own domain rules.
- Provider-specific modules stay under adapter boundaries.
- Shared modules stay small and intentional.

## Machine check

`pnpm run check:architecture` scans TypeScript files under `apps`, `workers`, `packages`, and `local-agent`. Directories named `__fixtures__` are excluded from the repository scan and used by negative tests.

Current enforced rules:

- `domain-no-frameworks`: domain code must not import framework, database, queue, media, or infrastructure packages.
- `domain-no-provider-sdk`: domain code must not import provider SDK modules.
- `application-no-direct-repositories`: application code must not import infrastructure repository modules directly.

Violations identify the importing file, imported module, and rule.
