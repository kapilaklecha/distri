import fs from 'node:fs';
import path from 'node:path';

export const STATUSES = new Set([
  'DRAFT',
  'READY',
  'IN_PROGRESS',
  'IMPLEMENTED',
  'VERIFYING',
  'REVIEW',
  'DONE',
  'BLOCKED',
  'DEFERRED',
  'CANCELLED'
]);

export const TRANSITIONS = {
  DRAFT: ['READY', 'DEFERRED', 'CANCELLED'],
  READY: ['IN_PROGRESS', 'BLOCKED', 'DEFERRED', 'CANCELLED'],
  IN_PROGRESS: ['IMPLEMENTED', 'BLOCKED', 'DEFERRED', 'CANCELLED'],
  IMPLEMENTED: ['VERIFYING', 'BLOCKED', 'DEFERRED', 'CANCELLED'],
  VERIFYING: ['REVIEW', 'BLOCKED', 'DEFERRED', 'CANCELLED'],
  REVIEW: ['DONE', 'BLOCKED', 'DEFERRED', 'CANCELLED'],
  BLOCKED: ['DRAFT', 'READY', 'IN_PROGRESS', 'IMPLEMENTED', 'VERIFYING', 'REVIEW', 'DEFERRED', 'CANCELLED'],
  DEFERRED: ['DRAFT', 'READY', 'CANCELLED'],
  DONE: [],
  CANCELLED: []
};

const TYPES = new Set(['epic', 'feature', 'task', 'bug', 'spike', 'chore']);
const PRIORITIES = new Set(['P0', 'P1', 'P2', 'P3']);
const RISKS = new Set(['low', 'medium', 'high']);
const AC_STATUSES = new Set(['pending', 'verified', 'not_applicable']);
const IMPLEMENTATION_STATUSES = new Set(['pending', 'in_progress', 'done', 'not_required']);
const TEST_STATUSES = new Set(['pending', 'in_progress', 'passed', 'failed', 'not_required']);
const REVIEW_STATUSES = new Set(['pending', 'in_progress', 'done', 'not_required']);
const VERIFICATION_STATUSES = new Set(['pending', 'in_progress', 'passed', 'failed', 'not_run']);
const TRACEABILITY_STATUSES = new Set(['pending', 'verified']);
const PLANNING_STATUSES = new Set(['PLANNED', 'ACTIVE', 'BLOCKED', 'COMPLETE', 'CANCELLED']);
export const PLANNING_TRANSITIONS = {
  PLANNED: ['ACTIVE', 'CANCELLED'],
  ACTIVE: ['BLOCKED', 'COMPLETE', 'CANCELLED'],
  BLOCKED: ['ACTIVE', 'CANCELLED'],
  COMPLETE: [],
  CANCELLED: []
};
const TERMINAL_PLANNING_STATUSES = new Set(['COMPLETE', 'CANCELLED']);
const TERMINAL_TICKET_STATUSES = new Set(['DONE', 'CANCELLED', 'DEFERRED']);
const ACTIVE_TICKET_STATUSES = new Set(['IN_PROGRESS', 'IMPLEMENTED', 'VERIFYING', 'REVIEW']);

export function selectNextWork(registry) {
  const byId = new Map(registry.items.map((item) => [item.id, item]));
  const sprintById = new Map(registry.sprints.map((sprint) => [sprint.id, sprint]));
  const milestoneById = new Map(registry.milestones.map((milestone) => [milestone.id, milestone]));
  const workable = new Set(
    Array.isArray(registry.planning?.workableMilestoneStatuses)
      ? registry.planning.workableMilestoneStatuses
      : ['ACTIVE']
  );

  return registry.items.filter((item) => {
    const sprint = sprintById.get(item.sprintId);
    const milestone = milestoneById.get(item.milestoneId);
    return item.status === 'READY'
      && item.dependencies.every((dependency) => byId.get(dependency)?.status === 'DONE')
      && sprint?.status === 'ACTIVE'
      && workable.has(milestone?.status);
  });
}

