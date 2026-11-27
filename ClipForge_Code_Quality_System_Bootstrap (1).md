# ClipForge Factory — Code Quality System Bootstrap

**Document type:** Agent execution specification  
**Purpose:** Instruct an AI coding agent to inspect the existing repository and set up a durable, enforceable code-quality system before application feature development.  
**Execution mode:** Repository-aware, incremental, testable, fail-safe  
**Primary rule:** Do not redesign or rewrite the application. Establish quality controls around the existing codebase with the smallest safe changes.

---

## 0. Mission

Set up a repository-level system that continuously enforces:

- Formatting and linting
- Type checking and build validation
- Automated tests
- Architecture and dependency boundaries
- Security and dependency hygiene
- Independent code review
- CI verification
- Merge protection and quality-policy protection
- Agent implementation/review separation
- Evidence-based completion reports
- Quality metrics and controlled technical-debt handling

The outcome must be executable infrastructure, not merely documentation or prompts.

**Do not begin implementing ClipForge product features during this task.** This task builds the development control system that future feature agents will use.

---

## 1. Non-negotiable operating principles

1. **Inspect before changing.** Detect the actual repository structure, language, framework, package manager, test runner, CI provider, and existing conventions.
2. **Preserve working behavior.** Avoid broad refactors, dependency upgrades, formatting entire legacy areas, or changing application architecture unless required for a quality gate.
3. **Do not guess.** If a tool, script, command, or configuration is already present, inspect and reuse it.
4. **No fake green builds.** Never delete, skip, weaken, or rewrite a failing test merely to make a check pass.
5. **No silent policy weakening.** Quality thresholds, mandatory checks, branch rules, and protected workflows cannot be weakened without explicit human approval.
6. **Use executable controls.** A Markdown rule without an automated enforcement path is guidance, not a gate.
7. **Keep checks deterministic.** Mandatory checks must not depend on an LLM response.
8. **Separate implementation from review.** The agent that writes a change must not be the sole reviewer or approver of that change.
9. **Bound resource use.** Prefer incremental local checks. Run heavy checks in CI. Do not start unnecessary services or parallel workers on a low-memory machine.
10. **Make every change independently verifiable.** Implement this bootstrap in small phases, each with its own tests and rollback path.
11. **Do not claim a check passed unless it was executed successfully.**
12. **Do not claim remote branch protection or repository settings were configured unless the required remote permissions and actual API/UI verification exist.**

---

## 2. Initial repository discovery — Phase Q0

Before editing, create a baseline report.

Inspect at least:

- Repository root and directory structure
- `README`, contributor instructions, architecture documents, ADRs, and existing agent rules
- `package.json` or equivalent manifests and lockfiles
- Runtime and compiler versions
- Existing scripts
- Formatter and linter configuration
- Type-checking configuration
- Test framework and test layout
- Build commands
- CI workflows
- Git status, current branch, and uncommitted changes
- Existing dependency and security scanners
- Existing architecture/dependency checks
- Existing coverage configuration
- Existing environment-variable and secret-handling conventions

### Baseline report

Create `quality/reports/BASELINE.md` or the repository's established equivalent. Record:

- Detected stack and versions
- Existing commands and their purpose
- Checks that currently pass
- Checks that currently fail
- Missing checks
- Existing technical debt and exclusions
- Files changed by this bootstrap
- Constraints or blockers

Run existing checks before changing them when feasible. Capture failures accurately.

**Do not repair unrelated baseline failures as part of this setup.** Classify them, establish a baseline, and fix only failures directly caused by the new quality system.

---

## 3. Repository quality-system layout

Adapt this layout to the existing repository. Do not create duplicate configuration when equivalent files already exist.

Suggested structure:

```text
quality/
  README.md
  POLICY.md
  BASELINE.md
  feature-contract/
    FEATURE_TEMPLATE.md
    REVIEW_CHECKLIST.md
    COMPLETION_REPORT_TEMPLATE.md
  architecture/
    RULES.md
    dependency-rules.*
  scripts/
    verify.*
    check-scope.*
    check-policy-changes.*
    check-test-integrity.*
  reports/
    .gitkeep

.github/
  workflows/
    quality.*
  pull_request_template.md
  CODEOWNERS                 # only if ownership is known and supported

AGENTS.md                    # or the repository's existing agent instruction file
```

