# Review Checklist

The reviewer receives the feature contract, sprint and milestone records, architecture rules, ADRs, actual diff, test results, changed-file scope, baseline failures, and risk classification.

## Review dimensions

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
12. Sprint and milestone goal, description, limits, and ticket links

## Finding format

Each finding must include:

- Severity: P0, P1, P2, or P3
- File and line reference
- Evidence from the code
- Why it matters
- Concrete remediation
- Whether it blocks merge

## Severity

- P0: critical security issue, data loss, rights or policy bypass, or catastrophic corruption.
- P1: major correctness, reliability, security, or architecture violation.
- P2: meaningful maintainability or risk issue.
- P3: optional improvement.

Do not report vague preference as a finding. The implementation agent must not be the sole reviewer.
