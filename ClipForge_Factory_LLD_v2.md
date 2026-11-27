# ClipForge Factory — Low-Level Design (LLD) v2

**Status:** Proposed implementation baseline  
**Version:** 2.0  
**Date:** 26 November 2026  
**Audience:** Backend, frontend, platform, media, QA, and AI coding agents  
**Normative language:** MUST / MUST NOT are mandatory; SHOULD / SHOULD NOT are strong defaults; MAY is optional.

> This document is an implementation design, not proof that the target workload or provider integrations are achievable. Provider capabilities, account eligibility, quotas, retention terms, and pricing MUST be verified against current official documentation and real accounts before enabling production workflows.

---

# 0. Executive design decisions

1. Build a **modular monolith** for the control plane, with independently runnable worker processes. Do not begin with microservices or Kubernetes.
2. PostgreSQL is the **business source of truth**. Redis/BullMQ is a delivery and execution mechanism, never the only record that work exists.
3. Use **one logical publication per destination channel**. A successful destination is never repeated because another destination failed.
4. Separate **media identity, rendition identity, upload identity, and publication identity**. Sharing a local file does not imply that a provider upload can be shared.
5. Fan-out is a **durable, resumable operation**. Do not create thousands of rows in one unbounded request transaction.
6. A provider timeout after a request may have reached the provider creates an **unknown outcome**, not an ordinary failure. Reconcile before retrying.
7. Workers claim bounded work with leases and monotonically increasing fencing tokens. External calls happen outside database transactions.
8. Resource admission happens before expensive work. Idle channels do not create idle workers, timers, decoders, or FFmpeg processes.
9. User-owned originals are never automatically deleted. Expiry makes an app-owned object eligible for cleanup; it does not prove deletion is safe.
10. Assisted publishing is the default. Autonomous publishing requires an explicit allowlist, rights, policy, quota, budget, and kill-switch checks at execution time.

## 0.1 Product workload interpretation

The target discussed for this product is approximately **10,000 publication jobs/day across approximately 5,000 configured channels**, with uneven demand. This is not a rule that every channel must receive two posts each day.

The system MUST support:
- a channel receiving zero work on a given day;
- one source clip being distributed to many selected channels;
- multiple clips being distributed to the same channel;
- a destination-specific failure without blocking successful destinations;
- a no-processing distribution path when an existing immutable rendition already satisfies destination requirements;
- a low-resource local workstation profile that is not mistaken for the production-scale worker fleet.

10,000/day averages 0.116 jobs/second over 24 hours. That average is not a capacity proof. Peak arrival rate, publication window, upload duration, provider quotas, retry rate, media size, and service-time distribution determine capacity.

## 0.2 Scope

Included:
- workspaces, members, connected accounts, channels and provider capability snapshots;
- source/creator monitoring and trend discovery abstractions;
- direct upload and authorized source ingestion;
- rights/provenance;
- AI-assisted highlight analysis;
- editorial clips, immutable rendered versions, QC and approval;
- multi-destination distribution and scheduling;
- provider upload/publication adapters;
- reward-campaign submission abstractions;
- local render agent;
- cleanup, reconciliation, observability and resource controls.

Not assumed:
- unrestricted scraping, private-content access, DRM/CAPTCHA bypass, identity rotation or quota evasion;
- guaranteed publication or exactly-once side effects from external platforms;
- every provider supports every operation;
- unlimited free storage, compute, transcription, AI, or egress;
- cloud rendering unless a budget and provider are configured.

---

# 1. LLD process and acceptance gates

This LLD follows this sequence. Implementation MUST NOT skip directly to coding all modules.

| Step | Output | Gate |
|---|---|---|
| 1. Requirements and constraints | Functional requirements, NFRs, explicit unknowns | Product owner accepts workload and scope |
| 2. Domain decomposition | Context map, ownership, invariants | No ambiguous write ownership |
| 3. Workflow design | Commands, events, state machines, failure paths | Every external side effect has recovery semantics |
| 4. Data design | ERD, constraints, indexes, transactions | Concurrency invariants enforced by database |
| 5. Component design | Modules, ports/adapters, worker contracts | No cross-context table writes |
| 6. API design | Commands, queries, idempotency, pagination | Async operations return durable operation IDs |
| 7. Capacity/resource design | Admission, quotas, backpressure, scaling | Bounded resource use at each stage |
| 8. Security/compliance design | Tenant authorization, credential and rights handling | Default-deny and execution-time checks |
| 9. Verification design | Unit, integration, contract, failure, load tests | Critical failure scenarios are testable |
| 10. Implementation plan | Vertical slices and ADRs | Each phase produces a working increment |

## 1.1 Non-functional requirements

| ID | Requirement | Initial target / rule | Verification |
|---|---|---|---|
| NFR-01 | Durable workflow | Accepted commands survive API/worker restart | Restart and replay tests |
| NFR-02 | Duplicate safety | Duplicate command/event does not create a second logical publication | Concurrent idempotency tests |
| NFR-03 | Partial fan-out | One destination failure does not change another destination's state | Multi-destination integration test |
| NFR-04 | Bounded fan-out | Bounded batch size and resumable cursor | Large-plan load test |
| NFR-05 | Tenant isolation | Every workspace-owned read/write is tenant-scoped | Cross-tenant security tests |
| NFR-06 | Resource admission | No unbounded local downloads, decoders, renders or uploads | Resource pressure tests |
| NFR-07 | User data safety | Original user-owned assets are protected from automatic deletion | Cleanup race tests |
| NFR-08 | Provider truth | No success shown without provider evidence | Adapter contract tests |
| NFR-09 | Recovery | Unknown provider outcomes are reconciled, not blindly retried | Timeout-after-acceptance test |
| NFR-10 | Observability | Every async operation has correlation and attempt history | Trace/log audit |
| NFR-11 | Scale | 10K/day profile tested at an agreed peak multiplier | Sustained end-to-end benchmark |
| NFR-12 | Local profile | 8 GB workstation remains responsive under configured local work | Representative machine benchmark |

No numerical latency SLO is declared here because no measured baseline, provider quota commitment, or peak distribution has been supplied. Define SLOs after the first representative benchmark.

---

# 2. Domain-driven design

## 2.1 Bounded contexts and ownership

| Context | Owns | Does not own |
|---|---|---|
| Identity & Workspace | Users, workspaces, membership, roles, kill switch | Clip or publication lifecycle |
| Account Connection | OAuth grants, connected accounts, channels, capabilities | User passwords or editorial state |
| Source Monitoring | Creator subscriptions, source observations, polling cursors, live sessions | Provider credentials or publication records |
| Discovery | Trend observations, normalized topics, discovery ranking | Editorial approval |
| Rights & Provenance | Rights assertions, evidence, permitted operations and revocation | Media bytes |
| Analysis | Analysis runs, transcript/visual signals, highlight candidates | Final editorial approval |
| Editorial | Clip identity, time range, review, approval and revisions | Encoded file bytes |
| Media Production | Render requests, immutable renditions, QC, render execution | Destination publication state |
| Asset & Storage | Stored object identity, ownership, references, leases, retention and deletion | Editorial decisions |
| Distribution | Plan revisions, destination snapshots, publication schedule and state | Provider OAuth implementation |
| Provider Integration | Source/publishing/reward provider adapters, rate limits, normalized errors | Cross-context business policy |
| Rewards | Reward campaigns, eligibility snapshots and proof submissions | Publishing execution |
| Operations | Workflow dispatch, reconciliation, cleanup and audit projections | Domain ownership of other contexts |

### Context communication

- Contexts communicate through application commands and versioned domain/integration events.
- A context MUST NOT directly update another context's tables.
- A synchronous query MAY read another context through an explicit query interface.
- A cross-context workflow is orchestrated by an application process manager. It is not one giant database transaction.
- Events are facts that have already happened. Commands request work and may be rejected.

## 2.2 Aggregate roots

| Aggregate | Root | Invariants |
|---|---|---|
| Workspace | Workspace | Active/suspended state, kill switch and workspace policy version |
| Connected Account | ConnectedAccount | Credential reference, provider identity and connection state |
| Channel | Channel | Channel belongs to account; schedule policy and status are valid |
| Source Asset | SourceAsset | Stable source identity and provenance |
| Rights Grant | RightsRecord | Operations/platforms/time scope are explicit; revoked grants cannot authorize new work |
| Analysis Run | AnalysisRun | Immutable input/config identity; result version is explicit |
| Clip | Clip | Valid time range, editorial revision and approval state |
| Clip Version | ClipVersion | Immutable render identity and output asset |
| Distribution Plan | DistributionPlan | Current revision pointer and optimistic version |
| Plan Revision | DistributionPlanRevision | Immutable target manifest and selected clip version |
| Destination Publication | DestinationPublication | One destination per plan revision; legal state transitions |
| Publication Attempt | PublicationAttempt | Append-only record of one external attempt |
| Stored Asset | StoredAsset | Ownership, location, checksum and lifecycle |
| Reward Submission | RewardSubmission | One submission revision and evidence lifecycle |

**Important aggregate rule:** do not put thousands of `DestinationPublication` children inside one in-memory `DistributionPlan` aggregate. `DistributionPlan` owns the revision pointer and manifest metadata. Each destination publication is an independently persisted aggregate. A fan-out process creates these destination aggregates in bounded batches.

## 2.3 Context map

```mermaid
flowchart LR
  Identity[Identity & Workspace]
  Accounts[Account Connection]
  Sources[Source Monitoring]
  Discovery[Discovery]
  Rights[Rights & Provenance]
  Analysis[Analysis]
  Editorial[Editorial]
  Media[Media Production]
  Assets[Asset & Storage]
  Distribution[Distribution]
  Providers[Provider Integration]
  Rewards[Rewards]
  Ops[Operations]

  Identity --> Accounts
  Accounts --> Sources
  Sources --> Discovery
  Sources --> Rights
  Rights --> Analysis
  Analysis --> Editorial
  Editorial --> Media
  Media --> Assets
  Editorial --> Distribution
  Media --> Distribution
  Distribution --> Providers
  Accounts --> Providers
  Distribution --> Rewards
  Ops --> Sources
  Ops --> Media
  Ops --> Distribution
  Ops --> Assets
```

