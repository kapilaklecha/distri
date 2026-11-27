# Independent Review Record

Review date: 2026-11-27

Reviewer: independent read-only agent. The implementation agent was not the sole reviewer.

Checklist: `quality/feature-contract/REVIEW_CHECKLIST.md`.

## Initial verdict

BLOCKED. Four P1 findings required resolution before merge. No P0 findings. No tests were deleted, skipped, or weakened. No credentials or raw provider payloads were found.

## Findings and resolutions

### F1 — P1 — SKIP reported as PASS

Evidence: `verify.mjs` mapped every exit code 0 to `PASS`, while type, build, and architecture checks exited 0 when they did nothing.

Resolution: those checks now exit with code 2 for `SKIP`; `verify.mjs` exports `statusFromExitCode`, prints per-step status, and summarizes `SKIP` truthfully. `quality/tests/verify.test.mjs` asserts PASS/SKIP/FAIL mapping.

Merge impact: resolved.

### F2 — P1 — Registry did not reflect executed work

Evidence: all items were `VERIFYING` with empty evidence while commands had been executed.

Resolution: the registry now records completed bootstrap items as `DONE` with acceptance-criteria, test, review, and verification evidence. Remote CI and remote branch protection are explicitly `BLOCKED` / `NOT RUN`, and `PROGRESS.md` is regenerated from the corrected registry.

Merge impact: resolved for local work; remote CI evidence remains intentionally open.

### F3 — P1 — Missing lint and security controls

Evidence: no lint, secret scan, dependency audit, or lockfile validation existed.

Resolution: added `check-lint.mjs`, `check-secret-scan.mjs`, `check-security.mjs` using `pnpm audit --audit-level high`, and `check-dependencies.mjs` using `pnpm install --frozen-lockfile --lockfile-only --ignore-scripts`. Lint fails if TypeScript sources are added without eslint. Static application security analysis is explicitly deferred in `BASELINE.md` and `MANUAL_SETUP.md` with owner and review condition.

Merge impact: resolved or explicitly deferred with rationale.

### F4 — P1 — No ADR/LLD traceability validation

Evidence: `specReference` was a free-form string; no ADR links or validation existed.

Resolution: added `references`, `requiredAdrs`, `sourceRefs`, `adrRefs`, and `traceability` to the registry schema. The validator resolves unknown references, requires every required ADR to be traced, and checks parent/child reconciliation. Added negative tests for unknown ADRs, missing required fields, parent/child conflicts, cycles, and missing DONE evidence.

A follow-up review found that initial traceability entries implied verification by unrelated generic gates. Corrected by giving every entry an explicit `pending` status, a future verification method tied to `CF-001-001`, and a null artifact. The validator now requires an existing artifact for any `verified` traceability entry and rejects artifact claims on pending entries.

Merge impact: resolved after the follow-up correction.

### Follow-up findings addressed

- P2 architecture bypasses: import detection now covers static `from`, dynamic `import()`, `require()`, re-exports, and bare side-effect imports; added negative fixtures.
- P2 fixture type-check failure: `tsconfig.base.json` excludes fixtures.
- P2 silent test discovery: `run-tests.mjs` discovers all `*.test.mjs` files.
- P2 baseline decision: recorded the user-authorized scaffold and stack source.
- P2 CI not run: recorded as `NOT RUN` rather than passed.
- P2 advisory policy check: documented as advisory and git stderr is suppressed.
- P2 test conventions: added `quality/tests/README.md`.
- P3 format exclusion risk: retained as a recorded baseline exclusion; changes to those files require review under protected-file policy.

## Tooling conversion

During review, `ADR-010-monorepo-tooling.md` was found with a conflicting ADR number and `Proposed` status. The user explicitly chose to convert the scaffold to its tooling baseline. The tooling decision is recorded as `ADR-019` (Accepted), with the original filename retained and noted.

Implemented: pnpm 10.23.0 pin, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, 11 workspace manifests with canonical build/lint/typecheck/test scripts, pnpm-based CI, and pnpm-based audit/dependency gates. Workspace build scripts are canonical placeholders because no product source exists; the build gate proves Turborepo task execution, not production artifacts.

## Final local verification evidence

- `pnpm test` — executed, passed.
- `pnpm run verify` — executed, all mandatory steps PASS or truthful SKIP.
- `pnpm run progress` — executed, report regenerated.
- `pnpm run verify` — executed again after report generation.

