# Manual Repository Setup

The agent created local quality files. It cannot verify remote repository settings.

## Required human/admin actions

1. Confirm the remote repository and default branch and install pnpm 10.23.0 through Corepack or the CI setup action.
2. Enable branch protection on `main`.
3. Require the `quality` status check to pass before merge.
4. Require at least one human approval.
5. Dismiss stale approvals when new commits are pushed.
6. Block force pushes and branch deletion.
7. Require branches to be up to date before merge.
8. Add CODEOWNERS only after real owners are known.
9. Protect these paths through CODEOWNERS or repository rules:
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
10. Pin third-party GitHub Actions to immutable commit SHAs when repository policy requires it.
11. Verify that secrets are not exposed to pull requests from forks.
12. Record the verification result here with date and reviewer.

## Deferred controls

- Static application security analysis: deferred until application source exists. Owner: repository maintainer. Review by: first feature pull request. Rationale: no application code is present in this bootstrap.
- Remote CI execution: `NOT RUN`. The workflow is authored but cannot execute until the repository is pushed to a remote.
- Branch protection: not active and must not be reported as active.

## Verification record

Pending human/admin action. Record date, reviewer, CI run URL, and result after the first remote run.
