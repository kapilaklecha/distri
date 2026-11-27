# ADR-019: Monorepo Package Management and Task Orchestration

- **Status:** Accepted
- **Date:** 2026-11-27
- **Registry ID:** ADR-019; this file retains its earlier working filename
- **Decision owners:** ClipForge Factory maintainers
- **Related documents:**
  - `ClipForge_Factory_Implementation_Spec_Architecture_Review(3).md`
  - `ClipForge_Factory_LLD_v3_AI_Agent_Ready.md`

## Context

ClipForge Factory is defined as a monorepo. The architecture contains multiple applications and worker entry points, plus shared packages for database access, contracts/types, configuration, queues, storage, provider adapters, media processing, and observability.

The repository must support:

- Explicit dependency relationships between applications and shared packages.
- Consistent package-level commands for build, test, lint, and type-check.
- Running only tasks affected by a change where that is safe.
- Reproducible CI execution and useful caching.
- Architecture boundaries that remain enforceable when code is generated or modified by AI agents.
- A modest local development footprint. The developer environment includes an 8 GB RAM machine, so tooling must not require a large always-running service fleet.

The architecture specifies the monorepo layout but does not currently select a workspace package manager or task orchestrator.

## Decision

Adopt the following tooling baseline, subject to maintainer approval:

1. **pnpm** is the package manager.
2. **pnpm workspaces** define and link workspace packages.
3. **Turborepo** orchestrates build, test, lint, and type-check tasks across the workspace, including dependency-aware execution and task caching.
4. Each application and package owns canonical scripts in its `package.json`. Root scripts provide convenient entry points; they must not duplicate task logic.
5. **ESLint rules, TypeScript constraints, and automated architecture tests** enforce dependency boundaries. Turborepo is a task runner, not the architecture enforcement mechanism.
6. GitHub Actions runs the required deterministic CI gates. Affected-task execution may optimize CI, but required repository-wide checks and release gates must not be skipped merely because a change appears isolated.
7. Do not add Nx or a second task orchestrator alongside Turborepo.

## Workspace conventions

- Use a root `pnpm-workspace.yaml` to declare workspace locations.
- Use a root `package.json` for package-manager metadata and shared command entry points.
- Pin the package manager version through the `packageManager` field and commit the lockfile.
- Declare dependencies explicitly. Do not rely on accidental hoisting or undeclared transitive dependencies.
- Shared packages expose intentional public entry points; consumers must not import arbitrary internal files.
- Configure Turborepo task dependencies, inputs, outputs, and cache behavior explicitly. Do not cache tasks with undeclared side effects.
- Environment variables that affect task results must be declared in task configuration so cache hits cannot return incorrect results.
- CI and local development must use the same canonical scripts.

## Alternatives considered

### pnpm workspaces without a task orchestrator

**Pros:** Lowest tooling complexity; sufficient for a small repository; fewer configuration files.

**Cons:** Does not provide a complete dependency-aware task graph or shared task cache by itself. As the number of applications and packages grows, task ordering and selective execution become custom scripting concerns.

**Disposition:** Valid fallback if the repository remains small. Not the preferred baseline for the planned application and worker layout.

### Nx

**Pros:** Strong project graph, affected-task execution, caching, generators, and first-class module-boundary tooling.

**Cons:** More framework and configuration surface than the initial repository needs. Choosing it would require adopting its conventions and deciding how much of its plugin/generator ecosystem to use.

**Disposition:** Do not adopt initially. Re-evaluate if dependency-boundary enforcement, generators, or project-level workflows become a significant maintenance burden.

### npm or Yarn workspaces

**Pros:** Mature workspace support and familiar tooling.

**Cons:** They do not remove the need to choose a separate task orchestrator. pnpm's workspace and dependency installation model is the preferred baseline for this repository.

**Disposition:** Not selected for the initial baseline.

## Consequences

### Positive

- Workspace dependencies are explicit and locally linkable.
- Task execution follows package dependency relationships.
- Repeated deterministic tasks can use local or CI caching.
- AI agents can invoke consistent package-level commands rather than inventing custom build sequences.
- The repository can grow across applications and workers without immediately splitting into separate repositories.

### Negative / costs

- Maintainers must understand pnpm workspace configuration and Turborepo task definitions.
- Incorrect cache inputs or outputs can produce stale or misleading results; cache configuration requires tests and review.
- A task orchestrator adds configuration that must be maintained as packages are introduced.
- Tooling does not itself guarantee correct architecture, tests, or secure code.

## Enforcement and acceptance criteria

This ADR is implemented only when all of the following are true:

- [ ] Root package manager and pnpm version are pinned.
- [ ] Workspace package globs match the approved repository structure.
- [ ] Lockfile is committed and CI installs with frozen-lockfile behavior.
- [ ] Each workspace package declares its real dependencies.
- [ ] Canonical scripts exist for applicable build, lint, type-check, and test tasks.
- [ ] Turborepo task graph defines required dependencies and cache inputs/outputs.
- [ ] CI runs the canonical commands and publishes check results.
- [ ] A test proves a shared-package change triggers the relevant dependent tasks.
- [ ] Architecture tests or lint rules reject at least the key prohibited dependency directions.
- [ ] A cache correctness check confirms environment/configuration changes invalidate affected tasks.
- [ ] No Nx or competing task orchestrator is installed without a superseding ADR.

## Revisit triggers

Reconsider this decision if one or more of the following becomes true:

- The workspace remains small enough that orchestration and caching add more maintenance than value.
- Turborepo cannot express a required workflow reliably.
- Architecture-boundary enforcement becomes a major source of custom maintenance and Nx offers a materially simpler solution.
- CI cache correctness or performance is consistently poor after configuration has been validated.
- The team adopts a different package/runtime strategy that changes workspace needs.

Any replacement must be recorded in a new ADR or an explicit superseding revision. Do not run two orchestrators in parallel as a transitional default.