## Agent process review — `CF-Q8-002`

First independent review: BLOCKED.

- P1 process transition gap: `.agents/PROCESS.md` omitted `IN_PROGRESS → IMPLEMENTED`, `IMPLEMENTED → VERIFYING`, and `VERIFYING → REVIEW`. Fixed by documenting all five transitions and the close criteria for `REVIEW → DONE`.
- P1 stale evidence: `CF-Q8-002` referenced `quality/reports/REVIEW.md` before this section existed, and `quality/reports/PROGRESS.md` had not been regenerated. Fixed by recording evidence here and regenerating the report after the registry update.

Evidence for the new process change:

- `pnpm run verify` — executed, 9 gates PASS; architecture and types are truthful SKIP.
- `pnpm run check:registry` — executed after process fixes; registry valid with 15 items.
- `pnpm run progress` — executed after the final registry update at `2026-11-26T19:44:57.152Z`; report shows 12 DONE, 2 BLOCKED, 1 READY, and CF-Q8-002 as DONE.

Second independent review: no blocking findings remain after `CF-Q8-002` is closed through `REVIEW → DONE` and the progress report is regenerated from the final registry state.

## Sprint planning model review — `CF-Q11-001`

First independent review: BLOCKED.

- P1 stale evidence: `CF-Q11-001` referenced `quality/reports/REVIEW.md` before this section existed. Fixed by recording the actual commands and results here before closure.

Evidence for the sprint planning model change:

- `pnpm test` — executed, 23/23 tests pass.
- `pnpm run check:registry` — executed, registry valid with 16 items.
- `pnpm run progress` — executed at `2026-11-26T20:03:03.292Z`; report shows `SPRINT-001` as current, `MS-001-3` as COMPLETE, `CF-001-001` as next work, and counts 13 DONE, 2 BLOCKED, 1 READY.
- `pnpm run verify` — executed, 9 gates PASS; architecture and types are truthful SKIP.

Final independent review: no blocking findings remain after `CF-Q11-001` is closed through `VERIFYING → REVIEW → DONE`, `MS-001-3` is marked COMPLETE, and the progress report is regenerated from the final registry state.

## AI agent onboarding contract review — `CF-Q12-001`

Checklist: `quality/feature-contract/REVIEW_CHECKLIST.md`.

First independent review: BLOCKED. Three P1 findings were recorded. No P0 findings.

### F1 — P1 — Onboarding gate was bypassable

Evidence: the contract checker validated script names but not implementation files or targets, and `verify.mjs` did not execute `agent-context`.

Resolution: `AGENT_CONTRACT_FILES` now covers the context script, contract checker, tests, registry, progress report, and `package.json`; `AGENT_CONTRACT_SCRIPT_TARGETS` validates exact script targets; `verify.mjs` executes `agent-context`; negative tests cover missing implementation files and wrong script targets.

Merge impact: resolved.

### F2 — P1 — Protected path lists were inconsistent

Evidence: `quality/POLICY.md` listed abstract categories while the checker and manual setup listed concrete files.

Resolution: all three sources now list the same concrete protected paths: `.github/`, `.cursor/`, `.agents/`, `CLAUDE.md`, `quality/`, `AGENTS.md`, `project/tracking/`, `tsconfig.base.json`, `package.json`, and `pnpm-lock.yaml`.

Merge impact: resolved.

### F3 — P1 — Work had no registry ticket

Evidence: the onboarding changes were not represented in `project/tracking/feature-registry.json`.

Resolution: `CF-Q12-001` was added under `MS-000-2` with acceptance criteria, implementation files, tests, review status, verification commands, and evidence paths.

Merge impact: resolved for local work; remote blockers remain separately recorded.

Evidence executed after the fixes:

- `pnpm test` — executed, 30/30 tests pass.
- `pnpm run check:agent-contract` — executed, passes with 15 required files and 6 exact script targets.
- `pnpm run agent:context` — executed, prints required reading, canonical rules, current sprint, next work, mandatory commands, and stop conditions.
- `pnpm run check:registry` — executed, registry valid with 17 items.
- `pnpm run progress` — executed, report regenerated at `2026-11-26T20:29:39.960Z`.
- `pnpm run verify` — executed, 11 gates PASS; architecture and types are truthful SKIP.

Second independent review: BLOCKED for one evidence defect. The review found that `CF-Q12-001` pointed to this file before the CF-Q12 review record existed.