The diagram expresses dependency direction, not permission for direct database writes.

---

# 3. Core domain model

## 3.1 Identifiers and value objects

Use UUIDv7 where supported by the selected PostgreSQL/ORM stack; otherwise use UUIDv4. Store provider identifiers as opaque strings, never as internal primary keys.

| Value object | Fields and validation |
|---|---|
| `WorkspaceId`, `ChannelId`, `AssetId` | Strongly typed UUID wrappers |
| `ProviderIdentity` | provider, providerAccountId, externalResourceId |
| `TimeRange` | `startMs >= 0`, `endMs > startMs` |
| `Checksum` | algorithm + digest; algorithm explicit |
| `AssetLocation` | provider, bucket/container, object key, immutable version/generation |
| `RenderKey` | source checksum + time range + render config hash + renderer version |
| `DestinationKey` | plan revision ID + channel ID |
| `IdempotencyKey` | client-supplied key scoped to workspace and command type |
| `ScheduleSpec` | UTC instant + IANA timezone + user-entered local intent |
| `ResourceRequirements` | CPU class, RAM bytes, scratch bytes, network class, optional accelerator |
| `RightsScope` | operations, destination/platform, territory, expiry, attribution |
| `CapabilitySnapshot` | provider/account/API version, capabilities, constraints, checked/expiry times |
| `ProviderError` | normalized class, stable code, retry-after, request ID, ambiguity flag |

Do not use a floating-point value for media timestamps. Use integer milliseconds or rational time bases where frame accuracy is required.

## 3.2 Main relationships

```mermaid
erDiagram
  WORKSPACE ||--o{ WORKSPACE_MEMBER : has
  WORKSPACE ||--o{ CONNECTED_ACCOUNT : owns
  CONNECTED_ACCOUNT ||--o{ CHANNEL : exposes
  WORKSPACE ||--o{ SOURCE_ASSET : owns
  SOURCE_ASSET ||--o{ RIGHTS_RECORD : governed_by
  SOURCE_ASSET ||--o{ ANALYSIS_RUN : analyzed_by
  ANALYSIS_RUN ||--o{ HIGHLIGHT_CANDIDATE : produces
  SOURCE_ASSET ||--o{ CLIP : source_for
  CLIP ||--o{ CLIP_VERSION : versions
  CLIP_VERSION }o--|| STORED_ASSET : output
  DISTRIBUTION_PLAN ||--o{ PLAN_REVISION : revisions
  PLAN_REVISION ||--o{ DESTINATION_PUBLICATION : fans_out_to
  DESTINATION_PUBLICATION ||--o{ PUBLICATION_ATTEMPT : attempts
  DESTINATION_PUBLICATION ||--o{ PUBLICATION_EVIDENCE : evidenced_by
  STORED_ASSET ||--o{ ASSET_REFERENCE : referenced_by
  STORED_ASSET ||--o{ ASSET_LEASE : leased_by
```

---

# 4. End-to-end workflows

## 4.1 Direct upload → clip → publish

1. API creates an upload intent and a `StoredAsset` in `PENDING_UPLOAD`.
2. Client uploads bytes directly to an authorized storage provider using a short-lived signed request.
3. API verifies object existence, exact object version, size and checksum. It does not trust client completion alone.
4. A `SourceAsset` is created and linked to the stored object.
5. User records the rights basis and permitted operations. Analysis may be blocked until required rights are recorded.
6. Analysis request creates an `AnalysisRun` and durable workflow operation.
7. Analysis workers produce timestamped signals and candidates.
8. User creates or edits a `Clip`, then approves the editorial revision.
9. Media Production checks for a compatible immutable rendition. If one exists, it is reused; otherwise a render is queued.
10. Render worker produces output to a temporary object, validates it, then promotes it to an immutable ready asset.
11. User creates a distribution plan with selected channels and destination-specific metadata/schedules.
12. Fan-out snapshots the destinations and creates one independent publication per destination in batches.
13. Scheduler claims eligible publications, performs execution-time checks, then invokes provider adapters.
14. Provider evidence is recorded. Unknown outcomes are reconciled.
15. Cleanup removes only eligible app-owned temporary objects after references and leases are checked.

## 4.2 Same video to many channels without clipping

This is a first-class workflow.

- User selects an existing immutable media asset or ready clip version.
- User selects multiple channels.
- System validates that the same rendition satisfies each channel's documented media constraints.
- Compatible destinations reference the same immutable rendition. No FFmpeg job is created.
- Each destination gets its own publication record, metadata revision, schedule, provider upload/publication attempt and status.
- A provider upload may be shared across destinations only when that provider explicitly documents that capability and the account/API contract supports it. Default: do not assume provider-side upload reuse.
- One destination failure does not cause successful destinations to be repeated.

## 4.3 One destination fails

- Publication A confirmed: terminal `CONFIRMED`.
- Publication B rate limited: `RETRY_WAIT` at provider-specified eligible time.
- Publication C timeout after request may have been accepted: `UNKNOWN`.
- Publication D invalid metadata: `ACTION_REQUIRED` or `PERMANENT_FAILURE`.
- Retry command targets only B after its delay and after all required checks.
- Reconciliation targets C. It is not blindly retried.
- A and D are not reprocessed because B/C changed.

## 4.4 Live clipping

Live clipping is capability-gated. The system may use a supported native clip API or a permitted authorized rolling buffer. It MUST NOT bypass platform restrictions.

A live session stores:
- provider session identity;
- authorized stream/buffer reference;
- start/end observations;
- reconnect state;
- timestamp alignment metadata;
- retention deadline;
- clip extraction provenance.

A buffer is bounded by duration and bytes. Stop the session when the user disables it, rights expire, the source ends, quotas are reached, or resource admission fails.

---

# 5. State machines

## 5.1 Source asset ingestion

```mermaid
stateDiagram-v2
  [*] --> PENDING_UPLOAD
  PENDING_UPLOAD --> TRANSFERRING
  TRANSFERRING --> VERIFYING
  VERIFYING --> AVAILABLE
  TRANSFERRING --> RETRY_WAIT
  VERIFYING --> FAILED
  RETRY_WAIT --> TRANSFERRING
  PENDING_UPLOAD --> EXPIRED
  AVAILABLE --> QUARANTINED
```

`AVAILABLE` requires verified object identity, size, checksum policy and minimum metadata. A client callback alone cannot mark an asset available.

## 5.2 Analysis run

```mermaid
stateDiagram-v2
  [*] --> REQUESTED
  REQUESTED --> QUEUED
  QUEUED --> RUNNING
  RUNNING --> SUCCEEDED
  RUNNING --> RETRY_WAIT
  RUNNING --> FAILED
  RUNNING --> CANCEL_REQUESTED
  CANCEL_REQUESTED --> CANCELLED
  RETRY_WAIT --> QUEUED
```

Analysis outputs are versioned and immutable after success. A different model, prompt, sampling policy or source checksum creates a new run identity.

## 5.3 Clip editorial lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> IN_REVIEW
  IN_REVIEW --> APPROVED
  IN_REVIEW --> REJECTED
  REJECTED --> DRAFT
  APPROVED --> SUPERSEDED
  DRAFT --> CANCELLED
```

Editing an approved clip creates a new editorial revision. Approval is bound to the exact revision, not merely the logical clip ID.

## 5.4 Render lifecycle

```mermaid
stateDiagram-v2
  [*] --> REQUESTED
  REQUESTED --> QUEUED
  QUEUED --> CLAIMED
  CLAIMED --> RUNNING
  RUNNING --> VALIDATING
  VALIDATING --> READY
  RUNNING --> RETRY_WAIT
  VALIDATING --> REJECTED_QC
  RUNNING --> FAILED
  RETRY_WAIT --> QUEUED
  QUEUED --> CANCELLED
```

A `READY` ClipVersion is immutable. Rerendering creates a new version or render identity. Partial files are never exposed as ready.

## 5.5 Destination publication lifecycle

```mermaid
stateDiagram-v2
  [*] --> PREPARED
  PREPARED --> BLOCKED
  PREPARED --> VALIDATING
  BLOCKED --> PREPARED
  VALIDATING --> READY
  VALIDATING --> ACTION_REQUIRED
  VALIDATING --> PERMANENT_FAILURE
  READY --> SCHEDULED
  READY --> CLAIMED
  SCHEDULED --> CLAIMED
  CLAIMED --> UPLOAD_PENDING
  CLAIMED --> READY: lease expires before side effect
  SCHEDULED --> UPLOAD_PENDING
  UPLOAD_PENDING --> UPLOADING
  UPLOADING --> UPLOAD_COMPLETE
  UPLOADING --> RETRY_WAIT
  UPLOADING --> UNKNOWN
  UPLOAD_COMPLETE --> PUBLISH_PENDING
  PUBLISH_PENDING --> PUBLISHING
  PUBLISHING --> CONFIRMED
  PUBLISHING --> UNKNOWN
  PUBLISHING --> RETRY_WAIT
  PUBLISHING --> ACTION_REQUIRED
  PUBLISHING --> PERMANENT_FAILURE
  UNKNOWN --> RECONCILING
  RECONCILING --> CONFIRMED
  RECONCILING --> RETRY_WAIT
  RECONCILING --> UNKNOWN
  READY --> CANCELLED
  SCHEDULED --> CANCELLED
