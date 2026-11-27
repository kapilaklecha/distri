# Conventions

Use these conventions in every change.

## Commands

1. Use `pnpm` only. Do not use `npm` or `yarn` commands.
2. Run `pnpm run agent:context` when starting a new session.
3. Use `pnpm run tracking:create`, `pnpm run tracking:transition`, and `pnpm run tracking:update` for all tracking writes.
4. Run `pnpm run check:tracking` after tracking script writes.
5. Run `pnpm run check:registry` after registry changes.
6. Run `pnpm test` for focused quality-suite verification.
7. Run `pnpm run progress` after registry changes.
8. Run `pnpm run verify` before claiming completion.
9. Report `NOT RUN` and `SKIP` honestly.

## Code

1. Follow the owning bounded context in `.agents/CODEBASE_MAP.md`.
2. Keep domain rules free of frameworks, provider SDKs, and infrastructure.
3. Put external calls behind adapters and normalized contracts.
4. Do not hold a database transaction across an external call.
5. Do not write another context's tables directly.
6. Do not invent provider behavior, quotas, rights, pricing, or retention.
7. Do not add a new dependency without a clear need and explicit approval.
8. Do not add `@ts-ignore`, `@ts-nocheck`, or debugger statements.
9. Do not add comments that repeat the code.
10. Do not add Kafka, Kubernetes, microservices, or a policy server without an Accepted ADR.

## Registry and documentation

1. The registry is the only progress source of truth.
2. Do not hand-edit `project/tracking/feature-registry.json`, `project/tracking/templates/*.json`, or `project/tracking/ledger.json`.
3. Use tracking scripts for every create, transition, and evidence update. The scripts take an exclusive lock and append ledger entries.
4. If a write is interrupted, run `pnpm run tracking:recover` before any manual repair.
5. Do not use status names from original source documents. Use the registry status vocabulary.
6. Give every sprint and milestone a clear `description`, `goal`, and `exitCriteria`.
7. Link every ticket to one sprint and one milestone.
8. Record commands that were actually executed.
9. Do not mark a ticket `DONE` without evidence and independent review.
10. Do not hand-edit generated files such as `quality/reports/PROGRESS.md`.
11. Do not create YAML registry files. Use `project/tracking/feature-registry.json` and the JSON templates.

## Security and evidence

1. Do not put credentials, media bytes, or raw provider payloads in queues or logs.
2. Do not weaken a test, threshold, or gate to obtain a green result.
3. Do not claim remote CI or branch protection without recorded remote evidence.
4. Submit protected-path changes to an independent reviewer.
