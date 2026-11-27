# Agent Process

Use this process for every task. The root `AGENTS.md` is the short reminder. This file is the detailed procedure.

## 1. Start the session

1. Run `pnpm run agent:context`.
2. Read `AGENTS.md`, this file, `.agents/CODEBASE_MAP.md`, `.agents/CONVENTIONS.md`, and `.agents/HANDOFF.md`.
3. Read `project/tracking/feature-registry.json`.
4. Run `pnpm run progress`.
5. Read `quality/reports/PROGRESS.md`.
6. Read the current sprint, milestone goals, and next work.
7. Identify the next `READY` ticket in a workable milestone.
8. Read the ticket dependencies. Stop if a dependency is not `DONE`.
9. Inspect `git status --short`. Do not overwrite uncommitted work.
10. Record the current branch, sprint ID, milestone ID, current ticket ID, and next ticket ID in the work session notes.

Do not start a ticket that is `BLOCKED`, `DEFERRED`, `CANCELLED`, or `DONE` without explicit user approval.

## 2. Read before changing

1. Read the feature contract template: `quality/feature-contract/FEATURE_TEMPLATE.md`.
2. Read architecture rules: `quality/architecture/RULES.md`.
3. Read relevant ADRs in `docs/adr/`. Treat only `Accepted` ADRs as approved.
4. Read the architecture documents named in the ticket's `sourceRefs`.
5. Read the current code and tests that the ticket will change.
6. Read `quality/POLICY.md`.
7. Compare the registry record with the actual code and tests.

Do not guess provider behavior, quota, pricing, rights, retention, or permissions. If a decision needs human input, stop and ask.

## 3. Plan the sprint before execution

1. Read the current sprint and its milestones in `quality/reports/PROGRESS.md`.
2. Confirm that the next ticket is inside an open sprint and a workable milestone.
3. If the work is unplanned, create the sprint, milestone, and ticket with `pnpm run tracking:create`.
4. Give every sprint and milestone a clear `description`, `goal`, and `exitCriteria`.
5. Keep at most 3 milestones per sprint.
6. Keep at most 5 tickets per milestone.
7. Link every ticket to one sprint and one milestone.
8. Run `pnpm run check:tracking` and `pnpm run check:registry` after planning changes.
9. Do not start a ticket until the sprint and milestone plan validates.

A human must be able to read the sprint goal, milestone goal, and next ticket before work starts.

## 4. State the plan

Before the first edit, state:

1. The ticket ID and invariant being preserved.
2. The owning bounded context.
3. The files and contracts that will change.
4. The tests that will be added or updated.
5. The migration impact and rollback impact.
6. The risks and stop conditions.

Do not implement unrelated work. Do not rewrite working code without evidence.

## 5. Update the ticket state

Apply every transition with `pnpm run tracking:transition`. Use these transitions in order:

1. `READY → IN_PROGRESS` before work starts.
2. `IN_PROGRESS → IMPLEMENTED` after implementation is complete.
3. `IMPLEMENTED → VERIFYING` before checks run.
4. `VERIFYING → REVIEW` when the diff is submitted for review.
5. `REVIEW → DONE` only after all close criteria pass.

For each transition, set `previousStatus` to the old status and set `updatedAt` to the current date. Record the selected approach in `implementation.reason` if the ticket permits more than one approach. Keep `completedAt` as `null` until the ticket is `DONE`.

Do not skip a transition. The registry validator rejects skipped or reversed transitions.

## 6. Implement

1. Make the smallest complete change that satisfies the acceptance criteria.
2. Keep changes inside the owning bounded context.
3. Use existing libraries and patterns. Do not add a new dependency without a clear need.
4. Do not hold a database transaction across an external call.
5. Do not write another context's tables directly.
6. Keep provider behavior behind adapters and normalized contracts.
7. Do not put credentials, media bytes, or raw provider payloads in queues or logs.
8. Do not add Kafka, Kubernetes, microservices, or a policy server without an accepted ADR.
9. Do not weaken a test, threshold, or gate to obtain a green result.

## 7. Verify

Run checks in this order:

1. Focused tests for the changed module.
2. `pnpm run check:tracking`.
3. `pnpm run check:registry`.
4. `pnpm test`.
5. `pnpm run verify`.
6. `pnpm run progress`.

Rules:

- Report `NOT RUN` when a command cannot execute.
- Report `SKIP` when a check has no target. Do not call it `PASS`.
- Record every command that was actually executed and its result.
- Do not repeat an identical failed command without changing the cause.

## 8. Independent review

1. Give the reviewer the diff, ticket contract, architecture rules, and verification evidence.
2. Use `quality/feature-contract/REVIEW_CHECKLIST.md`.
3. The implementation agent must not be the only reviewer.
4. Record findings with severity, evidence, remediation, and merge impact.
5. Fix findings in at most 3 meaningful fix-and-verify cycles.
6. Re-run affected checks and the full `pnpm run verify` gate after each fix cycle.

## 9. Close the ticket

Apply implementation, test, review, and verification records with `pnpm run tracking:update`. Set the ticket status to `DONE` only when all are true:

1. Every acceptance criterion is `verified` with evidence.
2. Implementation files are recorded.
3. Tests are `passed` or `not_required` with a reason.
4. Review is `done` with evidence.
5. Verification is `passed` with executed commands and evidence.
6. `completedAt` is set.
7. All dependencies are `DONE`.
8. No child ticket remains open if this ticket is a parent.

If an external condition blocks completion, use `BLOCKED` and set `blockedReason`. Do not claim CI or branch protection as active unless a remote run proves it.

## 10. Report and handoff

1. Use `quality/feature-contract/COMPLETION_REPORT_TEMPLATE.md`.
2. Report `Changed`, `Verified`, `Not verified`, and `Risk`.
3. Update the registry from actual work, not intention.
4. Reconcile parent and child status.
5. Regenerate `quality/reports/PROGRESS.md`.
6. Identify the next `READY` ticket.
7. Stop before starting the next ticket unless the user asks to continue.