Use the repository's real scripting language and conventions. Avoid adding a new runtime solely for these scripts unless there is a clear benefit.

---

## 4. Quality policy

Create `quality/POLICY.md` containing enforceable standards.

### 4.1 Change scope

Every feature or maintenance task must define:

- Task/feature identifier
- Objective
- Acceptance criteria
- Allowed scope
- Explicitly prohibited scope
- Relevant architecture rules and ADRs
- Risks and invariants
- Tests required
- Verification commands
- Migration/rollback requirements, if applicable

An agent must not expand scope without documenting why and obtaining approval when the expansion is material.

### 4.2 Coding standards

Use existing project conventions first. Establish rules for:

- Formatting
- Naming
- Module boundaries
- Error handling
- Logging and observability
- Configuration and secrets
- Async/concurrency behavior
- Resource cleanup
- Input validation
- Public API compatibility
- Comments and documentation
- Avoiding unnecessary abstraction and duplication

Do not introduce a style rule solely because it is fashionable. Rules must improve correctness, consistency, or maintainability.

### 4.3 Test standards

Tests must be:

- Deterministic
- Isolated
- Repeatable
- Explicit about setup and cleanup
- Free from production credentials
- Independent of execution order
- Meaningful: assert behavior, not merely that code ran

For critical behavior, tests should cover:

- Expected behavior
- Invalid input or invalid state
- Boundary conditions
- Failure paths
- Duplicate/replayed requests where relevant
- Recovery behavior where relevant
- Concurrency where relevant

### 4.4 Quality-policy changes

Changes to the following are high-risk:

- CI workflows
- Mandatory quality commands
- Lint/type/test configuration
- Coverage thresholds
- Architecture rules
- Security scanning
- Agent instructions
- Test deletion or assertion weakening
- Suppression/ignore rules
- Branch protection or merge policy

Require an independent review and explicit approval for material weakening.

---

## 5. Deterministic verification pipeline — Phase Q1/Q2

Create one documented local verification entry point and one CI workflow.

The local command should use existing package scripts where possible. A typical logical sequence is:

1. Validate repository/task scope
2. Format check
3. Lint
4. Type check
5. Unit tests
6. Relevant integration/contract tests
7. Architecture checks
8. Security/dependency checks that are practical locally
9. Build
10. Produce a concise result summary

Do not blindly copy this sequence if the stack requires a different order. For example, generated code may need to be checked before type checking.

### Requirements

- Every mandatory command has a non-zero exit code on failure.
- CI runs in a clean, reproducible environment.
- CI uses the committed lockfile and supported runtime version.
- CI does not depend on a developer's untracked files or local secrets.
- Failures show the command and actionable error output.
- Do not suppress output that is needed to diagnose a failure.
- Do not run duplicate expensive checks unnecessarily.
- Separate fast checks from slow checks if that improves feedback without weakening the merge gate.

### CI workflow

Implement the workflow for the repository's actual CI provider.

For GitHub Actions, if applicable:

- Use least-privilege permissions.
- Pin third-party actions to immutable commit SHAs where practical and consistent with repository policy.
- Avoid exposing secrets to untrusted pull-request code.
- Use concurrency cancellation for obsolete runs where safe.
- Cache dependencies safely; never cache secrets.
- Run mandatory checks on pull requests and the protected branch.
- Publish test results and coverage artifacts when available.
- Fail closed if a mandatory check cannot execute.

Do not add a CI provider if the repository already uses another provider.

---

## 6. Test harness — Phase Q3

Inspect the existing test framework and improve it without replacing it unnecessarily.

Set up or document:

- Unit-test conventions
- Integration-test conventions
- Contract-test conventions
- Test directory and naming conventions
- Test fixtures and factories
- Mock/fake boundaries
- Test database or temporary infrastructure lifecycle
- Environment setup
- Cleanup guarantees
- Deterministic time and randomness where relevant
- Test command selection for changed modules

### Test integrity

Add safeguards where feasible to detect:

- Tests removed without explanation
- Assertions weakened substantially
- Tests skipped or marked pending
- Broad new ignore patterns
- Coverage thresholds reduced
- Tests that pass only because errors are swallowed

Do not build a fragile text-matching detector that creates false confidence. If reliable automatic detection is not feasible, use a protected-file review rule and diff-based reviewer checklist.

