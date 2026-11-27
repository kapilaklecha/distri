import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRegistry, selectNextWork } from '../scripts/lib/registry.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const valid = JSON.parse(fs.readFileSync(path.join(root, 'project/tracking/feature-registry.json'), 'utf8'));
const invalid = JSON.parse(fs.readFileSync(path.join(root, 'quality/tests/fixtures/registry-invalid.json'), 'utf8'));

test('valid registry passes', () => {
  assert.deepEqual(validateRegistry(valid), []);
});

test('invalid fixture fails', () => {
  assert.ok(validateRegistry(invalid).length > 0);
});

test('bad transition detected', () => {
  const clone = structuredClone(valid);
  clone.items[0].previousStatus = 'READY';
  clone.items[0].status = 'DONE';
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('invalid status transition')));
});

test('invalid dependency detected', () => {
  const clone = structuredClone(valid);
  clone.items[0].dependencies = ['MISSING-ID'];
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('unknown dependency')));
});

test('unknown ADR reference detected', () => {
  const clone = structuredClone(valid);
  clone.items[0].adrRefs = ['ADR-999'];
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('unknown ADR')));
});

test('verified traceability requires an existing artifact', () => {
  const clone = structuredClone(valid);
  clone.traceability[0].status = 'verified';
  clone.traceability[0].verificationArtifact = 'does-not-exist';
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('verificationArtifact does not exist')));
});

test('pending traceability rejects an artifact claim', () => {
  const clone = structuredClone(valid);
  clone.traceability[0].verificationArtifact = 'quality/reports/REVIEW.md';
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('must be null for pending traceability')));
});

test('missing required field detected', () => {
  const clone = structuredClone(valid);
  delete clone.items[0].owner;
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('.owner is required')));
});

test('parent and child reconciliation detected', () => {
  const clone = structuredClone(valid);
  clone.items[0].parentId = null;
  clone.items[1].parentId = clone.items[0].id;
  clone.items[1].status = 'READY';
  clone.items[1].previousStatus = null;
  clone.items[0].status = 'DONE';
  clone.items[0].previousStatus = 'REVIEW';
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('while children are open')));
});

test('dependency cycle detected', () => {
  const clone = structuredClone(valid);
  clone.items[0].dependencies = [clone.items[1].id];
  clone.items[1].dependencies = [clone.items[0].id];
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('dependency cycle')));
});

test('DONE evidence is required', () => {
  const clone = structuredClone(valid);
  clone.items[0].verification.evidence = [];
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('DONE requires verification evidence')));
});

test('DONE rejects NOT RUN evidence', () => {
  const clone = structuredClone(valid);
  clone.items[0].verification.evidence = ['NOT RUN: no evidence'];
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('DONE cannot use a NOT RUN reason as verification evidence')));
});

test('sprint milestone limit is enforced', () => {
  const clone = structuredClone(valid);
  clone.planning.maxMilestonesPerSprint = 2;
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('exceeds maxMilestonesPerSprint')));
});

test('milestone ticket limit is enforced', () => {
  const clone = structuredClone(valid);
  clone.planning.maxTicketsPerMilestone = 3;
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('exceeds maxTicketsPerMilestone')));
});

test('planned sprint and milestone may start empty', () => {
  const clone = structuredClone(valid);
  clone.sprints.push({
    id: 'SPRINT-PLAN-TEST',
    title: 'Planned sprint',
    description: 'Test planning shell',
    goal: 'Allow creation before children exist',
    status: 'PLANNED',
    previousStatus: null,
    startDate: '2026-11-27',
    targetEndDate: '2026-12-04',
    milestoneIds: ['MS-PLAN-TEST'],
    exitCriteria: ['The planned sprint can accept a milestone'],
    createdAt: '2026-11-27',
    updatedAt: '2026-11-27',
    completedAt: null
  });
  clone.milestones.push({
    id: 'MS-PLAN-TEST',
    sprintId: 'SPRINT-PLAN-TEST',
    title: 'Planned milestone',
    description: 'Test planning shell',
    goal: 'Allow creation before tickets exist',
    status: 'PLANNED',
    previousStatus: null,
    ticketIds: [],
    exitCriteria: ['The planned milestone can accept a ticket'],
    blockedReason: null,
    createdAt: '2026-11-27',
    updatedAt: '2026-11-27',
    completedAt: null
  });
  assert.deepEqual(validateRegistry(clone), []);
});

test('unknown sprint reference detected', () => {
  const clone = structuredClone(valid);
  clone.items[0].sprintId = 'SPRINT-MISSING';
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('unknown sprint')));
});

test('milestone ticket list must include assigned ticket', () => {
  const clone = structuredClone(valid);
  clone.items[0].milestoneId = 'MS-000-2';
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('does not list this ticket')));
});

test('next work excludes non-workable milestones', () => {
  const clone = structuredClone(valid);
  const next = selectNextWork(clone);
  assert.ok(next.length > 0);
  const milestone = clone.milestones.find((candidate) => candidate.id === next[0].milestoneId);
  milestone.status = 'PLANNED';
  assert.ok(!selectNextWork(clone).some((item) => item.id === next[0].id));
});

test('active ticket requires workable milestone', () => {
  const clone = structuredClone(valid);
  const ticket = clone.items.find((item) => item.id === 'CF-001-001');
  ticket.status = 'IN_PROGRESS';
  ticket.previousStatus = 'READY';
  const milestone = clone.milestones.find((entry) => entry.id === 'MS-001-2');
  milestone.status = 'BLOCKED';
  milestone.previousStatus = 'ACTIVE';
  milestone.blockedReason = 'Test blocker';
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('active ticket requires ACTIVE sprint and workable milestone')));
});

test('complete sprint requires complete milestones', () => {
  const clone = structuredClone(valid);
  const sprint = clone.sprints.find((entry) => entry.id === 'SPRINT-001');
  sprint.status = 'COMPLETE';
  sprint.previousStatus = 'ACTIVE';
  sprint.completedAt = '2026-11-27';
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('COMPLETE while milestones are open')));
});

test('complete milestone requires complete tickets', () => {
  const clone = structuredClone(valid);
  const milestone = clone.milestones.find((entry) => entry.id === 'MS-001-2');
  milestone.status = 'COMPLETE';
  milestone.previousStatus = 'ACTIVE';
  milestone.completedAt = '2026-11-27';
  assert.ok(validateRegistry(clone).some((issue) => issue.includes('COMPLETE while tickets are open')));
});
