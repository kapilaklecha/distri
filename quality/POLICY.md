# Quality Policy

## Change scope

Every task must define: task ID, objective, acceptance criteria, allowed scope, prohibited scope, relevant architecture rules and ADRs, risks, invariants, required tests, verification commands, and migration or rollback needs.

An agent must not expand scope without documenting why. Material expansion requires approval.

## Coding standards

- Use existing project conventions first.
- Keep domain code free of framework, database, queue, FFmpeg, and provider SDK imports.
- Keep provider-specific behavior behind adapter contracts.
- Keep credentials, media bytes, signed URLs, and raw provider payloads out of logs, queues, and fixtures.
- Use explicit state transitions instead of opaque boolean flags.
- Keep external calls, rendering, and byte transfers outside database transactions.
- Use clear names and avoid unnecessary abstraction.
- Add comments only when they explain a non-obvious reason.

## Test standards

Tests must be deterministic, isolated, repeatable, and independent of execution order. They must assert behavior, not merely that code ran.

Critical behavior must cover expected behavior, invalid input, boundaries, failure paths, duplicate delivery, recovery, and concurrency where relevant.

Test deletion, broad skip patterns, assertion weakening, and threshold reduction require explicit approval.

## High-risk changes

High-risk changes require full relevant verification, failure and recovery tests, migration and rollback review when applicable, independent review, and human approval:

- Database migrations
- Authorization, rights, or kill-switch changes
- Deletion and cleanup
- Retry, reconciliation, or idempotency
- Provider upload or publication side effects
- CI or quality-policy changes
- Credential handling

## Protected quality files

Material changes to these files require independent review and explicit approval:

- `.github/`
- `.cursor/`
- `.agents/`
- `CLAUDE.md`
- `quality/`
- `AGENTS.md`
- `project/tracking/`
- `tsconfig.base.json`
- `package.json`
- `pnpm-lock.yaml`

Run `pnpm run check:policy` to list changed protected files when Git history is available. This command is advisory and never fails by itself; enforcement is the independent review checklist plus required branch protection.

## Policy weakening

Do not delete, skip, weaken, or rewrite a failing test merely to make a check pass. Do not lower a threshold or disable a mandatory gate without explicit human approval.