### Coverage

- Establish the current baseline.
- Do not claim coverage proves correctness.
- Do not impose an arbitrary global 100% threshold.
- Add thresholds only when the existing coverage tool supports reliable enforcement.
- Never lower a threshold to make a change pass without approval.
- Consider stricter coverage for critical modules than for generated or low-risk code.

---

## 7. Architecture enforcement — Phase Q4

Use the existing architecture and bounded-context design as the source of truth.

Create machine-checkable rules for boundaries that can be enforced reliably.

Potential rules for ClipForge, subject to validation against the actual architecture:

- Domain code must not import infrastructure implementations directly.
- One bounded context must not write another context's owned tables/repositories.
- Provider-specific code must not leak into core domain logic.
- UI/API layers must not bypass application/domain policies.
- Shared modules must remain small and intentional.
- Circular dependencies are prohibited.
- Dependency direction must be explicit.
- Platform adapters must implement the shared provider contract.
- Secrets and credentials must not enter logs, fixtures, or committed configuration.

### Implementation requirements

- Prefer a supported dependency-rule tool or a small deterministic script.
- Make violations identify the importing file, imported file, and violated rule.
- Add a positive test proving allowed dependencies still work.
- Add a negative fixture or test proving a forbidden dependency is detected.
- Avoid enforcing rules that contradict the current code until the migration path is documented.
- Do not silently rewrite architecture to satisfy a new checker.

---

## 8. Independent AI code review — Phase Q5/Q6

Create a review protocol and prompt/template at `quality/feature-contract/REVIEW_CHECKLIST.md`.

The reviewer must receive:

- Feature contract and acceptance criteria
- Relevant architecture rules and ADRs
- Actual diff
- Test results and commands
- Baseline failures, if any
- Changed-file scope
- Risk classification

### Review dimensions

1. Requirements and acceptance criteria
2. Correctness and edge cases
3. Data integrity and state transitions
4. Concurrency, retries, and idempotency
5. Security, authorization, and secret handling
6. Architecture and dependency boundaries
7. Error handling and observability
8. Resource usage and performance
9. Test quality and missing scenarios
10. Migration, compatibility, and rollback
11. Unnecessary complexity or broad refactoring

### Review output format

Each finding must contain:

- Severity: P0, P1, P2, or P3
- File and line reference
- Evidence from the code
- Why it matters
- Concrete remediation
- Whether it blocks merge

Severity definitions:

- **P0:** Critical security issue, data loss, rights/policy bypass, or catastrophic corruption.
- **P1:** Major correctness, reliability, security, or architecture violation.
- **P2:** Meaningful maintainability or risk issue.
- **P3:** Optional improvement.

No finding may be based solely on vague preference.

### Reviewer independence

- The implementation agent cannot be the only reviewer.
- Prefer a separate agent session/model or a human reviewer.
- The reviewer should have read-only access where possible.
- The reviewer must not edit the code during the review pass.
- A fix agent may address findings, but the reviewer must re-review the resulting diff.
- AI review is advisory unless a deterministic policy or human decision makes the finding blocking.

Do not claim that multiple agents provide independence if they share the same context and simply approve one another without inspecting evidence.

---

## 9. Merge and policy protection — Phase Q7

Configure repository merge protections where permissions allow.

### Required merge conditions

- All required CI checks pass.
- No unresolved P0/P1 review finding.
- Acceptance criteria are verified.
- Required approval exists.
- High-risk changes receive human approval.
- Quality-policy changes receive stricter review.
- The branch is up to date when required by repository policy.

### Protected quality files

Create or update CODEOWNERS only when actual owners are known.

Protect, at minimum, the quality system's:

- CI workflows
- Quality scripts
- Lint/type/test configuration
- Architecture rules
- Agent policy
- Test policy
- Security scanning configuration

Do not invent owner usernames or teams.

### Remote configuration limitation

If the agent lacks repository-admin permissions:

1. Create the required configuration files.
2. Generate a precise manual setup checklist.
3. Identify the exact repository settings that remain unconfigured.
4. Do not report branch protection as active until verified.

---

## 10. Agent implementation protocol — Phase Q8

Create or update the repository's agent instructions (`AGENTS.md` or existing equivalent).