```

Rules:
- `UNKNOWN` means a side effect may have happened. It is not retryable by default.
- `CONFIRMED` requires provider evidence or an explicitly accepted manual-confirmation policy.
- Cancellation is safe only before an irreversible provider side effect. After that boundary, the system must reconcile and may need to request provider deletion if supported and authorized.
- `BLOCKED` is a nonterminal state with a reason such as quota, rights, account, resource or capability.
- Upload and publication are separate because some providers expose separate phases.

## 5.6 Asset lifecycle

```mermaid
stateDiagram-v2
  [*] --> ACTIVE
  ACTIVE --> RETENTION_PENDING
  RETENTION_PENDING --> ACTIVE: retention extended
  RETENTION_PENDING --> DELETE_PENDING: eligible and unreferenced
  DELETE_PENDING --> DELETING
  DELETING --> DELETED
  DELETING --> DELETE_RETRY
  DELETE_RETRY --> DELETING
```

Expiry is a candidate signal only. A deletion transaction must recheck ownership, references, leases, legal holds, publication state and object version immediately before deleting.

---

# 6. Persistence design

PostgreSQL is authoritative. Use `timestamptz`, explicit enums/check constraints, foreign keys, and unique indexes for concurrency-sensitive invariants. Use Prisma for ordinary access, but use parameterized SQL migrations/queries when row locking or partial indexes require capabilities not expressed cleanly in Prisma.

## 6.1 Tenant integrity

Every workspace-owned table MUST include `workspace_id`. Foreign keys between workspace-owned tables SHOULD be composite `(workspace_id, id)` references. This prevents accidental cross-workspace relationships at the database layer.

Example:

```sql
CREATE TABLE channel (
  id uuid PRIMARY KEY,
  workspace_id uuid NOT NULL REFERENCES workspace(id),
  connected_account_id uuid NOT NULL,
  provider_channel_id text NOT NULL,
  name text NOT NULL,
  status text NOT NULL,
  timezone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, id),
  UNIQUE (workspace_id, connected_account_id, provider_channel_id),
  FOREIGN KEY (workspace_id, connected_account_id)
    REFERENCES connected_account(workspace_id, id)
);
```

## 6.2 Core tables

The following is the logical table contract. Enum values are illustrative but must be implemented consistently in migrations and code.

### Identity and account

**workspace**
- `id`, `name`, `status`, `kill_switch_enabled`
- `policy_version`, `created_at`, `updated_at`, `version`

**workspace_member**
- `id`, `workspace_id`, `user_id`, `role`, `status`, `created_at`
- Unique `(workspace_id, user_id)`

**connected_account**
- `id`, `workspace_id`, `provider`, `provider_account_id`
- `display_name`, `status`, `credential_secret_ref`
- `granted_scopes`, `last_validated_at`, timestamps
- Unique `(workspace_id, provider, provider_account_id)`

**channel**
- `id`, `workspace_id`, `connected_account_id`, `provider_channel_id`
- `name`, `status`, `timezone`, `posting_policy_id`
- `next_eligible_at`, timestamps
- Unique `(workspace_id, connected_account_id, provider_channel_id)`

**provider_capability_snapshot**
- `id`, `workspace_id`, `connected_account_id`, `api_version`
- `capabilities jsonb`, `constraints jsonb`, `state`
- `evidence_uri`, `checked_at`, `expires_at`
- Index `(workspace_id, connected_account_id, expires_at DESC)`

### Sources, rights and analysis

**creator_subscription**
- `id`, `workspace_id`, `provider`, `provider_creator_id`
- `status`, `poll_interval_seconds`, `next_poll_at`, `cursor`
- `last_success_at`, `last_error_code`, timestamps
- Unique `(workspace_id, provider, provider_creator_id)`

**source_observation**
- `id`, `workspace_id`, `provider`, `provider_content_id`
- `creator_subscription_id`, `observed_at`, `published_at`
- `metadata jsonb`, `source_url`, `dedupe_key`
- Unique `(workspace_id, provider, dedupe_key)`

**source_asset**
- `id`, `workspace_id`, `source_type`, `provider`
- `provider_account_id`, `provider_content_id`, `stored_asset_id`
- `duration_ms`, `status`, `created_at`
- Unique provider identity when present; use partial unique indexes for nullable identity columns.

**rights_record**
- `id`, `workspace_id`, `source_asset_id`
- `authorization_basis`, `evidence_asset_id`
- `allowed_operations text[]`, `allowed_platforms text[]`
- `territory`, `expires_at`, `attribution_requirements jsonb`
- `verification_status`, `recorded_by`, `recorded_at`, `revoked_at`
- Append new records for changed rights; do not silently overwrite historical evidence.

**analysis_run**
- `id`, `workspace_id`, `source_asset_id`, `source_checksum`
- `pipeline_version`, `provider`, `model`, `model_version`
- `prompt_version`, `sampling_config jsonb`, `sampling_config_hash`
- `output_schema_version`, `status`, `cost_metadata jsonb`
- `created_at`, `started_at`, `completed_at`
- Unique `(workspace_id, source_asset_id, source_checksum, pipeline_version, model_version, prompt_version, sampling_config_hash)`

**analysis_signal**
- `id`, `workspace_id`, `analysis_run_id`, `signal_type`
- `start_ms`, `end_ms`, `confidence`, `payload jsonb`
- Index `(workspace_id, analysis_run_id, start_ms)`

**highlight_candidate**
- `id`, `workspace_id`, `analysis_run_id`, `source_asset_id`
- `start_ms`, `end_ms`, `score`, `signals jsonb`, `explanation`
- `status`, `created_at`
- Check `start_ms >= 0 AND end_ms > start_ms`

### Editorial and media

**clip**
- `id`, `workspace_id`, `source_asset_id`, `candidate_id`
- `current_revision`, `created_at`, `updated_at`, `version`
- Unique `(workspace_id, id)`

**clip_revision**
- `id`, `workspace_id`, `clip_id`, `revision`
- `start_ms`, `end_ms`, `editorial_status`
- `approval_actor_id`, `approved_at`, `change_reason`, `created_at`
- Unique `(workspace_id, clip_id, revision)`
- Check `start_ms >= 0 AND end_ms > start_ms`

**render_request**
- `id`, `workspace_id`, `clip_revision_id`, `render_key`
- `render_config jsonb`, `renderer_version`, `status`
- `resource_class`, `created_at`, `completed_at`
- Unique `(workspace_id, render_key)`

**clip_version**
- `id`, `workspace_id`, `clip_revision_id`, `render_request_id`
- `stored_asset_id`, `version_number`, `status`
- `duration_ms`, `width`, `height`, `fps_num`, `fps_den`
- `codec`, `container`, `checksum`, `qc_result jsonb`
- `created_at`, `ready_at`
- Unique `(workspace_id, clip_revision_id, version_number)`
- Unique `(workspace_id, render_request_id)`

### Distribution

**distribution_plan**
- `id`, `workspace_id`, `clip_version_id`, `current_revision`
- `status`, `created_by`, `version`, timestamps
- Unique `(workspace_id, id)`

**distribution_plan_revision**
- `id`, `workspace_id`, `distribution_plan_id`, `revision`
- `clip_version_id`, `policy_version`, `target_count`
- `fanout_status`, `fanout_cursor`, `fanout_lease_owner`, `fanout_lease_until`
- `fanout_fencing_token`, `created_by`, `created_at`
- Unique `(workspace_id, distribution_plan_id, revision)`
- No mutable destination list is stored in a single giant JSON document. The target manifest is persisted in rows below.

**distribution_target**
- `id`, `workspace_id`, `plan_revision_id`, `channel_id`
- `scheduled_at`, `timezone`, `render_requirement_id NULL`, `created_at`
- Unique `(workspace_id, plan_revision_id, channel_id)`
- Immutable after fan-out begins. Amendments create a new plan revision.
- Destination metadata revisions reference this target; the target does not point back to a metadata revision.

**destination_publication**
- `id`, `workspace_id`, `plan_revision_id`, `distribution_target_id`
- `channel_id`, `connected_account_id`, `provider`
- `clip_version_id`, `media_asset_id`, `metadata_revision_id`
- `status`, `scheduled_at`, `next_attempt_at`
- `lease_owner`, `lease_expires_at`, `heartbeat_at`, `fencing_token`
- `provider_publication_id`, `provider_publication_url`
- `last_error_code`, `last_error_safe`, `created_at`, `updated_at`, `version`
- Unique `(workspace_id, plan_revision_id, channel_id)`
- Unique `(workspace_id, id)`
- Do not use a second circular FK from metadata back to publication. Metadata is owned by the target/publication through a single FK direction.

**destination_metadata_revision**
- `id`, `workspace_id`, `distribution_target_id`, `revision`
- `title`, `description`, `tags jsonb`, `disclosure jsonb`
- `provider_fields jsonb`, `provenance`, `created_at`
- Unique `(workspace_id, distribution_target_id, revision)`

**publication_attempt**
- `id`, `workspace_id`, `destination_publication_id`, `attempt_number`
- `phase` (`UPLOAD` or `PUBLISH`), `status`
- `provider_request_id`, `provider_upload_session_id`
- `request_fingerprint`, `started_at`, `finished_at`
- `error_code`, `error_safe`, `response_classification`
- Unique `(workspace_id, destination_publication_id, attempt_number, phase)`

**provider_operation**
- `id`, `workspace_id`, `publication_attempt_id`
- `operation_type`, `provider_operation_id`, `provider_session_id`
- `status`, `last_offset`, `expires_at`, `updated_at`
- Unique provider operation identity where supplied.

**publication_evidence**
- `id`, `workspace_id`, `destination_publication_id`, `publication_attempt_id`
- `evidence_type`, `provider_publication_id`, `provider_url`
- `redacted_payload jsonb`, `observed_at`, `created_at`
- Append-only.

### Asset lifecycle

**stored_asset**
- `id`, `workspace_id`, `owner_type` (`USER_ORIGINAL`, `APP_DERIVATIVE`, `PROVIDER_COPY`)
- `storage_provider`, `bucket`, `object_key`, `object_version`
- `checksum_algorithm`, `checksum`, `size_bytes`, `mime_type`, `asset_kind`
- `lifecycle_state`, `retention_policy_id`, `expires_at`
- `created_at`, `last_verified_at`, `deleted_at`
- Unique `(storage_provider, bucket, object_key, object_version)`

**asset_reference**
- `id`, `workspace_id`, `asset_id`, `owner_context`, `owner_entity_type`
- `owner_entity_id`, `reference_type`, `created_at`
- Unique `(workspace_id, asset_id, owner_context, owner_entity_type, owner_entity_id, reference_type)`

**asset_lease**
- `id`, `workspace_id`, `asset_id`, `lease_owner`, `job_id`, `attempt_id`
- `fencing_token`, `expires_at`, `heartbeat_at`, `released_at`
- Index `(workspace_id, asset_id, expires_at)` for active leases.

### Workflow and messaging

**workflow_job**
- `id`, `workspace_id`, `job_type`, `entity_type`, `entity_id`
- `status`, `priority`, `attempt_count`, `max_attempts`
- `next_attempt_at`, `deadline_at`, `lease_owner`, `lease_expires_at`
- `fencing_token`, `progress_stage`, `progress_data jsonb`
- `error_code`, `error_safe`, `trace_id`, timestamps
- Indexes for due claims and stuck leases.

**outbox_event**
- `id`, `workspace_id`, `aggregate_type`, `aggregate_id`, `aggregate_version`
- `event_type`, `schema_version`, `payload jsonb`, `trace_id`
- `occurred_at`, `published_at`, `claim_owner`, `claim_until`
- `publish_attempts`, `last_error_code`
- Partial index on `(occurred_at, id)` WHERE `published_at IS NULL`.

**inbox_message**
- `consumer_name`, `message_id`, `status`, `claimed_at`, `claim_owner`
- `processed_at`, `result_reference`, `last_error`, `created_at`
- Primary/unique key `(consumer_name, message_id)`.
- Insert inbox identity and apply local DB effects in one transaction. If processing requires a long external side effect, create a durable workflow job in that transaction and acknowledge the message after job creation.

**idempotency_record**
- `workspace_id`, `actor_id`, `command_type`, `idempotency_key`
- `request_hash`, `status`, `response_status`, `response_body jsonb`
- `resource_id`, `created_at`, `expires_at`
- Unique `(workspace_id, actor_id, command_type, idempotency_key)`.
- Reusing a key with a different request hash returns conflict.

**audit_log**
- `id`, `workspace_id`, `actor_type`, `actor_id`, `action`
- `resource_type`, `resource_id`, `reason`, `redacted_metadata jsonb`
- `trace_id`, `created_at`.

## 6.3 Critical constraints and indexes

Mandatory uniqueness:
- source provider identity / ingest dedupe key;
- analysis identity including `sampling_config_hash`;
- render identity (`render_key`);
- one destination per `(workspace_id, plan_revision_id, channel_id)`;
- one publication attempt number per publication and phase;
- idempotency key per actor/command/workspace;
- inbox message per consumer/message;
- asset reference identity;
- provider operation ID where provider guarantees stable uniqueness.

Primary access-path indexes:
- due publication: partial index over `(next_attempt_at, scheduled_at, id)` for runnable states;
- channel schedule: `(workspace_id, channel_id, scheduled_at, id)`;
- fan-out targets: `(workspace_id, plan_revision_id, id)`;
- outbox: partial `(occurred_at, id)` where unpublished and lease expired/unclaimed;
- worker jobs: partial `(priority DESC, next_attempt_at, created_at, id)` for runnable states;
- cleanup: `(lifecycle_state, expires_at, id)`;
- leases: `(asset_id, expires_at)` for unreleased leases;
- review queue: `(workspace_id, editorial_status, created_at DESC, id)`.

Use keyset pagination. Verify indexes with representative data and `EXPLAIN (ANALYZE, BUFFERS)`. Do not partition tables until measured table size, retention and query patterns justify it.

## 6.4 Database invariants

Enforce in database wherever possible:
- `end_ms > start_ms`;
- positive sizes and valid dimensions;
- unique logical work identities;
- workspace-consistent foreign keys;
- no duplicate destination publication for one plan revision/channel;
- append-only attempts and evidence;
- immutable ready clip versions;
- no deletion while protected references/leases exist (service transaction plus deletion state machine; a simple FK alone is insufficient).

Use optimistic version columns for mutable aggregates. Use `SELECT ... FOR UPDATE SKIP LOCKED` for bounded worker claims. Never keep a DB transaction open during provider calls, rendering, or object transfer.

---

# 7. Distribution engine — detailed design

This is the primary scale-sensitive context.

## 7.1 Core identities

- `DistributionPlan`: user intent to distribute a selected clip version.
- `DistributionPlanRevision`: immutable revision of that intent.
- `DistributionTarget`: one channel and its schedule/metadata snapshot.
- `DestinationPublication`: executable destination-specific workflow.
- `PublicationAttempt`: one provider upload or publish attempt.
- `ProviderOperation`: provider upload session/operation, if applicable.
- `PublicationEvidence`: durable proof from response, webhook, lookup or accepted manual confirmation.

Never use one `PublishJob` to represent a whole multi-channel plan.

## 7.2 Plan creation

API validates:
1. User is authorized for workspace and clip.
2. Clip version is `READY` and immutable.
3. Rights permit publication to each selected destination.
4. Every selected channel belongs to the workspace and is connected/eligible.
5. Provider capability snapshot is fresh enough for the operation.
6. Destination metadata validates against known provider constraints.
7. Schedule is valid and timezone is an IANA zone.
8. User's idempotency key is new or matches the same request hash.

Plan creation transaction:
- Insert plan and immutable revision.
- Insert fan-out manifest rows (`distribution_target`) in bounded pages if supplied as a large request.
- Persist request hash and idempotency response.
- Insert `DistributionPlanRevisionCreated` outbox event.
- Commit.

For very large target lists, first persist a manifest upload/import and validate it asynchronously. Do not accept an unbounded JSON request body.

## 7.3 Resumable fan-out algorithm

Fan-out is a durable process manager. It is not one transaction over every destination.

Algorithm:
1. Claim a plan revision fan-out lease using `FOR UPDATE SKIP LOCKED`.
2. Read the next `BATCH_SIZE` target rows after the persisted cursor, ordered by stable target ID.
3. For each target, insert a `DestinationPublication` using `INSERT ... ON CONFLICT DO NOTHING`.
4. Create required asset references in the same transaction.
5. Update the cursor to the last processed target ID and increment `created_count`.
6. If no more targets remain, mark fan-out `COMPLETED`; otherwise release/renew lease and continue.
7. If the worker crashes, lease expires and another worker resumes from cursor. Unique constraints make replay safe.

Pseudocode:

```ts
async function fanOut(revisionId: UUID, workerId: string) {
  while (true) {
    const batch = await db.transaction(async tx => {
      const revision = await tx.claimFanoutRevision(revisionId, workerId);
      if (!revision) return null;

      const targets = await tx.listTargetsAfterCursor(
        revisionId,
        revision.fanoutCursor,
        FANOUT_BATCH_SIZE
      );

      if (targets.length === 0) {
        await tx.completeFanout(revisionId, workerId);
        return [];
      }

      for (const target of targets) {
        await tx.insertPublicationIfAbsent({
          workspaceId: target.workspaceId,
          planRevisionId: revisionId,
          targetId: target.id,
          channelId: target.channelId,
          clipVersionId: revision.clipVersionId,
          idempotencyIdentity: `${revisionId}:${target.channelId}`
        });
        await tx.ensurePublicationAssetReference(target);
      }

      await tx.advanceFanoutCursor(revisionId, workerId, targets.at(-1)!.id);
      return targets;
    });

    if (batch === null || batch.length === 0) return;
  }
}
```

Implementation notes:
- `claimFanoutRevision` verifies/renews the fan-out lease.
- Batch size is configuration, initially 100–500; benchmark before raising it.
- Cursor is a stable target ID, not offset pagination.
- Use a lease token/fencing version so a stale fan-out worker cannot advance the cursor.
- `ON CONFLICT DO NOTHING` is safe only because the uniqueness key identifies the same logical target.
- A plan revision is not dispatchable until fan-out is complete, unless product explicitly supports partial dispatch with an explicit state.

## 7.4 Scheduler and publication claiming

Do not create a timer or worker per channel. Use a small number of scheduler loops that query due publications.

Runnable conditions:
- status is `READY`, `SCHEDULED`, or `RETRY_WAIT`;
- `scheduled_at <= now()` and `next_attempt_at <= now()`;
- fan-out revision is complete;
- account/channel is active;
- provider/account rate limiter has capacity;
- no active lease;
- no unresolved unknown outcome;
- required policy checks can be evaluated.

Use two-level admission:
1. **Global query claim:** claim a bounded batch of due publication IDs.
2. **Provider/account limiter:** reserve a token/slot before external provider work.

Example SQL pattern:

```sql
WITH due AS (
  SELECT p.id
  FROM destination_publication p
  JOIN distribution_plan_revision r
    ON r.id = p.plan_revision_id
   AND r.workspace_id = p.workspace_id
  WHERE p.status IN ('READY', 'SCHEDULED', 'RETRY_WAIT')
    AND p.scheduled_at <= now()
    AND COALESCE(p.next_attempt_at, now()) <= now()
    AND r.fanout_status = 'COMPLETED'
  ORDER BY p.scheduled_at, p.id
  FOR UPDATE OF p SKIP LOCKED
  LIMIT $1
)
UPDATE destination_publication p
SET status = 'CLAIMED',
    lease_owner = $2,
    lease_expires_at = now() + $3::interval,
    heartbeat_at = now(),
    fencing_token = p.fencing_token + 1,
    updated_at = now()
