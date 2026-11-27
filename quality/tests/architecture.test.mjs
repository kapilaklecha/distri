import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findArchitectureViolations } from '../scripts/check-architecture.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('allowed domain import passes', () => {
  const file = path.join(root, 'packages/domain/__fixtures__/allowed.ts');
  assert.deepEqual(findArchitectureViolations([file], root), []);
});

test('forbidden framework import fails across import forms', () => {
  const fixtures = [
    'forbidden.ts',
    'forbidden-require.ts',
    'forbidden-dynamic.ts',
    'forbidden-reexport.ts',
    'forbidden-side-effect.ts'
  ];

  for (const fixture of fixtures) {
    const file = path.join(root, 'packages/domain/__fixtures__', fixture);
    const issues = findArchitectureViolations([file], root);
    assert.ok(issues.some((issue) => issue.includes('domain-no-frameworks')), `${fixture} was not detected`);
  }
});