The instructions must require this loop:

```text
READ
  Read feature contract, architecture, ADRs, and current code.

PLAN
  State intended files, design, tests, and risks.

IMPLEMENT
  Make the smallest complete change.

VERIFY
  Run relevant checks; then run the required quality command.

REVIEW
  Submit the diff and evidence to an independent reviewer.

FIX
  Address valid findings without weakening quality rules.

RE-VERIFY
  Re-run affected checks and required full gates.

REPORT
  Provide exact evidence and remaining risks.
```

### Bounded correction loop

- Set a finite retry limit (default: 3 meaningful fix-and-verify cycles).
- Do not repeat an identical failed command without changing the cause.
- If the agent cannot resolve a failure, stop and report it.
- Do not bypass a failing gate.
- Do not change acceptance criteria to fit the implementation.
- Do not make unrelated refactors while fixing review findings.

### Required completion report

Every agent task must report:

```text
Task ID:
Summary:
Files changed:
Acceptance criteria:
  - [x] Criterion — evidence
Checks executed:
  - Command — PASS/FAIL/NOT RUN
Tests added or changed:
Architecture impact:
Security/data/rights impact:
Migration/rollback:
Review findings:
Known limitations:
Unresolved blockers:
Assumptions:
```

A `NOT RUN` check must never be presented as passing.

---

## 11. Risk classification

Implement a lightweight risk classification policy.

### Low risk

Examples: documentation, isolated text, small non-critical refactor.

- Fast deterministic checks
- Focused tests
- Normal review

### Medium risk

Examples: API endpoint, application service, database query, new module.

- Relevant integration tests
- Architecture review
- Security and correctness review

### High risk

Examples:

- Database migrations
- Authorization or rights enforcement
- Deletion and cleanup
- Retry/reconciliation
- Provider upload/publish side effects
- Idempotency and concurrency
- CI or quality-policy changes
- Credential handling

Require:

- Full relevant verification
- Failure/recovery tests
- Migration/rollback review when applicable
- Independent review
- Human approval

Risk classification must consider changed files and affected modules. The implementation agent's self-declared risk is not sufficient.

---

## 12. Security and dependency hygiene

Set up tools compatible with the repository's stack and CI provider.

At minimum, evaluate and configure:

- Secret scanning
- Dependency vulnerability scanning
- Static application security analysis
- License checks if required by the project
- Safe CI permissions
- Dependency lockfile validation
- Secure handling of environment variables

Do not add multiple overlapping scanners without a reason.

For every finding:

- Record severity and affected dependency/file.
- Apply safe fixes within scope.
- Avoid automatic major upgrades during bootstrap.
- Document accepted risk and expiry where a finding cannot be fixed immediately.

Never commit real credentials, production data, or private keys.

---

## 13. Resource-aware developer workflow

ClipForge development must remain usable on a low-memory workstation.

- Fast checks should finish quickly and run incrementally.
- Heavy integration tests should run on demand or in CI.
- Avoid launching duplicate databases, containers, or browser processes.
- Do not run all test suites concurrently if memory is constrained.
- Reuse existing local services.
- Provide commands for both focused verification and full verification.
- Document expected resource requirements and cleanup commands.

The quality system must not require a large always-on orchestration service.

---

## 14. Quality metrics — Phase Q9

Start with metrics that lead to action:

- CI pass/fail rate
- Test duration
- Flaky-test rate
- Defects found after merge
- Review findings by severity
- Repeated architecture violations
- Quality-policy bypass attempts
- Coverage trend for critical modules
- Time to diagnose and fix a failed gate

Do not optimize for vanity metrics such as total test count or raw lines of coverage.

Create a simple report first. Do not build a dashboard unless the repository already has one or the data demonstrates a need.

---

## 15. Feature backlog and execution order

Implement the setup as small phases. Each phase must have a completion report and tests.

