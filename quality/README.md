# Quality System

This directory contains the enforceable development controls.

## Source of truth

- `project/tracking/feature-registry.json` is the only progress source of truth.
- `quality/reports/PROGRESS.md` is generated from the registry.
- `quality/reports/BASELINE.md` records the Q0 baseline.
- `quality/reports/METRICS.md` records actionable metrics.
- `quality/reports/MANUAL_SETUP.md` lists settings that require repository-admin action.
- `pnpm-workspace.yaml` and `turbo.json` define the tooling baseline accepted in ADR-019.

## Mandatory local gate

Run `pnpm run verify`.

The gate runs these checks:

1. Registry validation
2. Tracking integrity
3. Agent contract validation
4. File format
5. Lint
6. Architecture boundaries
7. Test integrity
8. Secret scan
9. Dependency vulnerability audit
10. Lockfile validation
11. Tests
12. TypeScript check
13. Build check

Type, build, and architecture checks report `SKIP` when no target exists. They fail when a target exists but required tooling is missing. `verify:fast` is advisory and is never a merge gate.

## Policies and templates

- `POLICY.md` — enforceable quality standards.
- `architecture/RULES.md` — dependency and context rules.
- `feature-contract/FEATURE_TEMPLATE.md` — task scope template.
- `feature-contract/REVIEW_CHECKLIST.md` — independent review protocol.
- `feature-contract/COMPLETION_REPORT_TEMPLATE.md` — completion evidence format.
- `tests/README.md` — test conventions and advisory limits of test-integrity detection.

## Protection

Protected quality files must receive independent review. See `reports/MANUAL_SETUP.md` for remote branch-protection steps.
