import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function statusFromExitCode(code, error) {
  if (error) {
    return 'FAIL';
  }

  if (code === 0) {
    return 'PASS';
  }

  if (code === 2) {
    return 'SKIP';
  }

  return 'FAIL';
}

export const steps = [
  ['registry', ['quality/scripts/check-registry.mjs']],
  ['tracking', ['quality/scripts/check-tracking-integrity.mjs']],
  ['agent-contract', ['quality/scripts/check-agent-contract.mjs']],
  ['agent-context', ['quality/scripts/agent-context.mjs']],
  ['format', ['quality/scripts/check-format.mjs']],
  ['lint', ['quality/scripts/check-lint.mjs']],
  ['architecture', ['quality/scripts/check-architecture.mjs']],
  ['test-integrity', ['quality/scripts/check-test-integrity.mjs']],
  ['security', ['quality/scripts/check-security.mjs']],
  ['secret-scan', ['quality/scripts/check-secret-scan.mjs']],
  ['dependencies', ['quality/scripts/check-dependencies.mjs']],
  ['tests', ['quality/scripts/run-tests.mjs']],
  ['types', ['quality/scripts/check-types.mjs']],
  ['build', ['quality/scripts/check-build.mjs']]
];

const skippedInFast = new Set(['tests', 'types', 'build', 'security', 'secret-scan', 'dependencies']);
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const fast = process.argv.includes('--fast');
  const results = [];
  let failed = false;

  for (const [name, args] of steps) {
    if (fast && skippedInFast.has(name)) {
      console.log(`\n== ${name} ==`);
      console.log('SKIP: fast mode');
      results.push([name, 'SKIP']);
      continue;
    }

    console.log(`\n== ${name} ==`);
    const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
    const status = statusFromExitCode(result.status, result.error);
    console.log(`${name} status: ${status}`);
    results.push([name, status]);

    if (status === 'FAIL') {
      failed = true;
    }
  }

  console.log('\n== summary ==');
  for (const [name, status] of results) {
    console.log(`${name}: ${status}`);
  }

  if (failed) {
    process.exit(1);
  }

  console.log(fast ? 'Fast verification passed. This is not a merge gate.' : 'Verification passed.');
}
