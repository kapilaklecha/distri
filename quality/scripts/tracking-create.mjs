import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRegistry } from './lib/registry.mjs';
import {
  TRACKED_FILES,
  acquireTrackingLock,
  assertTrackingSynced,
  commitRegistryChange,
  releaseTrackingLock,
  sha256
} from './lib/tracking-ledger.mjs';

const registryRelativePath = TRACKED_FILES[0];
const templatePaths = {
  sprint: 'project/tracking/templates/sprint.json',
  milestone: 'project/tracking/templates/milestone.json',
  ticket: 'project/tracking/templates/feature.json'
};

function requireFields(input, fields, label) {
  const missing = fields.filter((field) => input[field] === undefined || input[field] === null || input[field] === '');
  if (missing.length > 0) {
    throw new Error(`${label} requires: ${missing.join(', ')}`);
  }
}

function requireNonEmptyArray(value, label) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`${label} must be a non-empty array`);
  }
}

function requireOpenPlanning(entity, label) {
  if (!entity) {
    throw new Error(`${label} does not exist`);
  }
  if (['COMPLETE', 'CANCELLED'].includes(entity.status)) {
    throw new Error(`${label} is ${entity.status} and cannot accept new work`);
  }
}

export function buildSprint(input, template, today) {
  requireFields(input, ['id', 'title', 'description', 'goal', 'startDate', 'targetEndDate', 'exitCriteria'], 'sprint');
  requireNonEmptyArray(input.exitCriteria, 'sprint.exitCriteria');
  if (Array.isArray(input.milestoneIds) && input.milestoneIds.length > 0) {
    throw new Error('create a sprint with no milestoneIds; create milestones next');
  }

  return {
    ...structuredClone(template),
    id: input.id,
    title: input.title,
    description: input.description,
    goal: input.goal,
    status: 'PLANNED',
    previousStatus: null,
    startDate: input.startDate,
    targetEndDate: input.targetEndDate,
    milestoneIds: [],
    exitCriteria: input.exitCriteria,
    createdAt: today,
    updatedAt: today,
    completedAt: null
  };
}

export function buildMilestone(input, registry, template, today) {
  requireFields(input, ['id', 'sprintId', 'title', 'description', 'goal', 'exitCriteria'], 'milestone');
  requireNonEmptyArray(input.exitCriteria, 'milestone.exitCriteria');

  const sprint = registry.sprints.find((candidate) => candidate.id === input.sprintId);
  requireOpenPlanning(sprint, `sprint ${input.sprintId}`);
  if (registry.milestones.some((candidate) => candidate.id === input.id)) {
    throw new Error(`milestone ${input.id} already exists`);
  }
  if (sprint.milestoneIds.length >= registry.planning.maxMilestonesPerSprint) {
    throw new Error(`sprint ${sprint.id} already has the maximum milestones`);
  }
  if (Array.isArray(input.ticketIds) && input.ticketIds.length > 0) {
    throw new Error('create a milestone with no ticketIds; create tickets next');
  }

  return {
    ...structuredClone(template),
    id: input.id,
    sprintId: sprint.id,
    title: input.title,
    description: input.description,
    goal: input.goal,
    status: 'PLANNED',
    previousStatus: null,
    ticketIds: [],
    exitCriteria: input.exitCriteria,
    blockedReason: null,
    createdAt: today,
    updatedAt: today,
    completedAt: null
  };
}