FROM due
WHERE p.id = due.id
RETURNING p.*;
```

The `destination_publication` schema above includes `lease_owner`, `lease_expires_at`, `heartbeat_at`, and `fencing_token`. The worker claim also creates a `PublicationAttempt` in the same short transaction. If the lease expires before an external side effect starts, a reaper may return the publication to a runnable state. If a side effect may have started, the reaper moves it to `UNKNOWN` and reconciliation is required. A lease is not proof that an external side effect did not happen.

### Fairness

Implement weighted fair scheduling at claim time:
- partition runnable work by workspace and provider/account;
- enforce per-workspace in-flight cap;
- enforce per-account in-flight cap;
- rotate eligible partitions using persisted `last_served_at` or deficit counters;
- within a partition, select by schedule time and priority;
- age old work to avoid starvation;
- never let one channel bypass account/provider quota.

Start with a simpler persisted round-robin across workspace/provider partitions. Add deficit round-robin only if benchmark and fairness metrics show it is needed. Do not add a complex scheduler without evidence.

### Quota reservation

Provider quota is not just worker concurrency.

A limiter key is at minimum:
`provider + providerAccountId + operationType`.

Limiter state tracks:
- configured/provider-documented quota window;
- remaining tokens or conservative local estimate;
- reset time;
- current in-flight operations;
- `Retry-After` / provider reset headers;
- circuit-breaker state.

Reservation sequence:
1. Claim publication.
2. Acquire account/provider concurrency slot.
3. Reserve quota token if known.
4. If no token, release publication to `BLOCKED_QUOTA` with `next_attempt_at`.
5. Before sending request, revalidate reservation and publication fencing token.
6. Record provider response headers and reconcile local estimate.

Never create extra accounts or rotate identities to evade provider quotas.

## 7.5 Execution-time policy gate

Immediately before every irreversible provider side effect, evaluate:
- workspace active and kill switch off;
- user/automation policy current;
- channel explicitly selected/allowlisted;
- account connected and scopes valid;
- source rights allow exact operation and destination;
- clip revision remains approved;
- clip version remains ready and unchanged;
- provider capability is supported and not stale;
- metadata and media constraints pass;
- schedule/quiet hours permit execution;
- quota and concurrency reservation exists;
- spend/storage budgets permit work;
- no cancellation or superseding plan revision invalidates the publication.

If any check fails, transition to a typed `BLOCKED` or `ACTION_REQUIRED` state with reason and no external call.

## 7.6 Rendition reuse

Rendition compatibility is determined by a deterministic compatibility function:

```ts
type RenditionRequirements = {
  container: string[];
  videoCodecs: string[];
  audioCodecs: string[];
  minWidth?: number;
  maxWidth?: number;
  minHeight?: number;
  maxHeight?: number;
  maxDurationMs?: number;
  maxBytes?: number;
  aspectRatios?: string[];
};