function isString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function requireString(object, key, at, issues) {
  if (!isString(object[key])) {
    issues.push(`${at}.${key} is required`);
  }
}

function checkSection(section, keys, at, issues) {
  if (!section || typeof section !== 'object' || Array.isArray(section)) {
    issues.push(`${at} must be an object`);
    return;
  }

  for (const key of keys) {
    if (!(key in section)) {
      issues.push(`${at}.${key} is required`);
    }
  }
}

function validateRefs(value, key, at, issues, allowed, label) {
  if (!Array.isArray(value)) {
    issues.push(`${at}.${key} must be an array`);
    return;
  }

  value.forEach((reference, index) => {
    if (!isString(reference)) {
      issues.push(`${at}.${key}[${index}] must be a string`);
    } else if (!allowed.has(reference)) {
      issues.push(`${at}.${key}[${index}] is unknown ${label}: ${reference}`);
    }
  });
}

function validatePlanningStatus(entity, at, issues) {
  if (!isString(entity.status) || !PLANNING_STATUSES.has(entity.status)) {
    issues.push(`${at}.status is invalid`);
  }

  if (entity.previousStatus !== null) {
    if (!isString(entity.previousStatus) || !PLANNING_STATUSES.has(entity.previousStatus)) {
      issues.push(`${at}.previousStatus is invalid`);
    } else if (!PLANNING_TRANSITIONS[entity.previousStatus].includes(entity.status)) {
      issues.push(`${at}: invalid status transition ${entity.previousStatus} -> ${entity.status}`);
    }
  }

  if (entity.status === 'BLOCKED' && !isString(entity.blockedReason)) {
    issues.push(`${at}.blockedReason is required for BLOCKED`);
  }

  if (entity.status === 'COMPLETE' && !isString(entity.completedAt)) {
    issues.push(`${at}.completedAt is required for COMPLETE`);
  }
}

