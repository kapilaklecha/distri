import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRegistry } from '../scripts/lib/registry.mjs';
import { GENESIS_HASH, LEDGER_PATH, TRACKED_FILES, readLedger, sha256, validateTrackingLedger } from '../scripts/lib/tracking-ledger.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const scripts = path.join(root, 'quality/scripts');

function copyTree(source, target) {
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (['.git', '.turbo', 'node_modules'].includes(entry.name)) {
      continue;
    }
    const sourcePath = path.join(source, entry.name);
    const targetPath = path.join(target, entry.name);
    if (entry.isDirectory()) {
      copyTree(sourcePath, targetPath);
    } else {
      fs.copyFileSync(sourcePath, targetPath);
    }
  }
}

function makeTempRoot() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'tracking-ledger-'));
  copyTree(root, temp);
  return temp;
}

function runScript(name, args, cwd, env = {}) {
  return spawnSync(process.execPath, [path.join(scripts, name), ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...env }
  });
}

function writeJsonInput(temp, name, value) {
  const target = path.join(temp, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  return target;
}

function registryFrom(temp) {
  return JSON.parse(fs.readFileSync(path.join(temp, TRACKED_FILES[0]), 'utf8'));
}

test('valid tracking ledger passes', () => {
  const temp = makeTempRoot();
  try {
    assert.deepEqual(validateTrackingLedger(temp), []);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('direct registry edit is detected', () => {
  const temp = makeTempRoot();
  try {
    const file = path.join(temp, TRACKED_FILES[0]);
    const registry = registryFrom(temp);
    registry.items[0].title = 'Directly edited title';
    fs.writeFileSync(file, `${JSON.stringify(registry, null, 2)}\n`, 'utf8');
    const issues = validateTrackingLedger(temp);
    assert.ok(issues.some((issue) => issue.includes('feature-registry.json does not match')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('deleted ledger entry is detected', () => {
  const temp = makeTempRoot();
  try {
    const ledger = readLedger(temp);
    ledger.entries.pop();
    fs.writeFileSync(path.join(temp, LEDGER_PATH), `${JSON.stringify(ledger, null, 2)}\n`, 'utf8');
    assert.ok(validateTrackingLedger(temp).length > 0);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('tampered ledger entry is detected', () => {
  const temp = makeTempRoot();
  try {
    const ledger = readLedger(temp);
    ledger.entries[0].details.reason = 'Tampered reason';
    fs.writeFileSync(path.join(temp, LEDGER_PATH), `${JSON.stringify(ledger, null, 2)}\n`, 'utf8');
    const issues = validateTrackingLedger(temp);
    assert.ok(issues.some((issue) => issue.includes('hash does not match')));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('tracking scripts create, transition, and update through the ledger', () => {
  const temp = makeTempRoot();
  try {
    const sprintInput = writeJsonInput(temp, 'inputs/sprint.json', {
      id: 'SPRINT-TEST',
      title: 'Test sprint',
      description: 'Test sprint description',
      goal: 'Prove scripted creation',
      startDate: '2026-11-27',
      targetEndDate: '2026-12-04',
      exitCriteria: ['The sprint is created by script']
    });
    const milestoneInput = writeJsonInput(temp, 'inputs/milestone.json', {
      id: 'MS-TEST-1',
      sprintId: 'SPRINT-TEST',
      title: 'Test milestone',
      description: 'Test milestone description',
      goal: 'Prove scripted milestone creation',
      exitCriteria: ['The milestone is created by script']
    });
    const ticketInput = writeJsonInput(temp, 'inputs/ticket.json', {
      id: 'CF-TEST-001',
      sprintId: 'SPRINT-TEST',
      milestoneId: 'MS-TEST-1',
      title: 'Test ticket',
      type: 'chore',
      priority: 'P2',
      risk: 'low',
      owner: 'agent',
      dependencies: [],
      specReference: 'Tracking script test',
      sourceRefs: ['SPEC'],
      adrRefs: [],
      acceptanceCriteria: [{ id: 'AC-TEST-1', description: 'The ticket is created by script' }]
    });

    assert.equal(runScript('tracking-create.mjs', ['sprint', sprintInput], temp).status, 0);
    assert.equal(runScript('tracking-create.mjs', ['milestone', milestoneInput], temp).status, 0);
    assert.equal(runScript('tracking-create.mjs', ['ticket', ticketInput], temp).status, 0);

    const afterCreate = registryFrom(temp);
    assert.ok(afterCreate.sprints.some((sprint) => sprint.id === 'SPRINT-TEST'));
    assert.ok(afterCreate.milestones.some((milestone) => milestone.id === 'MS-TEST-1'));
    assert.ok(afterCreate.items.some((item) => item.id === 'CF-TEST-001'));
    assert.deepEqual(validateRegistry(afterCreate), []);
    assert.deepEqual(validateTrackingLedger(temp), []);

    assert.equal(runScript('tracking-transition.mjs', ['SPRINT-TEST', 'ACTIVE'], temp).status, 0);
    assert.equal(runScript('tracking-transition.mjs', ['MS-TEST-1', 'ACTIVE'], temp).status, 0);
    assert.equal(runScript('tracking-transition.mjs', ['CF-TEST-001', 'IN_PROGRESS'], temp).status, 0);

    const invalidTransition = runScript('tracking-transition.mjs', ['CF-TEST-001', 'DONE'], temp);
    assert.notEqual(invalidTransition.status, 0);

    const patchInput = writeJsonInput(temp, 'inputs/ticket-update.json', {
      implementation: { status: 'done', files: ['project/tracking/feature-registry.json'], reason: null },
      verification: { status: 'passed', commands: ['pnpm test'], evidence: ['project/tracking/feature-registry.json'] },
      acceptanceCriteria: [{ id: 'AC-TEST-1', status: 'verified', evidence: ['project/tracking/feature-registry.json'] }]
    });
    assert.equal(runScript('tracking-update.mjs', ['CF-TEST-001', patchInput], temp).status, 0);

    const updated = registryFrom(temp);
    const ticket = updated.items.find((item) => item.id === 'CF-TEST-001');
    assert.equal(ticket.implementation.status, 'done');
    assert.equal(ticket.acceptanceCriteria[0].status, 'verified');

    const ledger = readLedger(temp);
    const last = ledger.entries[ledger.entries.length - 1];
    assert.equal(last.action, 'UPDATE');
    assert.equal(last.details.before.status, 'IN_PROGRESS');
    assert.equal(last.details.after.status, 'IN_PROGRESS');
    assert.deepEqual(validateTrackingLedger(temp), []);

    const forbiddenPatch = writeJsonInput(temp, 'inputs/forbidden.json', { status: 'DONE' });
    assert.notEqual(runScript('tracking-update.mjs', ['CF-TEST-001', forbiddenPatch], temp).status, 0);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('evidence patches must reference existing artifacts', () => {
  const temp = makeTempRoot();
  try {
    const patch = writeJsonInput(temp, 'inputs/missing-evidence.json', {
      verification: { status: 'passed', commands: ['pnpm test'], evidence: ['does-not-exist'] }
    });
    const result = runScript('tracking-update.mjs', ['CF-Q13-001', patch], temp, { TRACKING_LOCK_TIMEOUT_MS: '50' });
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}${result.stderr}`, /evidence artifact does not exist/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('tracking writes reject stale registry state', () => {
  const temp = makeTempRoot();
  try {
    const registry = registryFrom(temp);
    registry.items[0].title = 'Changed without a script';
    fs.writeFileSync(path.join(temp, TRACKED_FILES[0]), `${JSON.stringify(registry, null, 2)}\n`, 'utf8');
    const result = runScript('tracking-transition.mjs', ['CF-Q13-001', 'DONE'], temp, { TRACKING_LOCK_TIMEOUT_MS: '50' });
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}${result.stderr}`, /tracking state is not synced/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('tracking writes refuse a held lock', () => {
  const temp = makeTempRoot();
  try {
    const lockPath = path.join(temp, 'project/tracking/.write.lock');
    fs.mkdirSync(lockPath, { recursive: true });
    fs.writeFileSync(path.join(lockPath, 'owner.json'), `${JSON.stringify({ token: 'held', pid: process.pid, timestamp: new Date().toISOString() })}\n`, 'utf8');
    const result = runScript('tracking-transition.mjs', ['CF-Q13-001', 'DONE'], temp, { TRACKING_LOCK_TIMEOUT_MS: '50' });
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}${result.stderr}`, /tracking write lock is held/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('recovery reports a missing ledger snapshot', () => {
  const temp = makeTempRoot();
  try {
    const ledger = readLedger(temp);
    let previousHash = GENESIS_HASH;
    for (const entry of ledger.entries) {
      delete entry.details?.registryAfterText;
      delete entry.details?.registryBeforeText;
      entry.previousHash = previousHash;
      delete entry.hash;
      entry.hash = sha256(entry);
      previousHash = entry.hash;
    }
    fs.writeFileSync(path.join(temp, LEDGER_PATH), `${JSON.stringify(ledger, null, 2)}\n`, 'utf8');

    const registry = registryFrom(temp);
    registry.items[0].title = 'Directly edited title';
    fs.writeFileSync(path.join(temp, TRACKED_FILES[0]), `${JSON.stringify(registry, null, 2)}\n`, 'utf8');

    const result = runScript('tracking-recover.mjs', [], temp, { TRACKING_LOCK_TIMEOUT_MS: '50' });
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}${result.stderr}`, /no full registry snapshot/);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('tracking recovery restores the registry from the latest ledger snapshot', () => {
  const temp = makeTempRoot();
  try {
    const file = path.join(temp, TRACKED_FILES[0]);
    const recoveryRegistry = registryFrom(temp);
    const patch = writeJsonInput(temp, 'inputs/recovery-update.json', { implementation: { reason: 'Recovery test' } });
    const update = runScript('tracking-update.mjs', [recoveryRegistry.items[0].id, patch], temp, { TRACKING_LOCK_TIMEOUT_MS: '50' });
    assert.equal(update.status, 0, `${update.stdout}${update.stderr}`);

    const original = fs.readFileSync(file, 'utf8');
    const registry = registryFrom(temp);
    registry.items[0].title = 'Directly edited title';
    fs.writeFileSync(file, `${JSON.stringify(registry, null, 2)}\n`, 'utf8');
    assert.ok(validateTrackingLedger(temp).length > 0);

    const result = runScript('tracking-recover.mjs', [], temp, { TRACKING_LOCK_TIMEOUT_MS: '50' });
    assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
    assert.equal(fs.readFileSync(file, 'utf8'), original);
    assert.deepEqual(validateTrackingLedger(temp), []);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