function isCompatible(
  rendition: ImmutableRenditionMetadata,
  requirements: RenditionRequirements
): CompatibilityResult;
```

The function must be based on current provider constraints, not assumptions. A rendition can be reused only if:
- immutable asset is `READY`;
- checksum/object version is verified;
- output meets all destination requirements;
- rights permit use;
- asset retention covers the publication workflow;
- no transformation such as watermark, localization or destination-specific crop is required.

If all destinations accept the same file, one rendition is referenced by all publication records. The upload to each provider/channel is still separate unless documented provider capability says otherwise.

## 7.7 Cancellation and amendments

- Before provider upload begins: publication can be cancelled.
- During upload: attempt cancellation if adapter supports it; otherwise mark cancellation requested and finish/reconcile safely.
- After provider publish request may have been accepted: state becomes `UNKNOWN` or `RECONCILING`; do not promise cancellation.
- Editing destination set creates a new plan revision.
- Existing confirmed publications remain immutable history.
- New revision MUST NOT silently republish already confirmed destinations. Product policy must specify whether the new revision is an edit, a repost, or only adds/removes destinations.
- Default amendment policy: new revision creates work only for newly added/changed targets; existing confirmed targets are carried as historical references and are not automatically re-executed.

---

# 8. Publishing adapter design

## 8.1 Ports

```ts
interface PublishingProvider {
  getCapabilities(ctx: ProviderContext): Promise<CapabilitySnapshot>;

  validatePublication(
    input: ValidatePublicationInput
  ): Promise<ValidationResult>;

  createUpload(
    input: CreateUploadInput
  ): Promise<UploadSession>;

  transferUpload(
    input: TransferUploadInput,
    progress: (p: UploadProgress) => Promise<void>
  ): Promise<UploadTransferResult>;

  finalizeUpload(
    input: FinalizeUploadInput
  ): Promise<UploadFinalizationResult>;

  publish(
    input: PublishInput
  ): Promise<PublishSubmissionResult>;

  getPublicationStatus?(
    input: GetPublicationStatusInput
  ): Promise<ProviderPublicationStatus>;

  getUploadStatus?(
    input: GetUploadStatusInput
  ): Promise<ProviderUploadStatus>;

  cancelUpload?(
    input: CancelUploadInput
  ): Promise<CancelResult>;
}
```

Optional methods are capability-gated. Do not implement a fake method that returns success for unsupported behaviour.

## 8.2 Adapter result types

```ts
type ExternalCallOutcome<T> =
  | { kind: "CONFIRMED"; value: T; evidence: ProviderEvidence }
  | { kind: "REJECTED"; error: NormalizedProviderError }
  | { kind: "RETRYABLE_NOT_ACCEPTED"; error: NormalizedProviderError }
  | { kind: "UNKNOWN"; requestId?: string; reason: string };