Resolution: this section records the first review findings, fixes, executed commands, results, and the follow-up finding before ticket closure.

Final independent review: no blocking findings remain. The evidence record exists and matches the registry, gate wiring, test results, progress report, and protected-path sources.

## Append-only tracking write channel review — `CF-Q13-001`

Checklist: `quality/feature-contract/REVIEW_CHECKLIST.md`.

First independent review: BLOCKED. One P1, four P2, and one P3 finding were recorded. No P0 findings.

### F1 — P1 — Tracking writes were non-atomic and racy

Evidence: `commitRegistryChange` wrote the registry before appending the ledger entry and had no exclusive lock or stale-writer check. A lost update or interrupted write could leave a valid ledger paired with stale registry state.

Resolution: tracking writes now acquire an exclusive lock with `acquireTrackingLock`, reject unsynced state with `assertTrackingSynced`, append the ledger entry before updating the registry, store full registry before and after text in the ledger, verify synchronization after the update, and provide `pnpm run tracking:recover` for interrupted writes. Tests cover stale state, held locks, and recovery.

Merge impact: resolved.

### F2 — P2 — Evidence fields could be fabricated

Evidence: `tracking:update` allowed review and verification patches without checking that evidence artifacts existed.

Resolution: `validateRegistry` now checks that evidence paths exist inside the repository and allows only explicit `NOT RUN:` reasons as non-path evidence. A negative test rejects missing evidence artifacts.

Merge impact: resolved.

### F3 — P2 — Generated progress report was stale

Evidence: `quality/reports/PROGRESS.md` omitted `SPRINT-002`, `MS-002-1`, and `CF-Q13-001` and undercounted registry items.

Resolution: `pnpm run progress` must be run after final registry updates. `check-registry` now rejects a progress report whose last registry update does not match the registry.

Merge impact: resolved after final progress regeneration.

### F4 — P2 — Agent contract silently skipped a missing phrase target

Evidence: `check-agent-contract.mjs` defined required phrases for `project/tracking/README.md` but did not require the file, and skipped missing phrase targets.

Resolution: the README is now a required contract file, missing phrase targets fail, and a negative test covers the failure.

Merge impact: resolved.

### F5 — P2 — Next-work logic ignored workable milestone status

Evidence: `agent-context.mjs` and `report-progress.mjs` treated any non-terminal sprint or milestone as workable.

Resolution: both use `selectNextWork`, which requires an `ACTIVE` sprint, dependencies `DONE`, and a milestone status listed in `planning.workableMilestoneStatuses`. A negative test covers non-workable milestones.

Merge impact: resolved.

### F6 — P3 — Ledger metadata is outside the entry hash chain

Evidence: `ledger.createdAt` and `schemaVersion` are not bound to the genesis entry hash.

Resolution: accepted as a non-blocking limitation. Entry contents, sequence, previous hashes, tracked-file hashes, registry snapshots, deletions, and alterations remain tamper-evident. Branch protection remains required for deliberate filesystem-level history rewrites.

Merge impact: non-blocking.

Second independent review: BLOCKED. Two previous findings were not fully resolved and two new P2 findings were recorded.

### F2 follow-up — P2 — DONE could still accept NOT RUN evidence

Evidence: evidence artifact existence was enforced, but `NOT RUN:` strings remained valid for review, verification, and acceptance evidence on a `DONE` ticket.

Resolution: `validateRegistry` now rejects `NOT RUN:` strings as DONE review, verification, or acceptance evidence and requires completed review evidence with a real artifact. A negative test covers the failure.

Merge impact: resolved.

### F3 follow-up — P2 — Progress freshness used a date-only marker

Evidence: `check-registry` compared only `Last registry update`, which could miss same-day registry changes.

Resolution: `PROGRESS.md` now includes `Registry integrity`, a SHA-256 hash of the exact registry file, and `check-registry` requires that hash to match.

Merge impact: resolved after regeneration.

### N1 — P2 — Lock acquisition had a token-write race

Evidence: the previous lock file was created with `wx` before its token was written, so another process could observe an empty lock, treat it as stale, and delete it.

Resolution: the lock is now an atomically created directory containing `owner.json`. Missing or unreadable owner data is treated as stale only after the stale-lock timeout, and release removes the lock only for the owning token or a missing owner file.

Merge impact: resolved.

### N2 — P2 — Current ledger had no recovery snapshots

Evidence: entries 1-10 predated full registry before/after snapshots, so recovery could not restore from current history.

