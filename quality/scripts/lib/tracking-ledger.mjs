import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { validateRegistry } from './registry.mjs';

export const GENESIS_HASH = 'GENESIS';
export const LEDGER_PATH = 'project/tracking/ledger.json';
export const LOCK_PATH = 'project/tracking/.write.lock';
const LOCK_OWNER_FILE = 'owner.json';
export const TRACKED_FILES = [
  'project/tracking/feature-registry.json',
  'project/tracking/templates/feature.json',
  'project/tracking/templates/sprint.json',
  'project/tracking/templates/milestone.json'
];

const ALLOWED_ACTIONS = new Set(['BASELINE', 'CREATE', 'UPDATE', 'TRANSITION']);
const ENTRY_FIELDS = ['seq', 'previousHash', 'action', 'kind', 'entityId', 'actor', 'timestamp', 'details', 'files', 'hash'];

export function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }

  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }

  return JSON.stringify(value);
}

export function sha256(value) {
  return crypto.createHash('sha256').update(stableStringify(value)).digest('hex');
}

export function sha256Text(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function entityHash(entity) {
  return sha256(entity);
}

export function writeTextAtomic(filePath, text) {
  const tempPath = `${filePath}.tmp-${process.pid}`;
  fs.writeFileSync(tempPath, text, 'utf8');
  fs.renameSync(tempPath, filePath);
}

export function writeJsonAtomic(filePath, value) {
  writeTextAtomic(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function sleep(milliseconds) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
}

export function acquireTrackingLock(root = process.cwd()) {
  const lockPath = path.join(root, LOCK_PATH);
  const ownerPath = path.join(lockPath, LOCK_OWNER_FILE);
  const timeoutMs = Number(process.env.TRACKING_LOCK_TIMEOUT_MS ?? 5000);
  const deadline = Date.now() + (Number.isFinite(timeoutMs) ? timeoutMs : 5000);

  while (true) {
    const token = `${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

    try {
      fs.mkdirSync(lockPath);
      fs.writeFileSync(ownerPath, `${JSON.stringify({ token, pid: process.pid, timestamp: new Date().toISOString() })}\n`, 'utf8');
      return token;
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }

      let lock = null;
      try {
        lock = JSON.parse(fs.readFileSync(ownerPath, 'utf8'));
      } catch {
        lock = null;
      }

      let createdAt = Date.now();
      try {
        createdAt = fs.statSync(lockPath).birthtimeMs;
      } catch {
        createdAt = Date.now();
      }

      const stale = Date.now() - createdAt > 5 * 60 * 1000
        || (lock && Number.isFinite(Date.parse(lock.timestamp)) && Date.now() - Date.parse(lock.timestamp) > 5 * 60 * 1000);

      if (stale) {
        fs.rmSync(lockPath, { recursive: true, force: true });
        continue;
      }

      if (Date.now() >= deadline) {
        throw new Error('tracking write lock is held by another process');
      }

      sleep(25);
    }
  }
}

export function releaseTrackingLock(root = process.cwd(), token) {
  const lockPath = path.join(root, LOCK_PATH);
  const ownerPath = path.join(lockPath, LOCK_OWNER_FILE);

  try {
    const lock = JSON.parse(fs.readFileSync(ownerPath, 'utf8'));
    if (lock.token === token) {
      fs.rmSync(lockPath, { recursive: true, force: true });
    }
  } catch {
    if (!fs.existsSync(ownerPath)) {
      fs.rmSync(lockPath, { recursive: true, force: true });
    }
  }
}

export function readLedger(root = process.cwd()) {
  return JSON.parse(fs.readFileSync(path.join(root, LEDGER_PATH), 'utf8'));
}

export function readTrackedFiles(root = process.cwd()) {
  return Object.fromEntries(TRACKED_FILES.map((file) => [file, sha256Text(fs.readFileSync(path.join(root, file), 'utf8'))]));
}

export function validateLedgerChain(ledger) {
  const issues = [];

  if (!ledger || typeof ledger !== 'object' || Array.isArray(ledger)) {
    return ['ledger must be an object'];
  }

  if (ledger.schemaVersion !== 1) {
    issues.push('ledger.schemaVersion must be 1');
  }

  if (typeof ledger.createdAt !== 'string' || ledger.createdAt.length === 0) {
    issues.push('ledger.createdAt is required');
  }

  if (!Array.isArray(ledger.entries) || ledger.entries.length === 0) {
    issues.push('ledger.entries must be non-empty');
    return issues;
  }

  ledger.entries.forEach((entry, index) => {
    const at = `ledger.entries[${index}]`;

    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      issues.push(`${at} must be an object`);
      return;
    }

    for (const field of ENTRY_FIELDS) {
      if (!(field in entry)) {
        issues.push(`${at}.${field} is required`);
      }
    }

    if (entry.seq !== index + 1) {
      issues.push(`${at}.seq must be ${index + 1}`);
    }

    const expectedPrevious = index === 0 ? GENESIS_HASH : ledger.entries[index - 1].hash;
    if (entry.previousHash !== expectedPrevious) {
      issues.push(`${at}.previousHash does not match the previous entry`);
    }

    if (!ALLOWED_ACTIONS.has(entry.action)) {
      issues.push(`${at}.action is invalid`);
    }

    if (typeof entry.actor !== 'string' || entry.actor.length === 0) {
      issues.push(`${at}.actor is required`);
    }

    if (typeof entry.timestamp !== 'string' || !Number.isFinite(Date.parse(entry.timestamp))) {
      issues.push(`${at}.timestamp is invalid`);
    }

    if (!entry.details || typeof entry.details !== 'object' || Array.isArray(entry.details)) {
      issues.push(`${at}.details must be an object`);
    }

    for (const file of TRACKED_FILES) {
      if (typeof entry.files?.[file] !== 'string' || entry.files[file].length === 0) {
        issues.push(`${at}.files.${file} is required`);
      }
    }

    const { hash, ...payload } = entry;
    if (hash !== sha256(payload)) {
      issues.push(`${at}.hash does not match entry contents`);
    }
  });

  return issues;
}

export function validateTrackingLedger(root = process.cwd()) {
  let ledger;
  try {
    ledger = readLedger(root);
  } catch (error) {
    return [`ledger cannot be read: ${error.message}`];
  }

  const issues = validateLedgerChain(ledger);
  if (issues.length > 0) {
    return issues;
  }

  let current;
  try {
    current = readTrackedFiles(root);
  } catch (error) {
    issues.push(`tracked files cannot be read: ${error.message}`);
    return issues;
  }

  const latest = ledger.entries[ledger.entries.length - 1];

  for (const file of TRACKED_FILES) {
    if (current[file] !== latest.files[file]) {
      issues.push(`${file} does not match the latest ledger entry`);
    }
  }

  return issues;
}

export function assertTrackingSynced(root = process.cwd()) {
  const issues = validateTrackingLedger(root);
  if (issues.length > 0) {
    throw new Error(`tracking state is not synced with the ledger: ${issues.join('; ')}`);
  }
}

export function recoverTrackingFromLedger(root = process.cwd()) {
  const ledger = readLedger(root);
  const issues = validateLedgerChain(ledger);
  if (issues.length > 0) {
    throw new Error(`ledger is invalid: ${issues.join('; ')}`);
  }

  const latest = ledger.entries[ledger.entries.length - 1];
  const current = readTrackedFiles(root);
  const registryFile = TRACKED_FILES[0];

  for (const file of TRACKED_FILES.slice(1)) {
    if (current[file] !== latest.files[file]) {
      throw new Error(`${file} differs from the latest ledger entry and cannot be recovered automatically`);
    }
  }

  if (current[registryFile] === latest.files[registryFile]) {
    return null;
  }

  const nextRegistryText = latest.details?.registryAfterText;
  if (typeof nextRegistryText !== 'string' || nextRegistryText.length === 0) {
    throw new Error(`ledger entry ${latest.seq} has no full registry snapshot to restore`);
  }

  if (sha256Text(nextRegistryText) !== latest.files[registryFile]) {
    throw new Error(`ledger entry ${latest.seq} registry snapshot does not match its recorded hash`);
  }

  const after = JSON.parse(nextRegistryText);
  const registryIssues = validateRegistry(after, root);
  if (registryIssues.length > 0) {
    throw new Error(`ledger entry ${latest.seq} after snapshot is invalid: ${registryIssues.join('; ')}`);
  }

  writeTextAtomic(path.join(root, registryFile), nextRegistryText);
  return latest.seq;
}

export function makeLedgerEntry(root, metadata, fileHashes = readTrackedFiles(root)) {
  const ledger = readLedger(root);
  const previous = ledger.entries[ledger.entries.length - 1];
  const entry = {
    seq: previous.seq + 1,
    previousHash: previous.hash,
    action: metadata.action,
    kind: metadata.kind,
    entityId: metadata.entityId,
    actor: metadata.actor,
    timestamp: new Date().toISOString(),
    details: metadata.details,
    files: fileHashes
  };

  entry.hash = sha256(entry);
  return entry;
}

export function appendLedgerEntry(root, entry) {
  const ledgerPath = path.join(root, LEDGER_PATH);
  const ledger = readLedger(root);
  const issues = validateLedgerChain(ledger);
  if (issues.length > 0) {
    throw new Error(`ledger is invalid before append: ${issues.join('; ')}`);
  }

  const previous = ledger.entries[ledger.entries.length - 1];
  if (entry.seq !== previous.seq + 1 || entry.previousHash !== previous.hash) {
    throw new Error('ledger entry does not continue the chain');
  }

  ledger.entries.push(entry);
  writeJsonAtomic(ledgerPath, ledger);
}

export function commitRegistryChange(root, originalRegistryText, nextRegistry, metadata) {
  const registryFile = TRACKED_FILES[0];
  const registryPath = path.join(root, registryFile);
  const nextRegistryText = `${JSON.stringify(nextRegistry, null, 2)}\n`;

  if (nextRegistryText === originalRegistryText) {
    throw new Error('tracking change produced no registry update');
  }

  const currentFiles = readTrackedFiles(root);
  const latest = readLedger(root).entries.at(-1);
  for (const file of TRACKED_FILES) {
    if (file !== registryFile && currentFiles[file] !== latest.files[file]) {
      throw new Error(`${file} changed outside a tracking script`);
    }
  }

  const nextFiles = { ...currentFiles, [registryFile]: sha256Text(nextRegistryText) };
  const entry = makeLedgerEntry(root, {
    ...metadata,
    details: {
      ...metadata.details,
      registryBeforeText: originalRegistryText,
      registryAfterText: nextRegistryText
    }
  }, nextFiles);
  appendLedgerEntry(root, entry);

  try {
    writeTextAtomic(registryPath, nextRegistryText);
  } catch (error) {
    throw new Error(`ledger entry ${entry.seq} was appended but the registry update failed; run pnpm run tracking:recover: ${error.message}`);
  }

  const syncIssues = validateTrackingLedger(root);
  if (syncIssues.length > 0) {
    throw new Error(`ledger entry ${entry.seq} did not synchronize the registry: ${syncIssues.join('; ')}`);
  }

  return entry;
}