type NormalizedProviderError = {
  code: string;
  category:
    | "RATE_LIMIT"
    | "AUTH"
    | "PERMISSION"
    | "VALIDATION"
    | "QUOTA"
    | "TRANSIENT"
    | "PERMANENT"
    | "UNKNOWN";
  retryAfter?: string;
  providerRequestId?: string;
  sideEffectMayHaveOccurred: boolean;
  safeMessage: string;
};
```

## 8.3 Upload phases

1. Validate publication and account capability.
2. Create upload session.
3. Persist session ID/expiry before transferring bytes.
4. Transfer using bounded streaming/chunks as provider supports.
5. Persist resumable offset only when provider provides a reliable offset contract.
6. Finalize upload.
7. Persist upload completion evidence.
8. Submit publication/publish request if separate.
9. Persist publication response/evidence.
10. Reconcile any ambiguous phase independently.

Do not assume every provider has a resumable upload API. The adapter capability snapshot controls which steps exist.

## 8.4 Unknown outcome decision table

| Situation | State | Safe action |
|---|---|---|
| Validation rejected before request | `PERMANENT_FAILURE` or `ACTION_REQUIRED` | Correct input/permissions |
| Provider explicitly says request was not accepted | `RETRY_WAIT` | Retry after backoff |
| 429 with documented retry semantics | `RETRY_WAIT` | Respect `Retry-After` / reset |
| Timeout before request bytes sent, proven by transport | `RETRY_WAIT` | Retry |
| Timeout after request may have reached provider | `UNKNOWN` | Reconcile |
| Provider status lookup confirms publication | `CONFIRMED` | Store evidence |
| Provider lookup conclusively confirms no operation | `RETRY_WAIT` | Retry with new attempt |
| Lookup unsupported or inconclusive | `UNKNOWN` | Retry lookup later or manual review |
| Webhook arrives before API response | Append evidence; dedupe event | Reconcile aggregate state |

A provider's absence of a result is not automatically proof of non-publication. Each adapter must document its consistency delay, lookup key, and evidence semantics.

## 8.5 Provider webhook inbox

- Verify webhook signature and timestamp.
- Enforce replay protection.
- Store raw payload only after redaction/size limits and access controls.
- Deduplicate by provider event ID; if absent, use a deterministic payload identity with documented limitations.
- Insert inbox record and a normalized provider event in one transaction.
- Acknowledge quickly; process domain state asynchronously.
- Webhook events may arrive out of order. Use provider event time/version where reliable and never regress a terminal confirmed state because of an older event.

---

# 9. Media production and low-resource execution

## 9.1 Render identity

`render_key = hash(source_checksum, source_asset_version, start_ms, end_ms, normalized_render_config, renderer_version)`

The render configuration includes:
- output profile and revision;
- crop mode and keyframes;
- subtitle source/version/style;
- audio normalization settings;
- codec/container/bitrate/quality;
- overlays/watermark if permitted;
- renderer and FFmpeg build identity.

Do not reuse a render if any content-affecting input changes.

## 9.2 Render worker contract

```ts
interface MediaWorker {
  capabilities(): Promise<WorkerCapabilities>;
  reserve(requirements: ResourceRequirements): Promise<ResourceReservation>;
  render(input: RenderInput, signal: AbortSignal): Promise<RenderOutput>;
  release(reservation: ResourceReservation): Promise<void>;
}
```

Worker must:
- stream/seek input rather than load whole media into RAM;
- write to a unique temporary path/object;
- periodically report progress and heartbeat;
- checkpoint only at safe boundaries;
- stop on lease loss or cancellation;
- validate output before promotion;
- atomically promote or mark output ready only after validation;
- clean its own scratch artifacts on success/failure/recovery.

## 9.3 Resource admission

Before a render:
- estimate input/output/scratch bytes;
- check available RAM and configured memory ceiling;
- check CPU/thread budget;
- check free scratch disk after reserving safety margin;
- check thermal/power state where available;
- check current render count;
- check agent heartbeat and capability version.

Initial local profile for an 8 GB Windows workstation:
- one render at a time;
- FFmpeg threads initially 1;
- bounded scratch directory and high-water mark;
- low/normal process priority where supported;
- no local LLM or transcription model by default;
- pause new jobs under memory/disk pressure;
- do not download media until a render slot and disk reservation exist.

These are initial safety defaults, not universal optimal values. Benchmark on the target machine. Local rendering stops when the PC is off; cloud tasks continue only when a configured and funded cloud worker exists.

## 9.4 Worker warm-up and scale-down

Signals:
- oldest eligible queue age;
- queue depth and arrival rate;
- measured service time by job class;
- startup/warm-up duration;
- worker RAM/CPU/disk saturation;
- provider quota headroom;
- scheduled work horizon.

Policy:
1. Idle: zero or minimum safe workers.
2. Warm: start a small pool when predicted queue age approaches its SLO.
3. Scale out: bounded increments only when downstream capacity exists.
4. Hold: minimum warm period to avoid flapping.
5. Scale down: low backlog for a cooldown window.
6. Stop: only after no active lease, upload, checkpoint or ambiguous side effect remains.

Do not warm one worker per channel. Worker pools are by workload class and capability.

## 9.5 Backpressure

Every stage has a maximum:
- queued source bytes per workspace;
- concurrent source downloads;
- analysis spend and request rate;
- active render count and scratch bytes;
- active uploads per provider/account;
- live sessions and rolling-buffer bytes;
- cleanup batch size;
- pending fan-out rows per revision;
- total workflow backlog per workspace.

When a limit is reached, defer or reject with a reason. A queue is a buffer, not permission to create unlimited downstream work.

---

# 10. Source monitoring, discovery and analysis

## 10.1 Source adapter

```ts
interface SourceProvider {
  getCreatorProfile(input: CreatorLookup): Promise<CreatorProfile>;
  listRecentContent(input: ContentQuery): Promise<ContentPage>;
  getLiveStatus(input: CreatorLookup): Promise<LiveStatus>;
  getAuthorizedMedia?(input: MediaRequest): Promise<AuthorizedMediaRef>;
  getCapabilities(): SourceCapabilities;
}
```

Cursor, ETag and webhook support are adapter capabilities. Poll only what is required and permitted.

## 10.2 Poll scheduler

- Store one subscription row per workspace/provider/creator.
- Use `next_poll_at`, last successful cursor, provider rate-limit state and freshness policy.
- A shared scheduler claims due subscriptions in bounded batches.
- Do not create a process/timer per creator.
- Use jitter to avoid synchronized polling.
- Back off on rate limits and provider outages.
- Stop polling disabled, expired or unauthorized subscriptions.
- Deduplicate observations with provider identity.

## 10.3 Trend discovery

Pipeline:
1. Fetch from configured permitted sources.
2. Normalize topic, language, region, source and observation time.
3. Deduplicate similar topics.
4. Score relevance against workspace campaign configuration.
5. Store evidence and freshness.
6. Present ranked suggestions.
7. Require user/automation policy before following creators or processing content.

A trend score must be explainable and time-bounded. Do not infer popularity from one weak signal.

## 10.4 Highlight analysis

Staged pipeline:
1. metadata extraction;
2. audio/transcript analysis;
3. sparse visual frame sampling;
4. scene-change and optional face/speaker analysis;
5. permitted live-chat signal analysis;
6. candidate window generation;
7. candidate scoring;
8. boundary refinement;
9. editorial review.

Do not send every frame or entire long-form media to an LLM. Keep timestamps and signal provenance. Model outputs are untrusted suggestions, not rights or approval evidence.

Candidate scoring dimensions may include:
- semantic interest;
- setup/payoff completeness;
- reaction/surprise;
- pacing;
- standalone context;
- audio/visual quality;
- campaign relevance.

Persist score components and model/prompt versions. Avoid an unexplained single score.

---

# 11. API contracts

Base path `/api/v1`. Use JSON, UUID identifiers, RFC 9457-style problem details, cursor pagination and explicit idempotency.

## 11.1 Commands and queries

| Method | Route | Behaviour |
|---|---|---|
| POST | `/workspaces` | Create workspace |
| GET | `/workspaces` | List accessible workspaces |
| POST | `/workspaces/{w}/accounts/{provider}/connect` | Start OAuth |
| GET | `/oauth/{provider}/callback` | OAuth callback |
| GET | `/workspaces/{w}/accounts` | List accounts |
| POST | `/workspaces/{w}/accounts/{a}/refresh-capabilities` | Refresh capability snapshot |
| GET | `/workspaces/{w}/channels` | Cursor-paginated channels |
| POST | `/workspaces/{w}/assets/upload-intents` | Create upload intent |
| POST | `/workspaces/{w}/assets/{a}/complete` | Verify uploaded object |
| POST | `/workspaces/{w}/assets/{a}/analyze` | Start analysis |
| GET | `/workspaces/{w}/analysis-runs/{r}/candidates` | List candidates |
| POST | `/workspaces/{w}/clips` | Create clip/revision |
| POST | `/workspaces/{w}/clips/{c}/revisions/{r}/approve` | Approve exact revision |
| POST | `/workspaces/{w}/clips/{c}/revisions/{r}/render` | Request render |
| GET | `/workspaces/{w}/clips/{c}/versions` | List ready/pending versions |
| POST | `/workspaces/{w}/distribution-plans` | Create plan |
| GET | `/workspaces/{w}/distribution-plans/{p}` | Get plan summary |
| GET | `/workspaces/{w}/distribution-plans/{p}/publications` | Cursor-paginated destination states |
| POST | `/workspaces/{w}/distribution-plans/{p}/revisions` | Amend plan |
| POST | `/workspaces/{w}/publications/{p}/retry` | Request safe retry |
| POST | `/workspaces/{w}/publications/{p}/reconcile` | Request reconciliation |
| POST | `/workspaces/{w}/publications/{p}/cancel` | Request cancellation |
| GET | `/workspaces/{w}/publications/{p}/attempts` | Attempt history |
| GET | `/workspaces/{w}/operations/{id}` | Async operation status |
| GET | `/workspaces/{w}/events` | SSE status events |

## 11.2 Create distribution plan

Request:

```json
{
  "clipVersionId": "uuid",
  "destinations": [
    {
      "channelId": "uuid",
      "scheduledAt": "2026-11-27T10:00:00+05:30",
      "timezone": "Asia/Kolkata",
      "metadata": {
        "title": "Example title",
        "description": "Example description",
        "tags": ["example"]
      }
    }
  ],
  "mode": "ASSISTED",
  "requireApproval": true
}
```

Headers:
- `Idempotency-Key: <opaque-client-key>`
- `If-Match` for amendment commands where optimistic concurrency applies.

Response `202 Accepted`:

```json
{
  "planId": "uuid",
  "planRevisionId": "uuid",
  "operationId": "uuid",
  "status": "FANOUT_PENDING",
  "targetCount": 1
}
```

The API does not return thousands of publication rows in the response. Clients query the paginated publication endpoint or subscribe to operation events.

## 11.3 Idempotency contract

- Scope: workspace + actor + command type + key.
- Persist request hash and operation/resource identity.
- Same key + same hash returns the original logical response.
- Same key + different hash returns `409 IDEMPOTENCY_KEY_REUSED`.
- Key retention must exceed the maximum client retry window and relevant workflow lifetime.
- Idempotency does not magically make provider side effects exactly once. Provider attempts still require evidence and reconciliation.

## 11.4 Async response convention

- `202`: accepted and durably recorded; work may be pending.
- `200`: read or idempotent completed command.
- `409`: version conflict, invalid state or idempotency key reused with different request.
- `422`: semantically invalid input or unsupported capability.
- `429`: application admission/rate limit; include retry guidance.
- `503`: temporarily unable to durably accept work.

Never return `200 PUBLISHED` merely because a queue job was enqueued.

---

# 12. Application and repository structure

Recommended monorepo:

```text
clipforge/
  apps/
    web/
    api/
    worker/
    local-agent/
  packages/
    domain/
      identity/
      accounts/
      sources/
      rights/
      analysis/
      editorial/
      media/
      distribution/
      rewards/
    application/
      commands/
      queries/
      process-managers/
    infrastructure/
      database/
      queue/
      storage/
      providers/
      observability/
      config/
    contracts/
      api/
      events/
      provider/
  migrations/
  infrastructure/
    compose/
    deployment/
  docs/
    lld/
    adr/
    runbooks/
```

This is a logical structure. Keep one deployable API and one or a few worker deployments initially. Do not create a separate service for every folder.

## 12.1 NestJS module layering

Per bounded context:

```text
distribution/
  domain/
    aggregates/
    value-objects/
    events/
    policies/
    errors/
  application/
    commands/
    queries/
    handlers/
    ports/
  infrastructure/
    persistence/
    providers/
    messaging/
  presentation/
    http/
    dto/
```

Rules:
- Controllers validate transport DTOs and call application handlers.
- Domain code does not import NestJS, Prisma, BullMQ or provider SDKs.
- Application handlers coordinate transactions and ports.
- Repositories expose aggregate-oriented methods, not arbitrary cross-context table access.
- Provider SDKs are wrapped by adapters.
- Worker entry points call application handlers; they do not reimplement business rules.

## 12.2 Key ports

```ts
interface UnitOfWork {
  execute<T>(fn: (tx: TransactionContext) => Promise<T>): Promise<T>;
}

interface PublicationRepository {
  claimDueBatch(input: ClaimBatchInput): Promise<ClaimedPublication[]>;
  saveTransition(input: TransitionPublicationInput): Promise<void>;
}

interface OutboxPublisher {
  publish(event: IntegrationEvent): Promise<void>;
}

interface AssetStore {
  createUploadIntent(input: UploadIntent): Promise<UploadIntentResult>;
  headObject(location: AssetLocation): Promise<ObjectMetadata>;
  deleteExactVersion(location: AssetLocation): Promise<void>;
}

