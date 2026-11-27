import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRegistry } from './lib/registry.mjs';
import {
  TRACKED_FILES,
  acquireTrackingLock,
  assertTrackingSynced,
  commitRegistryChange,
  entityHash,
  releaseTrackingLock
} from './lib/tracking-ledger.mjs';
import { findEntity } from './tracking-transition.mjs';

const registryRelativePath = TRACKED_FILES[0];
const ALLOWED_FIELDS = {
  sprint: new Set(['title', 'description', 'goal', 'startDate', 'targetEndDate', 'exitCriteria', 'blockedReason']),
  milestone: new Set(['title', 'description', 'goal', 'exitCriteria', 'blockedReason']),
  ticket: new Set(['implementation', 'tests', 'review', 'verification', 'acceptanceCriteria', 'blockedReason', 'reason'])
};
const MERGED_FIELDS = new Set(['implementation', 'tests', 'review', 'verification']);

export function applyRegistryPatch(registry, id, patch, today) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new Error('patch must be a JSON object');
  }

  const { kind, entity } = findEntity(registry, id);
  const allowed = ALLOWED_FIELDS[kind];
  const before = structuredClone(entity);

  for (const [field, value] of Object.entries(patch)) {
    if (!allowed.has(field)) {
      throw new Error(`${kind} patch cannot change ${field}`);
    }

    if (field === 'acceptanceCriteria') {
      if (!Array.isArray(value)) {
        throw new Error('acceptanceCriteria patch must be an array');
      }
      for (const criterionPatch of value) {
        const criterion = entity.acceptanceCriteria.find((candidate) => candidate.id === criterionPatch.id);
        if (!criterion) {
          throw new Error(`unknown acceptance criterion ${criterionPatch.id}`);
        }
        if (criterionPatch.status !== undefined) {
          criterion.status = criterionPatch.status;
        }
        if (criterionPatch.evidence !== undefined) {
          criterion.evidence = criterionPatch.evidence;
        }
      }
      continue;
    }

    if (MERGED_FIELDS.has(field)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error(`${field} patch must be an object`);
      }
      entity[field] = { ...entity[field], ...value };
      continue;
    }

    entity[field] = value;
  }

  entity.updatedAt = today;

  return {
    kind,
    before,
    after: structuredClone(entity),
    beforeHash: entityHash(before),
    afterHash: entityHash(entity)
  };
}

function fail(message) {
  throw new Error(message);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  let token;
  try {
    const [id, patchPath] = process.argv.slice(2);
    if (!id || !patchPath) {
      fail('usage: tracking:update <id> <patch.json>');
    }

    const root = process.cwd();
    token = acquireTrackingLock(root);
    assertTrackingSynced(root);

    const registryPath = path.join(root, registryRelativePath);
    const registryText = fs.readFileSync(registryPath, 'utf8');
    const registry = JSON.parse(registryText);
    const patch = JSON.parse(fs.readFileSync(patchPath, 'utf8'));
    const today = new Date().toISOString().slice(0, 10);
    const update = applyRegistryPatch(registry, id, patch, today);

    registry.updatedAt = today;
    const validationIssues = validateRegistry(registry, root);
    if (validationIssues.length > 0) {
      fail(`updated ${id} is invalid: ${validationIssues.join('; ')}`);
    }

    const entry = commitRegistryChange(root, registryText, registry, {
      action: 'UPDATE',
      kind: update.kind,
      entityId: id,
      actor: process.env.TRACKING_ACTOR ?? 'agent',
      details: {
        patch,
        before: update.before,
        after: update.after,
        beforeHash: update.beforeHash,
        afterHash: update.afterHash
      }
    });

    console.log(`${id} updated; ledger entry ${entry.seq}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    if (token) {
      releaseTrackingLock(process.cwd(), token);
    }
  }
}
