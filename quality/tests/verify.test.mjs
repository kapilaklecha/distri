import assert from 'node:assert/strict';
import test from 'node:test';
import { statusFromExitCode, steps } from '../scripts/verify.mjs';

test('verify executes onboarding gates', () => {
  const names = steps.map(([name]) => name);
  assert.ok(names.includes('tracking'));
  assert.ok(names.includes('agent-contract'));
  assert.ok(names.includes('agent-context'));
});

test('verify maps successful execution to PASS', () => {
  assert.equal(statusFromExitCode(0), 'PASS');
});

test('verify maps skip exit code to SKIP', () => {
  assert.equal(statusFromExitCode(2), 'SKIP');
});

test('verify maps failure and spawn errors to FAIL', () => {
  assert.equal(statusFromExitCode(1), 'FAIL');
  assert.equal(statusFromExitCode(0, new Error('spawn failed')), 'FAIL');
});
