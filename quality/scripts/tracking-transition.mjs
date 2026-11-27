import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLANNING_TRANSITIONS, TRANSITIONS, validateRegistry } from './lib/registry.mjs';
import {
  TRACKED_FILES,
  acquireTrackingLock,
  assertTrackingSynced,
  commitRegistryChange,
  entityHash,
  releaseTrackingLock
} from './lib/tracking-ledger.mjs';

const registryRelativePath = TRACKED_FILES[0];

export function findEntity(registry, id) {
  const sprint = registry.sprints.find((candidate) => candidate.id === id);
  const milestone = registry.milestones.find((candidate) => candidate.id === id);
  const item = registry.items.find((candidate) => candidate.id === id);
  const matches = [sprint, milestone, item].filter(Boolean);

  if (matches.length !== 1) {
    throw new Error(`tracking id ${id} must match exactly one entity`);
  }

  if (sprint) {
    return { kind: 'sprint', entity: sprint, transitions: PLANNING_TRANSITIONS };
  }
  if (milestone) {
    return { kind: 'milestone', entity: milestone, transitions: PLANNING_TRANSITIONS };
  }
  return { kind: 'ticket', entity: item, transitions: TRANSITIONS };
}

export function transitionEntity(registry, id, newStatus, reason, today) {
  const { kind, entity, transitions } = findEntity(registry, id);
  const oldStatus = entity.status;
  const allowed = transitions[oldStatus] ?? [];

  if (!allowed.includes(newStatus)) {
    throw new Error(`invalid transition ${oldStatus} -> ${newStatus} for ${id}`);
  }
  if (newStatus === 'BLOCKED' && !reason) {
    throw new Error('BLOCKED requires a reason');
  }
  if (kind === 'ticket' && ['DEFERRED', 'CANCELLED'].includes(newStatus) && !reason) {
    throw new Error(`${newStatus} requires a reason`);
  }

  const before = structuredClone(entity);
  const beforeHash = entityHash(before);
  entity.previousStatus = oldStatus;
  entity.status = newStatus;
  entity.updatedAt = today;

  if (newStatus === 'BLOCKED') {
    entity.blockedReason = reason;
  } else if ('blockedReason' in entity) {
    entity.blockedReason = null;
  }
  if (kind === 'ticket' && ['DEFERRED', 'CANCELLED'].includes(newStatus)) {
    entity.reason = reason;
  }
  if (newStatus === 'COMPLETE' || newStatus === 'DONE') {
    entity.completedAt = today;
  }

  return { kind, entity, oldStatus, before, beforeHash, afterHash: entityHash(entity) };
}

function fail(message) {
  throw new Error(message);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  let token;
  try {
    const [id, newStatus, ...reasonParts] = process.argv.slice(2);
    if (!id || !newStatus) {
      fail('usage: tracking:transition <id> <status> [reason]');
    }

    const root = process.cwd();
    token = acquireTrackingLock(root);
    assertTrackingSynced(root);

    const registryPath = path.join(root, registryRelativePath);
    const registryText = fs.readFileSync(registryPath, 'utf8');
    const registry = JSON.parse(registryText);
    const today = new Date().toISOString().slice(0, 10);
    const transition = transitionEntity(registry, id, newStatus, reasonParts.join(' '), today);

    registry.updatedAt = today;
    const validationIssues = validateRegistry(registry, root);
    if (validationIssues.length > 0) {
      fail(`transition is invalid: ${validationIssues.join('; ')}`);
    }

    const entry = commitRegistryChange(root, registryText, registry, {
      action: 'TRANSITION',
      kind: transition.kind,
      entityId: id,
      actor: process.env.TRACKING_ACTOR ?? 'agent',
      details: {
        previousStatus: transition.oldStatus,
        status: newStatus,
        reason: reasonParts.join(' ') || null,
        before: transition.before,
        after: structuredClone(transition.entity),
        beforeHash: transition.beforeHash,
        afterHash: transition.afterHash
      }
    });

    console.log(`${id} transitioned ${transition.oldStatus} -> ${newStatus}; ledger entry ${entry.seq}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    if (token) {
      releaseTrackingLock(process.cwd(), token);
    }
  }
}
