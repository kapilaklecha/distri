# Handoff

Use this checklist at the start and end of every agent session.

## Start

1. Run `pnpm run agent:context`.
2. Read `AGENTS.md`, `.agents/PROCESS.md`, `.agents/CODEBASE_MAP.md`, `.agents/CONVENTIONS.md`, and this file.
3. Read `project/tracking/feature-registry.json`.
4. Read `quality/reports/PROGRESS.md`.
5. Record the current sprint, current milestone, and next `READY` ticket.
6. Read the ticket dependencies. Stop if a dependency is not `DONE`.
7. Inspect `git status --short`. Do not overwrite uncommitted work.
8. State the plan before the first edit.
9. Do not start a ticket that is `BLOCKED`, `DEFERRED`, `CANCELLED`, or `DONE` without explicit approval.

## During work

1. Move the ticket through every required status transition with `pnpm run tracking:transition`.
2. Keep changes inside the owning bounded context.
3. Record files, tests, review findings, commands, and evidence with `pnpm run tracking:update`.
4. Create new sprints, milestones, and tickets only with `pnpm run tracking:create`.
5. Run `pnpm run check:tracking` and `pnpm run check:registry` after tracking changes.
6. Run `pnpm test` and `pnpm run verify` before review.
7. Submit the work to an independent reviewer.
8. Fix findings in at most 3 meaningful cycles.
9. Re-run affected checks and `pnpm run verify` after each fix.

## End

1. Update the registry from actual work, not intention, using tracking scripts only.
2. Reconcile parent, child, sprint, and milestone status with tracking scripts.
3. Run `pnpm run progress`.
4. Use `quality/feature-contract/COMPLETION_REPORT_TEMPLATE.md`.
5. Report `Changed`, `Verified`, `Not verified`, and `Risk`.
6. Identify the next `READY` ticket in a workable milestone.
7. Stop before starting the next ticket unless the user asks to continue.