| ID | Feature | Acceptance criteria |
|---|---|---|
| Q0 | Repository baseline | Stack, commands, current failures, and gaps are documented |
| Q1 | Local quality command | One documented command runs mandatory local checks and returns correct exit status |
| Q2 | CI pipeline | Clean CI runs required checks and blocks on failure |
| Q3 | Test harness | Test conventions, fixtures, isolation, and cleanup are documented/enforced |
| Q4 | Architecture rules | At least one important boundary is automatically checked with positive and negative tests |
| Q5 | Feature contract | Template defines scope, criteria, risks, tests, and verification |
| Q6 | Independent review | Review checklist and structured finding format exist; review is separate from implementation |
| Q7 | Merge protection | Required checks and protected-file rules are configured or manual setup steps are documented |
| Q8 | Agent protocol | Agent instructions enforce bounded implementation, verification, review, and reporting |
| Q9 | Quality reporting | Baseline and actionable quality metrics are recorded |
| Q10 | Persistent progress tracker | Registry, state machine, dependency validation, evidence, dashboard, and handoff work |

Do not implement all phases in one giant change. Use separate commits or pull requests when practical.

---

## 16. Definition of Done for this bootstrap

This task is complete only when:

- [ ] Repository baseline has been captured.
- [ ] Existing quality tools were inspected and reused where appropriate.
- [ ] A documented local verification command exists.
- [ ] CI runs the mandatory checks.
- [ ] Mandatory checks fail correctly when intentionally tested in a safe fixture.
- [ ] Test conventions and test integrity policy are documented.
- [ ] At least one meaningful architecture boundary is enforced automatically.
- [ ] Feature contract and review templates exist.
- [ ] Agent implementation protocol is installed in repository instructions.
- [ ] Quality-policy files have protection guidance.
- [ ] Persistent feature registry and state machine are implemented and validated.
- [ ] Requirement-to-test/evidence traceability is available.
- [ ] Progress dashboard/report and stale-work detection are implemented.
- [ ] Merge protection is configured or an exact manual checklist is provided.
- [ ] Security/dependency checks are configured or justified as deferred.
- [ ] Resource-aware commands are documented.
- [ ] No unrelated product features were implemented.
- [ ] No existing tests or quality thresholds were weakened to obtain green CI.
- [ ] All executed checks and all unexecuted checks are reported truthfully.
- [ ] Changes are reviewed and the final diff is summarized.

---

## 17. Final execution instructions to the agent

Start with Q0. Inspect the repository and report the detected stack and baseline before making structural changes.

Then implement Q1–Q9 in the smallest safe increments. You may combine phases only when the dependency is direct and the resulting change remains independently testable.

For each phase:

1. Explain the intended change briefly.
2. List files expected to change.
3. Implement only that phase.
4. Add tests for its behavior.
5. Run the relevant checks.
6. Inspect the diff for accidental scope expansion.
7. Produce the required completion report.
8. Stop if a decision requires human input.

At the end, provide:

- Quality-system architecture
- Files created or modified
- Commands to use locally
- CI workflow and required checks
- Test and review workflow
- Repository settings still requiring human/admin action
- Baseline failures and deferred items
- Exact verification evidence
- Recommended next step for the first ClipForge product feature

**Success means the repository has enforceable quality controls that future AI agents cannot casually bypass—not that the agent has merely created a collection of quality documents.**


---

## 18. Persistent feature progress tracking — Phase Q10

**This subsystem is mandatory.** The quality system is incomplete until progress is persisted, dependency-aware, and auditable.

The purpose is to prevent missing work across a large feature backlog, multiple agents, and multiple sessions.

### 18.1 Source of truth

Create a repository-owned feature registry. Prefer a machine-readable file such as:

```text
project/
  tracking/
    feature-registry.yaml
    README.md
    templates/
      feature.yaml
    reports/
        .gitkeep
```

Adapt paths to the existing repository. Do not maintain competing hand-edited progress lists.

The registry is the authoritative state. Markdown dashboards and summaries should be generated from it, or clearly treated as views—not alternate sources of truth.

Use a format that can be validated and diffed reliably. YAML is acceptable if a schema and parser are available; JSON is a valid alternative.

### 18.2 Every work item must have a stable identity

Each feature/task must include:

```yaml
id: CF-Q10-001
title: Example feature
type: feature # epic | feature | task | bug | spike | chore
parent_id: null
status: planned
priority: P1
risk: medium
owner: null
dependencies: []
spec_reference: null
acceptance_criteria:
  - id: AC-1
    description: Observable behavior
    status: pending
    evidence: null
implementation:
  status: pending
  files: []
tests:
  status: pending
  cases: []
  evidence: []
review:
  status: pending
  findings: []
verification:
  status: pending
  commands: []
  evidence: []
blocked_reason: null
created_at: null
updated_at: null
completed_at: null
```