export function buildTicket(input, registry, template, today) {
  requireFields(
    input,
    ['id', 'sprintId', 'milestoneId', 'title', 'type', 'priority', 'risk', 'owner', 'specReference', 'sourceRefs', 'adrRefs', 'dependencies', 'acceptanceCriteria'],
    'ticket'
  );

  for (const field of ['sourceRefs', 'adrRefs', 'dependencies']) {
    if (!Array.isArray(input[field])) {
      throw new Error(`ticket.${field} must be an array`);
    }
  }
  requireNonEmptyArray(input.acceptanceCriteria, 'ticket.acceptanceCriteria');

  const status = input.status ?? 'READY';
  if (!['DRAFT', 'READY'].includes(status)) {
    throw new Error('a new ticket may be DRAFT or READY only');
  }

  const sprint = registry.sprints.find((candidate) => candidate.id === input.sprintId);
  requireOpenPlanning(sprint, `sprint ${input.sprintId}`);
  const milestone = registry.milestones.find((candidate) => candidate.id === input.milestoneId);
  requireOpenPlanning(milestone, `milestone ${input.milestoneId}`);
  if (milestone.sprintId !== sprint.id) {
    throw new Error(`milestone ${milestone.id} belongs to sprint ${milestone.sprintId}`);
  }
  if (registry.items.some((candidate) => candidate.id === input.id)) {
    throw new Error(`ticket ${input.id} already exists`);
  }
  if (milestone.ticketIds.length >= registry.planning.maxTicketsPerMilestone) {
    throw new Error(`milestone ${milestone.id} already has the maximum tickets`);
  }

  return {
    ...structuredClone(template),
    id: input.id,
    title: input.title,
    type: input.type,
    parentId: input.parentId ?? null,
    sprintId: sprint.id,
    milestoneId: milestone.id,
    status,
    previousStatus: null,
    priority: input.priority,
    risk: input.risk,
    owner: input.owner,
    dependencies: input.dependencies,
    specReference: input.specReference,
    sourceRefs: input.sourceRefs,
    adrRefs: input.adrRefs,
    acceptanceCriteria: input.acceptanceCriteria.map((criterion) => ({
      id: criterion.id,
      description: criterion.description,
      status: 'pending',
      evidence: []
    })),
    implementation: structuredClone(template.implementation),
    tests: structuredClone(template.tests),
    review: structuredClone(template.review),
    verification: structuredClone(template.verification),
    blockedReason: null,
    createdAt: today,
    updatedAt: today,
    completedAt: null
  };
}

function fail(message) {
  throw new Error(message);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  let token;
  try {
    const [kind, inputPath] = process.argv.slice(2);
    if (!['sprint', 'milestone', 'ticket'].includes(kind)) {
      fail('usage: tracking:create <sprint|milestone|ticket> <input.json>');
    }
    if (!inputPath) {
      fail('an input JSON file path is required');
    }

    const root = process.cwd();
    token = acquireTrackingLock(root);
    assertTrackingSynced(root);

    const registryPath = path.join(root, registryRelativePath);
    const registryText = fs.readFileSync(registryPath, 'utf8');
    const registry = JSON.parse(registryText);
    const input = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
    const template = JSON.parse(fs.readFileSync(path.join(root, templatePaths[kind]), 'utf8'));
    const today = new Date().toISOString().slice(0, 10);

    let entity;
    if (kind === 'sprint') {
      entity = buildSprint(input, template, today);
      registry.sprints.push(entity);
    } else if (kind === 'milestone') {
      entity = buildMilestone(input, registry, template, today);
      registry.milestones.push(entity);
      registry.sprints.find((sprint) => sprint.id === entity.sprintId).milestoneIds.push(entity.id);
    } else {
      entity = buildTicket(input, registry, template, today);
      registry.items.push(entity);
      registry.milestones.find((milestone) => milestone.id === entity.milestoneId).ticketIds.push(entity.id);
    }

    registry.updatedAt = today;
    const validationIssues = validateRegistry(registry, root);
    if (validationIssues.length > 0) {
      fail(`created ${kind} is invalid: ${validationIssues.join('; ')}`);
    }

    const entry = commitRegistryChange(root, registryText, registry, {
      action: 'CREATE',
      kind,
      entityId: entity.id,
      actor: process.env.TRACKING_ACTOR ?? 'agent',
      details: { inputHash: sha256(input), entity: structuredClone(entity) }
    });

    console.log(`${kind} ${entity.id} created; ledger entry ${entry.seq}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    if (token) {
      releaseTrackingLock(process.cwd(), token);
    }
  }
}
