# Agent Instructions

Follow this loop for every task. Run `pnpm run agent:context` at session start. The canonical operating contract is `AGENTS.md` plus `.agents/PROCESS.md`, `.agents/CODEBASE_MAP.md`, `.agents/CONVENTIONS.md`, and `.agents/HANDOFF.md`. Platform-specific files are pointers only.

## READ

1. Read the feature contract, architecture rules, ADRs, and current code.
2. Read the registry entry and its dependencies.
3. Inspect Git status and recent commits.
4. Compare tracked status with actual code and tests.

## PLAN

1. State the invariant and owning bounded context.
2. List intended files, contracts, tests, and risks.
3. State migration and rollback impact.
4. Stop if a required dependency is incomplete.

## IMPLEMENT

1. Make the smallest complete change.
2. Do not implement unrelated features.
3. Do not rewrite working code without evidence.
4. Do not invent provider behavior, quotas, rights, or pricing.
5. Do not put credentials, media bytes, or raw provider payloads in queues or logs.
6. Do not hold a database transaction across an external call.
7. Do not write another context's tables directly.
8. Do not add Kafka, Kubernetes, microservices, or a policy server without an accepted ADR.

## VERIFY

1. Run focused tests first.
2. Run `pnpm run check:tracking` after any tracking write.
3. Run `pnpm run verify`.
3. Do not weaken a test, threshold, or gate to obtain a green result.
4. Report `NOT RUN` honestly.

## REVIEW

1. Submit the diff, contract, architecture rules, and test evidence to an independent reviewer.
2. The implementation agent must not be the sole reviewer.
3. Use `quality/feature-contract/REVIEW_CHECKLIST.md`.
4. Record findings with severity, evidence, remediation, and merge impact.

## FIX AND RE-VERIFY

1. Allow at most 3 meaningful fix-and-verify cycles.
2. Do not repeat an identical failed command without changing the cause.
3. Re-run affected checks and the full `pnpm run verify` gate.

## REPORT

Use `quality/feature-contract/COMPLETION_REPORT_TEMPLATE.md`.

## SESSION HANDOFF

At session start:

1. Run `pnpm run agent:context`.
2. Read `.agents/HANDOFF.md`.
3. Read `project/tracking/feature-registry.json`.
4. Run `pnpm run progress`.
5. Read the current sprint, milestone goal, and next work.
6. Plan the whole sprint before starting unplanned work.
7. Identify the next READY task in a workable milestone.

At session end:

1. Update the registry from actual work, not intention, using tracking scripts only.
2. Record commands that were actually executed.
3. Reconcile parent and child status.
4. Regenerate the progress report.
5. Identify the next READY task.