interface Clock {
  now(): Date;
}
```

Inject `Clock`, ID generation, retry policy and provider ports to make workflows deterministic in tests.

---

# 13. Durable messaging, leases and concurrency

## 13.1 Transactional outbox

Every state transition that requires downstream work commits:
- aggregate update;
- outbox event;
- workflow job creation when appropriate;

in the same PostgreSQL transaction.

Outbox relay:
1. Claim a bounded batch with `FOR UPDATE SKIP LOCKED`.
2. Set `claim_owner` and `claim_until`.
3. Commit claim.
4. Publish to BullMQ.
5. Mark `published_at` only after queue acceptance.
6. If process crashes after queue acceptance but before marking, event may be sent again. Consumer inbox/idempotency makes replay safe.

Do not claim that the outbox provides exactly-once delivery. It provides durable at-least-once delivery when combined with idempotent consumers.

## 13.2 Inbox

For each consumer:
1. Begin transaction.
2. Insert `(consumer_name, message_id)` with `ON CONFLICT DO NOTHING`.
3. If duplicate and already processed, return.
4. Apply local database effects or create a durable workflow job.
5. Mark inbox processed.
6. Commit.

Do not keep a transaction open for long-running rendering or external HTTP calls. Persist a workflow operation and let a worker execute it.

## 13.3 Lease and fencing

Lease fields:
- `lease_owner`;
- `lease_expires_at`;
- `heartbeat_at`;
- `fencing_token` monotonically incremented on every successful claim.

Every worker write that changes owned work must include the fencing token in its update predicate:

```sql
UPDATE workflow_job
SET status = $new_status, updated_at = now()
WHERE id = $job_id
  AND lease_owner = $worker_id
  AND fencing_token = $fencing_token
  AND lease_expires_at > now();
```

If zero rows update, worker has lost ownership and must stop. A stale worker cannot commit state.

Fencing protects database writes; it cannot undo an external provider call already in flight. Provider-side idempotency/evidence/reconciliation remains necessary.

## 13.4 Retry policy

- Retry only failures classified as safe-to-retry.
- Exponential backoff with full jitter for transient errors.
- Respect provider `Retry-After` and reset headers.
- Apply maximum attempts and a deadline.
- Do not retry validation, revoked permission, rights denial or permanent provider rejection without user action.
- Unknown outcomes go to reconciliation, not ordinary retry.
- Use separate budgets for provider calls, AI calls, rendering and storage operations.

---

# 14. Asset storage and cleanup

## 14.1 Storage strategy

- PostgreSQL stores metadata and references, not video bytes.
- User-selected originals may remain in user-owned Drive or another explicitly connected source.
- Local SSD is scratch only.
- Cloud object storage is optional and must have an explicit cost/retention policy.
- Use immutable object versions/generations where supported.
- Store checksum, size, MIME type and exact object version.
- Signed URLs are short-lived and scoped to one object/action.

## 14.2 Reference and lease rules

References express durable business ownership/use. Leases express temporary worker use.

An asset can be deleted only if:
- owner type is app-owned and policy allows deletion;
- retention deadline passed;
- no legal hold;
- no active business references;
- no active lease;
- no pending publication/render/analysis requiring it;
- no plan revision still depends on it;
- exact storage object version is known.

Do not rely on a generic `reference_count` unless all mutations are transactionally maintained and periodically reconciled. Query reference rows directly for correctness.

## 14.3 Cleanup algorithm

1. Select expired app-owned assets in small batches.
2. Mark `RETENTION_PENDING`.
3. In a short transaction, lock asset row and recheck references, leases, holds and dependent workflow states.
4. If any dependency exists, defer with a reason and next check time.
5. Otherwise mark `DELETE_PENDING` and create cleanup operation/outbox event.
6. Delete the exact object version outside the transaction.
7. Verify absence when provider supports it.
8. Mark `DELETED` and append audit record.
9. If object deletion succeeds but DB update fails, reconciliation verifies exact object absence and repairs state.
10. If object deletion fails, retain `DELETE_RETRY` and bounded backoff.

Never delete a user's original Drive file automatically.

---

# 15. Security, authorization and compliance

## 15.1 Authorization

Use:
- RBAC for workspace roles;
- ABAC for tenant, resource, environment, time, quota and policy attributes;
- relationship checks for membership/ownership/sharing.

Authorization decision:

```ts
type AuthorizationDecision = {
  allowed: boolean;
  reasonCode: string;
  policyVersion: number;
};

authorize(
  principal: Principal,
  action: Action,
  resource: ResourceRef,
  context: AuthorizationContext
): Promise<AuthorizationDecision>;
```

Default deny. Enforce at API and worker execution boundaries. Background jobs must recheck authorization before sensitive side effects because permissions can change after enqueue.

## 15.2 Credentials

- OAuth authorization code flow and PKCE where provider supports it.
- Encrypt secrets with managed key material.
- Store secret references in domain rows, not raw tokens.
- Never put credentials in queue payloads, logs, traces or API responses.
- Support revocation, rotation, disconnect and expiry.
- Request minimum scopes.
- Redact provider request/response payloads.

## 15.3 Rights and provenance

Record:
- source provider/content ID/URL;
- owner/source;
- authorization basis;
- evidence or user attestation;
- allowed operations: analyze, clip, render, publish, monetize, reward-submit;
- allowed destination/platform, territory, expiry and attribution;
- verification status and revocation history.

Permission to analyze does not imply permission to publish or monetize.

## 15.4 Autonomous publishing gate

Autonomous mode is enabled only if all are true at execution time:
- workspace active and kill switch off;
- automation policy current and enabled;
- channel explicitly allowlisted;
- rights allow the operation and destination;
- account scopes and connection valid;
- provider capability is supported and fresh;
- clip revision approved and QC passed;
- metadata passes provider validation;
- schedule/quiet-hours policy passes;
- quota/concurrency reservation exists;
- budget and retention constraints pass.

Assisted mode remains the default until the user explicitly enables autonomy.

---

# 16. Error taxonomy and operational state

Normalized failure classes:
- `RETRYABLE_NOT_ACCEPTED`
- `PERMANENT`
- `ACTION_REQUIRED`
- `UNKNOWN_OUTCOME`
- `RESOURCE_BLOCKED`
- `POLICY_BLOCKED`
- `QUOTA_BLOCKED`

Every failure stores:
- stable internal code;
- safe user-facing message;
- provider request ID if safe;
- retryability and `next_attempt_at`;
- phase (`ANALYSIS`, `RENDER`, `UPLOAD`, `PUBLISH`, `CLEANUP`);
- trace ID;
- user action required;
- redacted diagnostics reference.

Use provider-specific circuit breakers and bulkheads. Reserve reconciliation capacity so normal publishing cannot starve unknown outcomes.

---

# 17. Observability and operations

## 17.1 Logs

Structured fields:
- trace ID, workspace ID, operation ID, job ID;
- aggregate type/ID;
- publication ID, attempt ID;
- provider, operation, account-safe identifier;
- worker ID and fencing token;
- duration, resource usage, error code.

Never log tokens, cookies, private media, full transcripts or raw secret headers.

## 17.2 Metrics

Workflow:
- queue depth and oldest age by stage;
- accepted/completed/failed/retried counts;
- outbox lag and relay failures;
- lease expiry and stale worker writes.

Distribution:
- confirmed publications/day;
- retryable/permanent/unknown/blocked counts;
- upload duration and bytes;
- provider 429/5xx rates;
- reconciliation age;
- per-provider/account concurrency.

Media:
- render duration and output size;
- CPU/RAM/disk peaks;
- render failure/QC failure;
- rendition reuse rate.

Storage:
- bytes by owner/lifecycle;
- cleanup backlog and deletion failures;
- orphan/missing object count.

Cost:
- AI cost per source hour/accepted clip;
- render cost per output;
- storage GB-days;
- egress and provider-operation cost;
- cost per confirmed publication.

Use bounded labels. Do not put raw channel IDs or user-supplied strings in metric dimensions.

## 17.3 Alerts

Alert on:
- oldest due publication exceeds agreed SLO;
- outbox backlog grows continuously;
- unknown publication outcome exceeds age threshold;
- provider 429/5xx rate crosses configured threshold;
- worker lease expiry spikes;
- disk free space below reserve;
- memory pressure or repeated local-agent pause;
- cleanup backlog/retention breach;
- provider capability snapshot expired for scheduled work.

## 17.4 Runbooks

Required runbooks:
- provider OAuth revoked;
- provider quota exhausted;
- unknown publication outcome;
- Redis unavailable;
- PostgreSQL unavailable/failover;
- local agent offline;
- scratch disk full;
- object store outage;
- cleanup stuck;
- queue backlog and worker scale-up;
- workspace kill switch activation.

---

# 18. Testing strategy

## 18.1 Unit tests

- state transition legality;
- rights operation matrix;
- metadata validation;
- rendition compatibility;
- render-key determinism;
- retry classification and jitter bounds;
- reconciliation evidence rules;
- schedule/timezone calculations;
- resource admission;
- cleanup eligibility.

## 18.2 Database integration tests

- duplicate ingest under concurrent requests;
- idempotency key reused with same and different request hashes;
- unique destination per plan revision/channel;
- fan-out crash and resume from cursor;
- two fan-out workers cannot corrupt cursor;
- outbox relay duplicate delivery;
- inbox duplicate event;
- stale fencing token cannot update;
- cross-workspace foreign key rejected;
- concurrent publication claim does not double-claim;
- cleanup blocked by reference or lease;
- stable cursor pagination while new rows are inserted.

## 18.3 Provider contract tests

For each adapter:
- capability snapshot;
- account eligibility/scopes;
- media constraint validation;
- upload session lifecycle;
- resumable upload only if supported;
- 429 and `Retry-After`;
- revoked token/missing scope;
- request timeout before and after possible acceptance;
- status lookup delay/inconclusive result;
- webhook signature and replay;
- provider API version drift;
- unsupported operation fails explicitly.

Use official sandbox/test accounts where available. Sandbox does not prove production quota or account eligibility.

## 18.4 Failure-injection tests

| Failure | Expected behaviour |
|---|---|
| API crashes after DB commit before queue publish | Outbox relay eventually dispatches |
| Queue receives duplicate event | Inbox/idempotency prevents duplicate logical work |
| Fan-out worker crashes mid-batch | Cursor resumes; unique constraint prevents duplicates |
| Two schedulers run concurrently | `SKIP LOCKED`/lease prevents double claim |
| Worker loses lease | Fencing update affects zero rows; worker stops |
| Provider accepts request then connection drops | Publication becomes UNKNOWN and reconciles |
| One of 20 destinations fails | Other 19 retain their own state |
| Plan revision changes while old job waits | Stale revision is blocked before side effect |
| OAuth revoked | ACTION_REQUIRED; no retry storm |
| Provider returns 429 | Respect reset/Retry-After |
| Kill switch enabled while job waits | Execution-time gate blocks call |
| Cleanup races with active render | Lease/reference prevents deletion |
| Object delete succeeds, DB write fails | Cleanup reconciler repairs state |
| Redis restarts | PostgreSQL/outbox recover pending work |
| Local agent disconnects | Lease expires; partial output not READY |
| Disk/RAM threshold exceeded | New work deferred; active job follows safe pause/abort policy |

## 18.5 Load and capacity tests

A test that inserts 10,000 queue messages is not a scale test.

Test:
- 10K publication jobs/day under an agreed workload profile;
- burst multipliers (e.g. 2x, 5x) selected by product;
- skewed distribution across 5K channels;
- many channels with no due work;
- a few high-volume channels;
- provider/account quotas and throttling;
- mixed media sizes and upload times;
- worker cold start/warm-up;
- partial fan-out;
- retries and unknown outcomes;
- cleanup while assets are referenced;
- local 8 GB desktop idle and under one render.

Measure p50/p95/p99 latency, queue age, throughput, RAM/CPU/disk/network peaks, provider quotas, recovery time and cost per confirmed publication.

---

# 19. Deployment topology

## 19.1 Initial development

```text
Windows host
  ├── Next.js web
  ├── NestJS API
  ├── Optional local agent
  ├── FFmpeg host process
  └── Docker Compose
       ├── PostgreSQL
       └── Redis