export function validateRegistry(data, root = process.cwd()) {
  const issues = [];

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    issues.push('registry must be an object');
    return issues;
  }

  if (data.schemaVersion !== 2) {
    issues.push('schemaVersion must be 2');
  }

  requireString(data, 'updatedAt', 'registry', issues);

  checkSection(data.planning, ['maxMilestonesPerSprint', 'maxTicketsPerMilestone', 'workableMilestoneStatuses'], 'registry.planning', issues);
  const maxMilestonesPerSprint = Number.isInteger(data.planning?.maxMilestonesPerSprint) && data.planning.maxMilestonesPerSprint > 0
    ? data.planning.maxMilestonesPerSprint
    : 3;
  const maxTicketsPerMilestone = Number.isInteger(data.planning?.maxTicketsPerMilestone) && data.planning.maxTicketsPerMilestone > 0
    ? data.planning.maxTicketsPerMilestone
    : 5;
  const workableMilestoneStatuses = new Set(
    Array.isArray(data.planning?.workableMilestoneStatuses)
      ? data.planning.workableMilestoneStatuses.filter((status) => PLANNING_STATUSES.has(status))
      : ['ACTIVE']
  );

  if (!Number.isInteger(data.planning?.maxMilestonesPerSprint) || data.planning.maxMilestonesPerSprint < 1) {
    issues.push('registry.planning.maxMilestonesPerSprint must be a positive integer');
  }
  if (!Number.isInteger(data.planning?.maxTicketsPerMilestone) || data.planning.maxTicketsPerMilestone < 1) {
    issues.push('registry.planning.maxTicketsPerMilestone must be a positive integer');
  }
  if (!Array.isArray(data.planning?.workableMilestoneStatuses) || data.planning.workableMilestoneStatuses.length === 0) {
    issues.push('registry.planning.workableMilestoneStatuses must be a non-empty array');
  }

  if (!data.references || typeof data.references !== 'object' || Array.isArray(data.references)) {
    issues.push('registry.references must be an object');
  }

  const referenceSource = data.references && typeof data.references === 'object' && !Array.isArray(data.references)
    ? data.references
    : {};
  const adrIds = new Set(Array.isArray(referenceSource.adrs) ? referenceSource.adrs.filter(isString) : []);
  const sourceIds = new Set(Array.isArray(referenceSource.sources) ? referenceSource.sources.filter(isString) : []);
  const requiredAdrs = new Set(Array.isArray(referenceSource.requiredAdrs) ? referenceSource.requiredAdrs.filter(isString) : []);

  if (!Array.isArray(referenceSource.adrs)) {
    issues.push('registry.references.adrs must be an array');
  }
  if (!Array.isArray(referenceSource.sources)) {
    issues.push('registry.references.sources must be an array');
  }
  if (!Array.isArray(referenceSource.requiredAdrs)) {
    issues.push('registry.references.requiredAdrs must be an array');
  }
  for (const adr of requiredAdrs) {
    if (!adrIds.has(adr)) {
      issues.push(`registry.references.requiredAdrs contains unknown ADR: ${adr}`);
    }
  }

  const sprintById = new Map();
  const milestoneById = new Map();

  if (!Array.isArray(data.sprints) || data.sprints.length === 0) {
    issues.push('sprints must be a non-empty array');
  } else {
    data.sprints.forEach((sprint, index) => {
      const at = `sprints[${index}]`;
      if (!sprint || typeof sprint !== 'object' || Array.isArray(sprint)) {
        issues.push(`${at} must be an object`);
        return;
      }
      for (const key of ['id', 'title', 'description', 'goal', 'startDate', 'targetEndDate', 'createdAt', 'updatedAt']) {
        requireString(sprint, key, at, issues);
      }
      validatePlanningStatus(sprint, at, issues);
      if (!Array.isArray(sprint.exitCriteria) || sprint.exitCriteria.length === 0) {
        issues.push(`${at}.exitCriteria must be non-empty`);
      }
      if (!Array.isArray(sprint.milestoneIds)) {
        issues.push(`${at}.milestoneIds must be an array`);
      } else if (sprint.status !== 'PLANNED' && sprint.milestoneIds.length === 0) {
        issues.push(`${at}.milestoneIds must be non-empty after planning`);
      } else if (sprint.milestoneIds.length > maxMilestonesPerSprint) {
        issues.push(`${at}.milestoneIds exceeds maxMilestonesPerSprint`);
      }
      if (isString(sprint.id)) {
        if (sprintById.has(sprint.id)) {
          issues.push(`duplicate sprint id ${sprint.id}`);
        } else {
          sprintById.set(sprint.id, sprint);
        }
      }
    });
  }

  if (!Array.isArray(data.milestones) || data.milestones.length === 0) {
    issues.push('milestones must be a non-empty array');
  } else {
    data.milestones.forEach((milestone, index) => {
      const at = `milestones[${index}]`;
      if (!milestone || typeof milestone !== 'object' || Array.isArray(milestone)) {
        issues.push(`${at} must be an object`);
        return;
      }
      for (const key of ['id', 'sprintId', 'title', 'description', 'goal', 'createdAt', 'updatedAt']) {
        requireString(milestone, key, at, issues);
      }
      validatePlanningStatus(milestone, at, issues);
      if (!Array.isArray(milestone.exitCriteria) || milestone.exitCriteria.length === 0) {
        issues.push(`${at}.exitCriteria must be non-empty`);
      }
      if (!Array.isArray(milestone.ticketIds)) {
        issues.push(`${at}.ticketIds must be an array`);
      } else if (milestone.status !== 'PLANNED' && milestone.ticketIds.length === 0) {
        issues.push(`${at}.ticketIds must be non-empty after planning`);
      } else if (milestone.ticketIds.length > maxTicketsPerMilestone) {
        issues.push(`${at}.ticketIds exceeds maxTicketsPerMilestone`);
      }
      if (isString(milestone.id)) {
        if (milestoneById.has(milestone.id)) {
          issues.push(`duplicate milestone id ${milestone.id}`);
        } else {
          milestoneById.set(milestone.id, milestone);
        }
      }
    });
  }

  for (const sprint of sprintById.values()) {
    validateRefs(sprint.milestoneIds, 'milestoneIds', sprint.id, issues, new Set(milestoneById.keys()), 'milestone');
    if (sprint.status === 'COMPLETE') {
      const open = (sprint.milestoneIds ?? []).filter((id) => milestoneById.get(id) && !TERMINAL_PLANNING_STATUSES.has(milestoneById.get(id).status));
      if (open.length > 0) {
        issues.push(`${sprint.id}: COMPLETE while milestones are open: ${open.join(', ')}`);
      }
    }
  }

  for (const milestone of milestoneById.values()) {
    if (!sprintById.has(milestone.sprintId)) {
      issues.push(`${milestone.id}: unknown sprint ${milestone.sprintId}`);
    } else if (!(sprintById.get(milestone.sprintId).milestoneIds ?? []).includes(milestone.id)) {
      issues.push(`${milestone.id}: sprint ${milestone.sprintId} does not list this milestone`);
    }
  }

  if (!Array.isArray(data.items) || data.items.length === 0) {
    issues.push('items must be a non-empty array');
    return issues;
  }

  const ids = new Set();

  data.items.forEach((item, index) => {
    const at = `items[${index}]`;

    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      issues.push(`${at} must be an object`);
      return;
    }

    requireString(item, 'id', at, issues);
    requireString(item, 'title', at, issues);
    requireString(item, 'specReference', at, issues);
    requireString(item, 'owner', at, issues);
    requireString(item, 'sprintId', at, issues);
    requireString(item, 'milestoneId', at, issues);
    requireString(item, 'createdAt', at, issues);
    requireString(item, 'updatedAt', at, issues);
    validateRefs(item.sourceRefs, 'sourceRefs', at, issues, sourceIds, 'source');
    validateRefs(item.adrRefs, 'adrRefs', at, issues, adrIds, 'ADR');

    if (isString(item.id)) {
      if (ids.has(item.id)) {
        issues.push(`duplicate id ${item.id}`);
      } else {
        ids.add(item.id);
      }
    }

    if (!isString(item.type) || !TYPES.has(item.type)) {
      issues.push(`${at}.type is invalid`);
    }

    if (!isString(item.priority) || !PRIORITIES.has(item.priority)) {
      issues.push(`${at}.priority is invalid`);
    }

    if (!isString(item.risk) || !RISKS.has(item.risk)) {
      issues.push(`${at}.risk is invalid`);
    }

    if (!isString(item.status) || !STATUSES.has(item.status)) {
      issues.push(`${at}.status is invalid`);
    }

    if (item.previousStatus !== null) {
      if (!isString(item.previousStatus) || !STATUSES.has(item.previousStatus)) {
        issues.push(`${at}.previousStatus is invalid`);
      } else {
        const allowed = TRANSITIONS[item.previousStatus] ?? [];
        if (!allowed.includes(item.status)) {
          issues.push(`${at}: invalid status transition ${item.previousStatus} -> ${item.status}`);
        }
      }
    }

    if (!Array.isArray(item.dependencies)) {
      issues.push(`${at}.dependencies must be an array`);
    }

    if (!Array.isArray(item.acceptanceCriteria) || item.acceptanceCriteria.length === 0) {
      issues.push(`${at}.acceptanceCriteria must be non-empty`);
    } else {
      const acIds = new Set();
      item.acceptanceCriteria.forEach((criterion, acIndex) => {
        const acAt = `${at}.acceptanceCriteria[${acIndex}]`;
        if (!criterion || typeof criterion !== 'object' || Array.isArray(criterion)) {
          issues.push(`${acAt} must be an object`);
          return;
        }
        requireString(criterion, 'id', acAt, issues);
        requireString(criterion, 'description', acAt, issues);
        if (!Array.isArray(criterion.evidence)) {
          issues.push(`${acAt}.evidence must be an array`);
        }
        if (!isString(criterion.status) || !AC_STATUSES.has(criterion.status)) {
          issues.push(`${acAt}.status is invalid`);
        }
        if (isString(criterion.id)) {
          if (acIds.has(criterion.id)) {
            issues.push(`${at}: duplicate acceptance criterion ${criterion.id}`);
          } else {
            acIds.add(criterion.id);
          }
        }
      });
    }

    checkSection(item.implementation, ['status', 'files', 'reason'], `${at}.implementation`, issues);
    checkSection(item.tests, ['status', 'cases', 'evidence', 'reason'], `${at}.tests`, issues);
    checkSection(item.review, ['status', 'findings', 'evidence', 'reason'], `${at}.review`, issues);
    checkSection(item.verification, ['status', 'commands', 'evidence'], `${at}.verification`, issues);

    if (item.implementation && !IMPLEMENTATION_STATUSES.has(item.implementation.status)) {
      issues.push(`${at}.implementation.status is invalid`);
    }
    if (item.tests && !TEST_STATUSES.has(item.tests.status)) {
      issues.push(`${at}.tests.status is invalid`);
    }
    if (item.review && !REVIEW_STATUSES.has(item.review.status)) {
      issues.push(`${at}.review.status is invalid`);
    }
    if (item.verification && !VERIFICATION_STATUSES.has(item.verification.status)) {
      issues.push(`${at}.verification.status is invalid`);
    }

    if (item.status === 'BLOCKED' && !isString(item.blockedReason)) {
      issues.push(`${at}.blockedReason is required for BLOCKED`);
    }

    if ((item.status === 'DEFERRED' || item.status === 'CANCELLED') && !isString(item.reason)) {
      issues.push(`${at}.reason is required for ${item.status}`);
    }
  });

  const byId = new Map(
    data.items
      .filter((item) => item && isString(item.id))
      .map((item) => [item.id, item])
  );

  for (const item of data.items) {
    if (!item || !isString(item.id)) {
      continue;
    }
    const at = item.id;
    const sprint = sprintById.get(item.sprintId);
    const milestone = milestoneById.get(item.milestoneId);

    if (isString(item.sprintId) && !sprint) {
      issues.push(`${at}: unknown sprint ${item.sprintId}`);
    }
    if (isString(item.milestoneId) && !milestone) {
      issues.push(`${at}: unknown milestone ${item.milestoneId}`);
    }
    if (!sprint || !milestone) {
      continue;
    }
    if (milestone.sprintId !== sprint.id) {
      issues.push(`${at}: milestone ${milestone.id} belongs to sprint ${milestone.sprintId}, not ${sprint.id}`);
    }
    if (!(milestone.ticketIds ?? []).includes(item.id)) {
      issues.push(`${at}: milestone ${milestone.id} does not list this ticket`);
    }
    if (ACTIVE_TICKET_STATUSES.has(item.status) && (sprint.status !== 'ACTIVE' || !workableMilestoneStatuses.has(milestone.status))) {
      issues.push(`${at}: active ticket requires ACTIVE sprint and workable milestone`);
    }
    if (item.status === 'READY' && (TERMINAL_PLANNING_STATUSES.has(sprint.status) || TERMINAL_PLANNING_STATUSES.has(milestone.status))) {
      issues.push(`${at}: READY ticket requires open sprint and milestone`);
    }
  }

  for (const milestone of milestoneById.values()) {
    validateRefs(milestone.ticketIds, 'ticketIds', milestone.id, issues, new Set(byId.keys()), 'ticket');
    if (milestone.status === 'COMPLETE') {
      const open = (milestone.ticketIds ?? []).filter((id) => byId.get(id) && !TERMINAL_TICKET_STATUSES.has(byId.get(id).status));
      if (open.length > 0) {
        issues.push(`${milestone.id}: COMPLETE while tickets are open: ${open.join(', ')}`);
      }
    }
  }

  if (!Array.isArray(data.traceability)) {
    issues.push('registry.traceability must be an array');
  } else {
    const traced = new Set();
    data.traceability.forEach((entry, index) => {
      const at = `traceability[${index}]`;
      checkSection(entry, ['requirementId', 'featureIds', 'status', 'verificationMethod', 'verificationArtifact'], at, issues);

      if (isString(entry?.requirementId)) {
        if (!adrIds.has(entry.requirementId)) {
          issues.push(`${at}.requirementId is unknown ADR: ${entry.requirementId}`);
        } else {
          traced.add(entry.requirementId);
        }
      }

      if (!isString(entry?.status) || !TRACEABILITY_STATUSES.has(entry.status)) {
        issues.push(`${at}.status is invalid`);
      } else if (entry.status === 'verified') {
        if (!isString(entry.verificationArtifact)) {
          issues.push(`${at}.verificationArtifact is required for verified traceability`);
        } else if (!fs.existsSync(path.join(process.cwd(), entry.verificationArtifact))) {
          issues.push(`${at}.verificationArtifact does not exist: ${entry.verificationArtifact}`);
        }
      } else if (entry.verificationArtifact !== null) {
        issues.push(`${at}.verificationArtifact must be null for pending traceability`);
      }

      validateRefs(entry?.featureIds, 'featureIds', at, issues, new Set(byId.keys()), 'feature');
      requireString(entry ?? {}, 'verificationMethod', at, issues);
    });

    for (const adr of requiredAdrs) {
      if (!traced.has(adr)) {
        issues.push(`required ADR has no traceability entry: ${adr}`);
      }
    }
  }

  for (const item of data.items) {
    if (!item || !isString(item.id)) {
      continue;
    }

    const at = item.id;

    if (item.parentId !== null) {
      if (!isString(item.parentId)) {
        issues.push(`${at}.parentId is invalid`);
      } else if (!byId.has(item.parentId)) {
        issues.push(`${at}: unknown parent ${item.parentId}`);
      } else if (item.parentId === item.id) {
        issues.push(`${at}: parent cannot be self`);
      } else if (byId.get(item.parentId).status === 'DONE' && !['DONE', 'CANCELLED', 'DEFERRED'].includes(item.status)) {
        issues.push(`${at}: parent is DONE but child is ${item.status}`);
      }
    }

    const children = data.items.filter((child) => child?.parentId === item.id);
    if (item.status === 'DONE' && children.length > 0) {
      const openChildren = children.filter((child) => !['DONE', 'CANCELLED', 'DEFERRED'].includes(child.status));
      if (openChildren.length > 0) {
        issues.push(`${at}: parent is DONE while children are open: ${openChildren.map((child) => child.id).join(', ')}`);
      }
    }

    for (const dependency of item.dependencies ?? []) {
      if (!isString(dependency)) {
        issues.push(`${at}: dependency must be a string`);
      } else if (!byId.has(dependency)) {
        issues.push(`${at}: unknown dependency ${dependency}`);
      } else if (dependency === item.id) {
        issues.push(`${at}: dependency cannot be self`);
      }
    }

    if (item.status === 'DONE') {
      const criteria = item.acceptanceCriteria ?? [];
      if (!criteria.every((criterion) => criterion.status === 'verified' && Array.isArray(criterion.evidence) && criterion.evidence.length > 0)) {
        issues.push(`${at}: DONE requires verified acceptance criteria with evidence`);
      }
      if (!['done', 'not_required'].includes(item.implementation?.status)) {
        issues.push(`${at}: DONE requires completed implementation`);
      }
      if (item.implementation?.status === 'not_required' && !isString(item.implementation.reason)) {
        issues.push(`${at}: implementation not_required needs a reason`);
      }
      if (!['passed', 'not_required'].includes(item.tests?.status)) {
        issues.push(`${at}: DONE requires passing tests or a reason`);
      }
      if (item.tests?.status === 'not_required' && !isString(item.tests.reason)) {
        issues.push(`${at}: tests not_required needs a reason`);
      }
      if (!['done', 'not_required'].includes(item.review?.status)) {
        issues.push(`${at}: DONE requires completed review or a reason`);
      }
      if (item.review?.status === 'not_required' && !isString(item.review.reason)) {
        issues.push(`${at}: review not_required needs a reason`);
      }
      if (item.verification?.status !== 'passed') {
        issues.push(`${at}: DONE requires passed verification`);
      }
      if (!Array.isArray(item.verification?.commands) || item.verification.commands.length === 0) {
        issues.push(`${at}: DONE requires verification commands`);
      }
      if (!Array.isArray(item.verification?.evidence) || item.verification.evidence.length === 0) {
        issues.push(`${at}: DONE requires verification evidence`);
      }
      if (item.review?.status === 'done' && (
        !Array.isArray(item.review.evidence)
        || item.review.evidence.length === 0
        || item.review.evidence.some((evidence) => typeof evidence === 'string' && evidence.startsWith('NOT RUN:'))
      )) {
        issues.push(`${at}: DONE requires completed review evidence with an artifact`);
      }
      if (item.verification?.evidence.some((evidence) => typeof evidence === 'string' && evidence.startsWith('NOT RUN:'))) {
        issues.push(`${at}: DONE cannot use a NOT RUN reason as verification evidence`);
      }
      if (criteria.some((criterion) => criterion.status === 'verified' && (criterion.evidence ?? []).some((evidence) => typeof evidence === 'string' && evidence.startsWith('NOT RUN:')))) {
        issues.push(`${at}: DONE cannot use a NOT RUN reason as acceptance evidence`);
      }
      if (!isString(item.completedAt)) {
        issues.push(`${at}: DONE requires completedAt`);
      }
      for (const dependency of item.dependencies ?? []) {
        if (byId.get(dependency)?.status !== 'DONE') {
          issues.push(`${at}: DONE while dependency ${dependency} is incomplete`);
        }
      }
    }
  }

  const evidenceRoot = path.resolve(root);
  for (const item of data.items ?? []) {
    const evidenceGroups = [
      ['implementation.files', item.implementation?.files],
      ['review.evidence', item.review?.evidence],
      ['verification.evidence', item.verification?.evidence],
      ...(item.acceptanceCriteria ?? []).map((criterion, index) => [`acceptanceCriteria[${index}].evidence`, criterion.evidence])
    ];

    for (const [field, evidence] of evidenceGroups) {
      if (!Array.isArray(evidence)) {
        continue;
      }

      for (const artifact of evidence) {
        if (typeof artifact !== 'string' || artifact.length === 0) {
          issues.push(`${item.id}: ${field} evidence must be a non-empty path or NOT RUN reason`);
          continue;
        }
        if (artifact.startsWith('NOT RUN:')) {
          continue;
        }

        const artifactPath = path.resolve(evidenceRoot, artifact);
        if (!artifactPath.startsWith(`${evidenceRoot}${path.sep}`) && artifactPath !== evidenceRoot) {
          issues.push(`${item.id}: ${field} evidence must stay inside the repository: ${artifact}`);
          continue;
        }
        if (!fs.existsSync(artifactPath)) {
          issues.push(`${item.id}: ${field} evidence artifact does not exist: ${artifact}`);
        }
      }
    }

  }

  const state = new Map();

  function visit(id, stack) {
    const current = state.get(id);
    if (current === 2) {
      return;
    }
    if (current === 1) {
      issues.push(`dependency cycle: ${[...stack, id].join(' -> ')}`);
      return;
    }

    state.set(id, 1);
    const item = byId.get(id);
    for (const dependency of item?.dependencies ?? []) {
      if (byId.has(dependency)) {
        visit(dependency, [...stack, id]);
      }
    }
    state.set(id, 2);
  }

  for (const id of byId.keys()) {
    visit(id, []);
  }

  return issues;
}
