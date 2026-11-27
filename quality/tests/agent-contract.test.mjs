import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENT_CONTRACT_FILES, validateAgentContract } from '../scripts/check-agent-contract.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function makeTempRoot() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-contract-'));
  for (const file of AGENT_CONTRACT_FILES) {
    const source = path.join(root, file);
    const target = path.join(temp, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
  }
  return temp;
}

test('valid agent contract passes', () => {
  const temp = makeTempRoot();
  try {
    assert.deepEqual(validateAgentContract(temp), []);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('missing platform adapter detected', () => {
  const temp = makeTempRoot();
  try {
    fs.rmSync(path.join(temp, 'CLAUDE.md'));
    const issues = validateAgentContract(temp);
    assert.ok(issues.some((issue) => issue.includes('missing agent contract file: CLAUDE.md')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('missing onboarding implementation detected', () => {
  const temp = makeTempRoot();
  try {
    fs.rmSync(path.join(temp, 'quality/scripts/agent-context.mjs'));
    const issues = validateAgentContract(temp);
    assert.ok(issues.some((issue) => issue.includes('missing agent contract file: quality/scripts/agent-context.mjs')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('missing phrase target detected', () => {
  const temp = makeTempRoot();
  try {
    fs.rmSync(path.join(temp, 'project/tracking/README.md'));
    const issues = validateAgentContract(temp);
    assert.ok(issues.some((issue) => issue.includes('project/tracking/README.md is missing required phrase target')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('wrong script target detected', () => {
  const temp = makeTempRoot();
  try {
    const packagePath = path.join(temp, 'package.json');
    const packageData = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    packageData.scripts['agent:context'] = 'node missing.mjs';
    fs.writeFileSync(packagePath, JSON.stringify(packageData, null, 2));
    const issues = validateAgentContract(temp);
    assert.ok(issues.some((issue) => issue.includes('package.json script agent:context must target')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('missing agent script detected', () => {
  const temp = makeTempRoot();
  try {
    const packagePath = path.join(temp, 'package.json');
    const packageData = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    delete packageData.scripts['agent:context'];
    fs.writeFileSync(packagePath, JSON.stringify(packageData, null, 2));
    const issues = validateAgentContract(temp);
    assert.ok(issues.some((issue) => issue.includes('package.json is missing required script: agent:context')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('agent context executes', () => {
  const result = spawnSync(process.execPath, [path.join(root, 'quality/scripts/agent-context.mjs')], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
  assert.match(result.stdout, /# Agent context/);
});

test('stale YAML registry detected', () => {
  const temp = makeTempRoot();
  try {
    fs.writeFileSync(path.join(temp, 'project/tracking/feature-registry.yaml'), 'items: []\n');
    const issues = validateAgentContract(temp);
    assert.ok(issues.some((issue) => issue.includes('stale agent contract file exists')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
