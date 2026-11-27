# Test Conventions

- Tests live under `quality/tests/` and end with `.test.mjs`.
- `pnpm test` discovers all matching files through `quality/scripts/run-tests.mjs`.
- Architecture fixtures live under `__fixtures__` and are excluded from lint, type-check, and build targets.
- Negative fixtures must be referenced by a named test so every intentional violation is exercised.
- Use Node's built-in `node:test` and `node:assert/strict`.
- Deterministic inputs only. Do not read the network, current time, or random values in assertions.
- Do not use `.skip`, `.only`, `xit`, `xdescribe`, `fit`, or `fdescribe`. `check-test-integrity.mjs` detects these literal forms and is advisory only.
- Do not use `@ts-ignore` or `@ts-nocheck` outside tests and fixtures.
- Temporary state must be created in the system temp directory and removed after the test.
- Mock external boundaries at the adapter edge. Never place credentials, media bytes, or raw provider payloads in tests or fixtures.
- Per-module tests must be added with the feature that changes the module. The mandatory gate runs the full discovered suite on every push.