Resolution: `CF-Q13-001` was patched through `tracking:update`, creating ledger entry 11 with `registryBeforeText` and `registryAfterText`. A test covers the missing-snapshot failure path, and another covers successful recovery.

Merge impact: resolved.

Third independent review: NO BLOCKING FINDINGS. All second-review findings were resolved and no new P0 or P1 findings were found.

Evidence executed after the final fixes:

- `pnpm run progress` — executed; report regenerated with `SPRINT-002`, `MS-002-1`, `CF-Q13-001`, 18 items, and registry integrity hash.
- `pnpm run check:tracking` — executed; registry, templates, and ledger match.
- `pnpm run check:registry` — executed; registry valid with 18 items and fresh progress report.
- `pnpm run check:agent-contract` — executed; 25 files and 12 exact scripts validated.
- `pnpm run agent:context` — executed; required reading, canonical rules, current sprint, next work, commands, and stop conditions printed.
- `pnpm test` — executed; 45/45 tests pass.
- `pnpm run verify` — executed; all gates PASS except architecture and types, which are truthful SKIP because no TypeScript source exists.
- Test fixtures were adjusted after final closure because the recovery fixture depended on a ticket status that is now `DONE` and the missing-snapshot fixture changed hashes without rebuilding the chain; `pnpm test` and `pnpm run verify` were rerun and both PASS.
- `pnpm run tracking:update` — executed; evidence recorded in ledger entry 12.
- `pnpm run tracking:transition` — executed; `CF-Q13-001` closed in ledger entry 13, `MS-002-1` completed in entry 14, and `SPRINT-002` completed in entry 15.

Final independent review: no blocking findings remain. `CF-Q13-001` is `DONE`, its milestone and sprint are `COMPLETE`, and `CF-001-001` remains the next product ticket.

## Remote CI workflow review — `CF-Q2-001`

Checklist: `quality/feature-contract/REVIEW_CHECKLIST.md`.

Reviewer: independent read-only agent. The implementation agent was not the sole reviewer.

First independent review: BLOCKED. No P0 findings.

### F1 — P1 — Tracking did not reflect observed CI

Evidence: `project/tracking/feature-registry.json` still held `CF-Q2-001` as `BLOCKED`, both acceptance criteria as `pending`, review as `pending`, and verification as `not_run` with `NOT RUN: no remote repository or CI execution observed`, while the remote `quality` run had completed successfully.

Why it matters: the registry is the progress source of truth and the verify gate enforces tracking integrity. A DONE claim without recorded evidence would be false.

Resolution: attach `quality/reports/MANUAL_SETUP.md` and `.github/workflows/quality.yml` to both acceptance criteria, review, and verification through `tracking:update`, then move the ticket through `BLOCKED → IMPLEMENTED → VERIFYING → REVIEW → DONE` with `tracking:transition` and regenerate `PROGRESS.md`.

Merge impact: resolved by the tracking writes recorded after this section.

### F2 — P2 — Required check name was ambiguous

Evidence: `quality/reports/MANUAL_SETUP.md` instructed requiring the `quality` status check, but the observed check is workflow `quality`, job `verify`.

Why it matters: branch protection could require the wrong name and leave the gate unenforced.

Resolution: `MANUAL_SETUP.md` now names `quality / verify` explicitly and records the workflow/job split.

Merge impact: resolved; no code change required.

### F3 — P2 — Evidence recorder was labelled reviewer

Evidence: `quality/reports/MANUAL_SETUP.md` called the repository owner the reviewer while the ticket review field was still `pending`.

Why it matters: evidence recording is not the independent review required by `quality/POLICY.md`.

Resolution: relabelled as `Recorded by` and pointed to this review record.

Merge impact: resolved.

### Non-blocking findings

- P3: GitHub Actions are pinned to `@v4` tags rather than SHAs. `MANUAL_SETUP.md` records SHA pinning as a conditional repository policy, not a current requirement.
- P3: acceptance criterion `AC-Q2-1` contains the typo `ppnpm`. The workflow itself runs `pnpm install --frozen-lockfile` and `pnpm run verify`; the description is not executable.

Evidence executed after the fixes:

- `pnpm test` — executed, 45/45 tests pass.
- `pnpm run check:tracking` — executed, registry, templates, and ledger match.
- `pnpm run check:registry` — executed, registry valid with 18 items.
- `pnpm run verify` — executed, all mandatory gates PASS; architecture and types are truthful SKIP.
- Remote evidence — `GET /repos/kapilaklecha/distri/actions/runs/46022638567` returned `completed` / `success`; `GET /repos/kapilaklecha/distri/actions/runs/46022638567/jobs` returned one `verify` job with `success` and all steps successful. Independently re-fetched by the reviewer.

Final independent review: no blocking findings remain once F1 is resolved through the tracking scripts. `quality` runs on pull requests and pushes to `main`; the remote run is observed and recorded.

## Recovery test fixture regression — `quality/tests/tracking-ledger.test.mjs`

The full `pnpm run verify` after `CF-Q2-001` closure failed one test: `tracking recovery restores the registry from the latest ledger snapshot` produced `invalid transition ACTIVE -> ACTIVE for MS-001-1`. The fixture called `tracking:transition MS-001-1 ACTIVE`, which depended on the milestone remaining `BLOCKED` and broke once the milestone legitimately moved to `ACTIVE`.

Fix: the fixture now calls `tracking:update` on a dynamically read ticket id with `{ implementation: { reason: 'Recovery test' } }`. All original assertions remain unchanged.

Checklist: `quality/feature-contract/REVIEW_CHECKLIST.md`. Independent read-only reviewer: implementation agent was not the sole reviewer.

Independent review verdict: NO BLOCKING FINDINGS. No P0, P1, P2, or P3 findings. The test still proves scripted snapshot creation, direct-edit drift detection, byte-exact recovery, and clean ledger validation; it no longer depends on mutable production statuses.

Evidence executed after the fix:

- `node --test quality/tests/tracking-ledger.test.mjs` — executed, 10/10 tests pass.
- `pnpm test` — executed, 45/45 tests pass.
- `pnpm run verify` — executed, all mandatory gates PASS; architecture and types are truthful SKIP.

## Branch protection review — `CF-Q7-001`

Checklist: `quality/feature-contract/REVIEW_CHECKLIST.md`.

Reviewer: independent read-only agent. The implementation agent was not the sole reviewer.

First independent review: BLOCKED. No P0 findings.

### F1 — P1 — Independent review evidence was stale and mislabelled

Evidence: `quality/reports/MANUAL_SETUP.md` pointed to `quality/reports/REVIEW.md`, but that file still said remote branch protection was not active and had no CF-Q7-001 review section. It also called the administrator who configured the ruleset the reviewer, reversing the earlier correction made for CF-Q2-001.

Why it matters: `quality/POLICY.md` requires a distinct independent reviewer, and evidence must exist when a ticket is closed.

Resolution: this section records the independent review before closure; `MANUAL_SETUP.md` now labels that person `Configured by` and points to this record.

Merge impact: resolved by this record.

### F2 — P2 — Check name was recorded in display form

Evidence: `MANUAL_SETUP.md` recorded `quality / verify`, but the API check-run context is `verify`.

Why it matters: exact contexts matter when selecting required checks.

Resolution: `MANUAL_SETUP.md` now records the literal context `verify` and notes the UI display form.

Merge impact: resolved.

### F3 — P2 — Branch protection fields were incomplete

Evidence: `GET /repos/kapilaklecha/distri/branches/main` returns `protected: true` but classic `protection.enabled: false`; enforcement comes from the repository ruleset.

Why it matters: recording only `protected: true` could imply classic protection is active.

Resolution: `MANUAL_SETUP.md` now records both fields and names ruleset `Quality gate` (id `28246891`) as the enforcement source.

Merge impact: resolved.

Independent verification of remote state:

- `GET /repos/kapilaklecha/distri/branches/main` — `protected: true`; classic `protection.enabled: false`.
- `GET /repos/kapilaklecha/distri/rulesets/28246891` — `name: Quality gate`, `target: branch`, `enforcement: active`, target `refs/heads/main`.
- Rules: `deletion`, `non_fast_forward`, `pull_request` with `required_approving_review_count: 1` and `dismiss_stale_reviews_on_push: true`, `required_status_checks` with context `verify` and `strict_required_status_checks_policy: true`.
- The reviewer re-fetched both endpoints independently.

Final independent review: no blocking findings remain once F1 is resolved through this record and the tracking scripts. CODEOWNERS path protection and SHA pinning are explicitly conditional and not claimed active.

## Remaining non-merge blockers

- No product feature exists yet; `CF-001-001` remains `READY`.