This is an illustrative schema. The agent must define and validate the final schema before populating the real backlog.

Rules:

- IDs are unique, stable, and never reused.
- Renaming a feature must not change its ID.
- Every child task has a valid parent when one exists.
- Dependencies must reference valid IDs.
- Cyclic dependencies are prohibited.
- Each feature has explicit acceptance criteria.
- Large features must be decomposed into independently verifiable work items.
- A task with no observable acceptance criteria is not ready for implementation.

### 18.3 State machine

Use explicit statuses. Do not use vague statuses such as “almost done.”

Recommended lifecycle:

```text
DRAFT
  -> READY
  -> IN_PROGRESS
  -> IMPLEMENTED
  -> VERIFYING
  -> REVIEW
  -> DONE

Any active state may move to:
  -> BLOCKED

BLOCKED
  -> previous active state, after blocker resolution

Any item may move to:
  -> CANCELLED
  -> DEFERRED
```

Define allowed transitions in code and validate every registry update.

Meanings:

- **DRAFT:** Work is not sufficiently specified.
- **READY:** Scope, acceptance criteria, dependencies, and test expectations are clear.
- **IN_PROGRESS:** An agent has started implementation.
- **IMPLEMENTED:** Code exists, but required verification is not complete.
- **VERIFYING:** Tests and deterministic checks are being executed.
- **REVIEW:** Independent review is in progress.
- **BLOCKED:** A documented dependency, decision, environment, or permission prevents progress.
- **DONE:** All completion conditions and evidence are satisfied.
- **DEFERRED:** Explicitly postponed with reason and follow-up condition.
- **CANCELLED:** Explicitly removed from scope with an approved reason.

Do not allow direct `READY -> DONE` or `IN_PROGRESS -> DONE` transitions.

### 18.4 Definition of Done for each feature

A feature may be marked `DONE` only if:

- [ ] Acceptance criteria are individually verified.
- [ ] Implementation is complete and within approved scope.
- [ ] Required tests exist and pass.
- [ ] Mandatory quality checks pass.
- [ ] Architecture constraints pass.
- [ ] Review is complete.
- [ ] No blocking review finding remains.
- [ ] Required documentation is updated.
- [ ] Migration/rollback evidence exists when applicable.
- [ ] Verification evidence is stored or linked.
- [ ] Dependencies and child tasks are reconciled.
- [ ] Registry state is updated in the same change or immediately alongside the implementation.

A checkbox alone is not evidence. Each completed criterion must link to a test, command output, code location, review result, or other verifiable artifact.

### 18.5 Requirement-to-delivery traceability

Create a traceability relationship:

```text
Product requirement
  -> Architecture/ADR decision
  -> Epic
  -> Feature
  -> Acceptance criterion
  -> Implementation files
  -> Test case
  -> Review finding/resolution
  -> Verification evidence
  -> Completed release
```

Use IDs to connect these artifacts.

The tracking system must detect:

- Requirements with no feature/task.
- Features with no acceptance criteria.
- Acceptance criteria with no verification method.
- Implemented features with no tests where tests are required.
- Tests that do not map to a requirement or behavior.
- Completed parents with incomplete children.
- Tasks marked done while dependencies remain unresolved.
- Deferred or cancelled work without a reason.
- Unlinked high-risk changes.

For ClipForge, trace important LLD invariants and ADR requirements to at least one feature and one verification method. Do not assume that merely mentioning an invariant in a document means it has been implemented.

### 18.6 Dependency-aware scheduling

The tracker must distinguish:

- **Blocked by dependency:** prerequisite work is incomplete.
- **Blocked by decision:** a human/product/architecture decision is required.
- **Blocked by environment:** credentials, infrastructure, or permissions are unavailable.
- **Blocked by defect:** another feature or system is failing.
- **Blocked by agent:** work is stalled or the agent cannot proceed.

For each blocked item, record:

- Blocker category
- Blocking feature or decision ID
- Description
- Person/role needed to resolve it
- Date identified
- Next action

The tracker should calculate which tasks are ready to start based on dependency completion.

Do not let an agent select a task whose required dependencies are incomplete unless the task is explicitly marked as parallelizable.