```

## 19.2 Initial production

```text
                 Web Dashboard
                       |
                  NestJS API
                       |
          +------------+-------------+
          |                          |
      PostgreSQL                  Redis/BullMQ
    business truth               delivery/queue
          |                          |
          +-----------+--------------+
                      |
            Scheduler / Outbox Relay
                      |
       +--------------+-------------------+
       |              |                   |
  Source/Analysis   Media Workers     Publishing Workers
       |              |                   |
       +--------------+-------------------+
                      |
             Reconciliation / Cleanup
                      |
              Object Storage / Drive

Optional Local Agent -- outbound authenticated connection --> Control Plane
```

Start with one API deployment and a small worker deployment with separate concurrency pools. Split deployments when resource isolation or scaling evidence requires it. No Kubernetes requirement for MVP.

---

# 20. Implementation plan

## Phase 0 — Repository assessment

- inspect current repo, schema, migrations, tests, queues, adapters and deployment;
- map existing implementation to bounded contexts;
- identify reusable code and data migration risks;
- create architecture map and gap report;
- do not rewrite the project solely to match this document.

Exit: reviewed current-state map, migration plan, ADRs.

## Phase 1 — Durable foundation

Implement:
- workspace/tenant authorization;
- database constraints and migrations;
- idempotency records;
- workflow jobs;
- outbox/inbox;
- lease/fencing;
- audit and structured errors.

Exit: duplicate delivery, crash recovery and tenant-isolation tests pass.

## Phase 2 — Asset ingest and manual clip

Implement:
- upload intent and object verification;
- source asset and rights/provenance;
- manual clip revision;
- approval;
- render request and immutable clip version;
- QC and asset references.

Exit: source can become a ready clip version after worker restart.

## Phase 3 — Distribution vertical slice

Start with two real supported destinations/accounts:
- create distribution plan;
- fan-out and resume;
- destination-specific metadata;
- compatible rendition reuse;
- provider upload/publish adapter;
- status evidence and reconciliation;
- partial failure recovery.

Exit: one clip publishes to two destinations; failure of one cannot duplicate the other.

## Phase 4 — Scale and resource controls

- bounded scheduler;
- fairness and quota reservation;
- worker pools;
- local agent resource admission;
- warm-up/cooldown;
- asset retention and cleanup;
- load test with representative skew.

Exit: measured performance and cost satisfy agreed workload.

## Phase 5 — Source monitoring and AI analysis

- source adapters;
- polling cursors and webhooks;
- discovery and trends;
- staged analysis;
- candidate scoring and review.

Exit: authorized source creates explainable candidates within spend budgets.

## Phase 6 — Live clipping and rewards

Only after provider capability and rights validation:
- permitted live buffer/native clipping;
- chat/time alignment;
- reward campaign rules;
- proof submission and reconciliation.

## Phase 7 — Autonomous operation

Enable only after:
- failure and load tests pass;
- provider quota and account eligibility are approved;
- rights and authorization gates are verified;
- budget and kill switch are tested;
- runbooks and alerting exist.

---

# 21. ADR register

| ADR | Decision | Status |
|---|---|---|
| ADR-001 | Modular monolith + worker processes | Proposed |
| ADR-002 | PostgreSQL authoritative; Redis is not business truth | Required |
| ADR-003 | Transactional outbox/inbox with at-least-once delivery | Required |
| ADR-004 | One destination publication per plan revision/channel | Required |
| ADR-005 | Unknown provider outcome and reconciliation | Required |
| ADR-006 | Fan-out is bounded, resumable and idempotent | Required |
| ADR-007 | Provider capability snapshots are account/API-version scoped | Required |
| ADR-008 | Rendition reuse rules and compatibility function | Required |
| ADR-009 | Upload lifecycle is separate from publication lifecycle | Required |
| ADR-010 | Asset ownership, references, leases and retention | Required |
| ADR-011 | Local vs cloud media execution and budget | Open |
| ADR-012 | Exact provider/account launch set and quota approval | Open |
| ADR-013 | 10K/day workload profile, peak multiplier and SLO | Open |
| ADR-014 | Plan amendment/repost semantics | Open |
| ADR-015 | Default retention and user-original consent | Open |
| ADR-016 | Authorization policy implementation | Open |
| ADR-017 | Queue technology and Redis durability configuration | Validate |
| ADR-018 | Partitioning/archive thresholds | Defer until measured |

Do not silently decide rights, irreversible deletion, provider quota, external side-effect semantics or cloud spend.

---

# 22. Production readiness checklist

- [ ] Every workspace-owned relation is tenant-safe.
- [ ] Idempotency keys are persisted and request-hash checked.
- [ ] Outbox and inbox are transactional and replay-safe.
- [ ] Fan-out is bounded, resumable and protected by uniqueness.
- [ ] Scheduler uses bounded claims and concurrency controls.
- [ ] Fairness prevents one workspace/channel group from starving others.
- [ ] Provider quotas are separate from internal worker scaling.
- [ ] Upload and publication are separate lifecycle phases.
- [ ] Unknown outcomes are reconciled before retry.
- [ ] Provider capabilities are verified for each account/API version.
- [ ] One destination failure cannot republish another destination.
- [ ] Compatible destinations reuse the same immutable rendition.
- [ ] Original user-owned assets cannot be automatically deleted.
- [ ] Cleanup checks references, leases, holds and exact object versions.
- [ ] Workers use leases and fencing tokens.
- [ ] Kill switch and rights/policy gates run immediately before side effects.
- [ ] Local agent has bounded RAM, CPU, scratch and network use.
- [ ] Queue and DB recovery procedures are tested.
- [ ] Provider contract tests and failure-injection tests pass.
- [ ] Load test measures the full pipeline, not queue insertion.
- [ ] Backup/restore, alerting and operational runbooks exist.
- [ ] Provider quotas, pricing, legal rights and account eligibility are approved.

---

# 23. Explicit open questions

The following require product decisions or provider evidence. The implementation agent MUST NOT invent answers.

1. Which exact publishing providers and account types are in the first release?
2. Is the initial product single-user or multi-tenant? The model supports workspaces either way.
3. Does the user want immediate fan-out or per-channel schedules by default?
4. What is the repost policy when a plan is amended?
5. What are retention defaults for originals, derivatives and provider copies?
6. Is cloud rendering allowed? What is the hard monthly budget?
7. What peak multiplier and publication latency SLO define the 10K/day target?
8. Which source APIs provide authorized media access, native clipping, live status and chat?
9. What evidence is required for user-owned, licensed or platform-permitted content?
10. Which destinations may publish autonomously?

Until decided:
- assisted mode is default;
- originals are never auto-deleted;
- cloud spend is never silently incurred;
- unknown capabilities block the operation;
- unknown provider outcomes are reconciled, not blindly retried;
- no per-channel worker or timer is created.

---

# 24. Coding-agent handoff contract

For every implementation task, the coding agent reports:

1. Requirement and invariant.
2. Bounded context that owns the behaviour.
3. Existing repository code inspected and reused.
4. Tables/constraints/contracts changed.
5. Transaction boundary and outbox behaviour.
6. Idempotency identity and uniqueness constraint.
7. External side effect and unknown-outcome handling.
8. Authorization and rights checks.
9. Resource and cost impact.
10. Migration and rollback plan.
11. Tests added and commands run.
12. Remaining assumptions and risks.

The agent MUST NOT:
- invent provider API behaviour;
- store credentials or media bytes in queue payloads;
- hold database transactions across external calls;
- make cross-context table writes;
- blindly retry ambiguous provider outcomes;
- delete assets based only on expiry;
- add Kafka, Kubernetes, microservices or a policy server without evidence;
- claim 10K/day is proven without representative sustained end-to-end benchmarks.