### 18.7 Session handoff and progress reconciliation

At the start of every agent session:

1. Read the registry.
2. Read the relevant feature specification and dependencies.
3. Inspect Git status and recent commits.
4. Compare tracked status with actual code/tests.
5. Identify the next READY task.
6. Confirm its scope and expected completion evidence.

At the end of every session:

1. Update the registry based on actual work—not intention.
2. Record commands actually executed and their results.
3. Record changed files and test cases.
4. Add review findings and blockers.
5. Reconcile parent/child status.
6. Identify the next READY task.
7. Produce a concise handoff report.

If the agent crashes or loses context, another agent must be able to resume using repository state alone.

### 18.8 Progress reporting

Generate a compact progress report from the registry.

Minimum dashboard fields:

- Total items by type
- Counts by status
- Completed versus total scope
- Ready tasks
- Blocked tasks and blocker reasons
- Overdue/stale in-progress tasks
- Critical-path tasks
- Features missing tests or verification evidence
- High-risk features awaiting review
- Deferred/cancelled scope
- Last registry update

Use honest progress calculations.

Do not calculate project completion by counting every task equally if tasks vary greatly in scope. Report both:

1. **Item completion:** completed items / total items.
2. **Milestone completion:** acceptance criteria completed / total acceptance criteria, with explicit weighting only if the team defines it.

Never present a subjective AI-generated percentage as factual progress.

### 18.9 Stale-work detection

Add a deterministic check for:

- IN_PROGRESS items with no update beyond a configurable interval.
- BLOCKED items with no next action.
- READY items whose dependencies are invalid.
- DONE items missing evidence.
- Parent items whose children are not reconciled.
- Registry references to deleted or unknown files/IDs.

Staleness should create a warning or report initially. Do not automatically mark work complete or cancel it.

### 18.10 Tracker validation and tests

Implement a registry validator and test it.

It must detect at least:

- Duplicate IDs
- Invalid statuses
- Invalid status transitions
- Missing required fields
- Invalid dependency references
- Dependency cycles
- Missing acceptance criteria
- Invalid parent-child relationships
- DONE items without required evidence
- Inconsistent parent/child completion
- Invalid traceability references

Add positive and negative fixtures. A deliberately invalid registry must cause the validator to fail.

### 18.11 Change discipline

- Registry changes must be committed with the work they describe when practical.
- Do not mark work complete in advance.
- Do not delete completed items; preserve history.
- Use explicit cancellation/deferment instead of silently removing scope.
- A feature split or merge must preserve traceability to the original IDs.
- Do not let agents bulk-mark many tasks done without verifying each task's evidence.
- Do not use the tracker as a substitute for Git history, tests, or review.

### 18.12 Q10 acceptance criteria

Q10 is complete only when:

- [ ] A canonical machine-readable registry exists.
- [ ] Its schema is documented and validated.
- [ ] Stable IDs and required metadata are enforced.
- [ ] Status transitions are validated.
- [ ] Dependency validation and cycle detection work.
- [ ] Feature Definition of Done is encoded or checked.
- [ ] Requirement-to-test/evidence traceability is represented.
- [ ] A progress report can be generated from the registry.
- [ ] Stale and blocked work can be surfaced.
- [ ] Parent/child reconciliation is tested.
- [ ] Session handoff instructions are part of agent rules.
- [ ] A sample feature can move from READY to DONE with evidence.
- [ ] Invalid sample data causes validation failure.
- [ ] No product feature was implemented merely to demonstrate the tracker.

---

## 19. Revised execution order

Q10 is not an optional future enhancement. Implement the tracker early enough that the remaining quality-system work is tracked by the system itself.

Recommended order:

1. Q0 — Repository baseline
2. Q10-A — Registry schema, IDs, and validator
3. Q10-B — Status machine and dependency validation
4. Q1 — Local verification command
5. Q2 — CI pipeline
6. Q3 — Test harness
7. Q4 — Architecture enforcement
8. Q5 — Feature contract and traceability
9. Q6 — Independent review protocol
10. Q7 — Merge and quality-policy protection
11. Q8 — Agent implementation/session handoff protocol
12. Q10-C — Progress report and stale-work detection
13. Q9 — Quality metrics

Track every phase as a registry item. The bootstrap task itself must not remain an untracked mega-task.

