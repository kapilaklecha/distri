# ClipForge Factory
# AI-Agent Implementation Backlog

**Source documents**

- ClipForge Factory — Implementation Specification and Architecture Review
- ClipForge Factory — Low-Level Design (LLD) v2

**Purpose**

This backlog converts the architecture into small, independently testable implementation features.

The coding agent MUST implement one feature at a time. It MUST NOT implement an entire phase in one task.

---

# 1. Implementation Rules

## 1.1 Feature Size

A feature MUST:

- Have one primary responsibility.
- Have a clear input and output.
- Have explicit dependencies.
- Have a small and understandable change surface.
- Be independently testable.
- Avoid implementing unrelated future functionality.
- Preserve existing behavior unless the feature explicitly changes it.

A feature SHOULD be small enough to implement, review, and test in one focused coding session.

If a feature requires several unrelated database entities, multiple external integrations, and many unrelated UI screens, split it further.

## 1.2 Implementation Order

The agent MUST follow the dependency order in this backlog.

It MUST NOT:

- Skip foundational features because they appear simple.
- Implement several unrelated features in one task.
- Build real provider integrations before the provider contract is tested.
- Implement autonomous publishing before policy and safety controls exist.
- Introduce microservices, Kubernetes, Kafka, or Temporal without a demonstrated requirement.
- Replace existing code without inspecting it first.

## 1.3 Feature Completion Contract

A feature is complete only when:

1. Its invariant is documented.
2. Its contract is defined.
3. Its implementation is complete.
4. Unit tests pass.
5. Integration tests pass when applicable.
6. Failure behavior is tested.
7. Authorization is tested where applicable.
8. Database constraints are added where required.
9. Logs do not expose secrets.
10. Existing tests still pass.
11. Documentation is updated where behavior or contracts changed.
12. The agent reports the exact files changed and tests executed.

Compilation alone is not proof of completion.

## 1.4 Feature Status

Use these statuses:

- `NOT_STARTED`
- `IN_PROGRESS`
- `BLOCKED`
- `IMPLEMENTED`
- `VERIFIED`

A feature MUST NOT be marked `VERIFIED` until its acceptance criteria pass.

---

# 2. Feature Card Template

Every implementation task MUST use this template.

## Feature ID: CF-XXX

### Name

Short, specific feature name.

### Objective

Explain exactly what this feature adds.

### Invariant

The business rule that must always remain true.

### Scope

What this feature implements.

### Out of Scope

What this feature MUST NOT implement.

### Dependencies

Previously completed feature IDs.

### Contract

Define the API, domain operation, event, or interface.

### Acceptance Criteria

Observable conditions that prove the feature works.

### Tests

- Unit tests
- Integration tests
- Failure tests
- Security tests, if applicable

### Completion Report

The coding agent must report:

- Files changed
- Tests executed
- Test results
- Assumptions
- Known limitations
- Next dependency

---

# 3. Phase 0 — Repository Assessment

Do not begin implementation before completing this phase.

## CF-001 — Repository Inventory

### Objective

Understand the existing repository before changing it.

### Scope

- Inspect the repository structure.
- Identify existing applications and packages.
- Identify existing database and ORM.
- Identify existing authentication.
- Identify existing queue infrastructure.
- Identify existing storage integrations.
- Identify existing media-processing code.
- Identify existing tests and scripts.

### Acceptance Criteria

- A repository inventory is documented.
- Existing code is identified.
- Missing components are identified.
- Existing working implementations are not unnecessarily replaced.

---

## CF-002 — Architecture Gap Report

### Objective

Compare the existing repository with the ClipForge architecture.

### Scope

Create a gap report covering:

- Missing bounded contexts
- Missing entities
- Missing contracts
- Missing state machines
- Missing infrastructure
- Missing tests
- Existing architectural conflicts

### Acceptance Criteria

- Every major gap has a priority.
- Every gap has a proposed implementation feature.
- No implementation is started from an unverified assumption.

---

## CF-003 — Dependency and Runtime Baseline

### Objective

Establish a reproducible development environment.

### Scope

- Verify Node.js and package manager versions.
- Verify TypeScript configuration.
- Verify linting and formatting.
- Verify test commands.
- Verify database configuration.
- Verify Docker Compose configuration where applicable.

### Acceptance Criteria

- A new developer can run the project using documented commands.
- The project builds successfully.
- Existing tests can be executed.
- Environment variables are documented without exposing secrets.

---

# 4. Phase 1 — Application Foundation

## CF-004 — Monorepo Workspace Setup

### Objective

Create or validate the monorepo structure.

### Scope

- Web application
- API application
- Worker applications
- Shared packages
- Infrastructure
- Documentation

### Out of Scope

Do not create every future worker implementation.

### Acceptance Criteria

- Workspace packages resolve correctly.
- Build commands work.
- Shared packages can be imported.
- No duplicated domain logic is introduced.

---

## CF-005 — Shared TypeScript Contracts

### Objective

Create the initial shared contract package.

### Scope

- Common identifiers
- Error contracts
- Pagination contracts
- Job status contracts
- Provider capability contracts

### Acceptance Criteria

- Contracts compile.
- API and worker applications can import them.
- Contracts do not contain application-specific business logic.

---

## CF-006 — Environment Configuration

### Objective

Centralize configuration validation.

### Scope

- Database configuration
- Redis configuration
- Storage configuration
- Worker concurrency
- Resource limits
- Logging configuration

### Acceptance Criteria

- Invalid configuration causes a clear startup error.
- Secrets are not committed.
- No production configuration is silently replaced by development defaults.

---

## CF-007 — Structured Logging

### Objective

Create consistent application logging.

### Scope

- Log levels
- Correlation IDs
- Workspace context
- Job context
- Error classification

### Acceptance Criteria

- Logs are structured.
- Secrets are redacted.
- Logs do not unnecessarily contain personal media data.
- A job can be traced across API and worker boundaries.

---

## CF-008 — Health Checks

### Objective

Expose application health information.

### Scope

- API liveness
- Database readiness
- Redis readiness
- Worker readiness

### Acceptance Criteria

- Liveness does not depend on every external provider being available.
- Readiness reports unavailable critical dependencies.
- Health checks do not expose credentials or internal secrets.

---

# 5. Phase 2 — Identity and Workspace

## CF-009 — User Persistence

### Objective

Persist application users.

### Scope

- User entity
- Unique identity constraints
- Created and updated timestamps

### Acceptance Criteria

- Duplicate user identity is rejected.
- User records can be retrieved.
- Database constraints enforce uniqueness.

---

## CF-010 — Authentication

### Objective

Implement the selected authentication mechanism.

### Scope

- Login
- Session or token validation
- Logout
- Authentication middleware

### Out of Scope

Workspace authorization is implemented separately.

### Acceptance Criteria

- Unauthenticated requests are rejected.
- Invalid or expired credentials are rejected.
- Authentication errors do not expose sensitive details.

---

## CF-011 — Workspace Creation

### Objective

Allow an authenticated user to create a workspace.

### Scope

- Workspace entity
- Workspace creation command
- Creator membership

### Acceptance Criteria

- A workspace has an owner.
- The owner receives the correct role.
- Workspace creation is atomic.

---

## CF-012 — Workspace Membership

### Objective

Manage workspace members.

### Scope

- Member invitation or addition
- Member removal
- Membership persistence

### Acceptance Criteria

- Membership is workspace-scoped.
- Duplicate membership is prevented.
- Removed members cannot access the workspace.

---

## CF-013 — Workspace Role Authorization

### Objective

Enforce workspace roles.

### Scope

- Role definitions
- Authorization policies
- Protected API operations

### Acceptance Criteria

- Cross-workspace access is rejected.
- Unauthorized roles cannot perform protected actions.
- Authorization is checked on the server.

---

## CF-014 — Workspace Kill Switch

### Objective

Create a workspace-level control that blocks autonomous actions.

### Scope

- Kill-switch state
- State-changing command
- Execution-time policy contract

### Acceptance Criteria

- The switch can be enabled and disabled by authorized users.
- Autonomous actions are blocked when enabled.
- The switch is checked at execution time, not only when a job is created.

---

## CF-015 — Audit Log

### Objective

Record important user and system actions.

### Scope

- Actor
- Action
- Resource
- Reason
- Timestamp
- Correlation ID

### Acceptance Criteria

- Important state changes produce audit records.
- Audit records are append-only.
- Secrets are not stored in audit metadata.

---

# 6. Phase 3 — Durable Workflow Infrastructure

This phase is a foundation for every asynchronous feature.

## CF-016 — Workflow Job Entity

### Objective

Persist asynchronous workflow state.

### Scope

- Job type
- Entity reference
- Status
- Attempt count
- Progress
- Error information
- Timestamps

### Acceptance Criteria

- Job state survives API restart.
- Job state survives worker restart.
- Invalid status transitions are rejected.

---

## CF-017 — Job State Machine

### Objective

Define valid job transitions.

### Scope

- Pending
- Running
- Retry waiting
- Completed
- Failed
- Cancelled
- Unknown outcome where required

### Acceptance Criteria

- Every transition is explicit.
- Illegal transitions are rejected.
- State changes are testable without running a worker.

---

## CF-018 — Job Idempotency

### Objective

Prevent duplicate logical operations.

### Scope

- Idempotency key
- Request hash
- Stored response or resource reference

### Acceptance Criteria

- Repeated identical requests return the same logical result.
- Reusing a key with a different request returns a conflict.
- Concurrent requests cannot create duplicate logical resources.

---

## CF-019 — Transactional Outbox

### Objective

Prevent database-to-queue message loss.

### Scope

- Outbox entity
- Event persistence
- Outbox creation in the business transaction

### Acceptance Criteria

- Business state and outbox event commit together.
- A failed queue enqueue does not lose the event.
- Duplicate outbox delivery is safe.

---

## CF-020 — Outbox Relay

### Objective

Deliver persisted outbox events to the queue.

### Scope

- Outbox polling
- Claiming
- Queue delivery
- Published timestamp
- Retry behavior

### Acceptance Criteria

- Unpublished events are eventually retried.
- Multiple relay workers do not corrupt event state.
- Duplicate delivery does not create duplicate business operations.

---

## CF-021 — Inbox Deduplication

### Objective

Prevent duplicate message processing.

### Scope

- Consumer identity
- Message identity
- Processing status

### Acceptance Criteria

- Duplicate messages are detected.
- Local database effects are atomic with inbox registration.
- Long external operations create durable workflow jobs before acknowledgement.

---

## CF-022 — Worker Lease

### Objective

Allow workers to claim work safely.

### Scope

- Lease owner
- Lease expiry
- Heartbeat
- Fencing token

### Acceptance Criteria

- Expired work can be reclaimed.
- A stale worker cannot overwrite newer state.
- Lease ownership is verified before protected state updates.

---

## CF-023 — Retry Classification

### Objective

Classify failures consistently.

### Scope

- Retryable errors
- Permanent errors
- Action-required errors
- Unknown external outcomes

### Acceptance Criteria

- Permanent failures are not retried indefinitely.
- Rate limits respect provider retry instructions.
- Retry delays use bounded backoff and jitter.

---

## CF-024 — Job Progress API

### Objective

Expose asynchronous job progress.

### Scope

- Job status endpoint
- Progress stage
- Attempt information
- Safe error details

### Acceptance Criteria

- Users can inspect a job.
- Progress is persisted.
- Internal stack traces and secrets are not exposed.

---

## CF-025 — Server-Sent Events Progress

### Objective

Stream job progress to the frontend.

### Scope

- SSE endpoint
- Job event stream
- Reconnection support

### Acceptance Criteria

- The client can reconnect.
- Events include a stable job identifier.
- SSE does not become the source of truth for job state.

---

# 7. Phase 4 — Storage and Asset Identity

## CF-026 — Storage Provider Contract

### Objective

Define a provider-independent storage interface.

### Scope

- Upload
- Download
- Head/stat
- Delete
- Checksum
- Object version

### Acceptance Criteria

- Business logic does not depend on a specific storage SDK.
- Provider errors are normalized.
- Unsupported capabilities are explicit.

---

## CF-027 — Stored Asset Entity

### Objective

Persist asset metadata.

### Scope

- Ownership
- Provider
- Object key
- Checksum
- Size
- MIME type
- Lifecycle state

### Acceptance Criteria

- Video bytes are not stored in PostgreSQL.
- Asset identity is separate from storage location.
- Duplicate storage identity is prevented.

---

## CF-028 — Asset Reference

### Objective

Track which business entities use an asset.

### Scope

- Asset ID
- Owner context
- Owner entity
- Reference type

### Acceptance Criteria

- References are unique.
- References can be created and removed safely.
- Cleanup can determine whether an asset is still in use.

---

## CF-029 — Asset Lease

### Objective

Protect assets while workers use them.

### Scope

- Lease owner
- Job
- Attempt
- Expiry
- Heartbeat

### Acceptance Criteria

- Active leases block cleanup.
- Expired leases can be reconciled.
- A stale worker cannot release a newer lease.

---

## CF-030 — Local Storage Adapter

### Objective

Implement temporary local SSD storage.

### Scope

- Temporary directories
- File operations
- Checksum calculation
- Safe path handling

### Acceptance Criteria

- Paths cannot escape the configured workspace.
- Temporary files are isolated.
- File operations return explicit errors.

---

## CF-031 — Google Drive Adapter

### Objective

Access user-selected Drive assets through authorized integration.

### Scope

- Authorized file reference
- Metadata lookup
- Download or export where permitted
- User-owned file protection

### Acceptance Criteria

- Original Drive files are never automatically deleted.
- Revoked access produces an actionable error.
- Only authorized files are accessed.

---

## CF-032 — Object Storage Adapter

### Objective

Implement optional cloud object storage.

### Scope

- Configured provider
- Upload/download
- Object verification
- Temporary asset lifecycle

### Acceptance Criteria

- Storage is enabled only when configured.
- Pricing and quotas are not assumed to be unlimited.
- Provider credentials remain outside job payloads.

---

## CF-033 — Upload Intent

### Objective

Create a durable upload request before receiving media.

### Scope

- Upload intent
- Expected metadata
- Workspace ownership
- Expiry

### Acceptance Criteria

- Upload requests are authorized.
- Expired intents cannot be used.
- Upload intent creation is idempotent.

---

## CF-034 — Upload Verification

### Objective

Verify uploaded media before marking it available.

### Scope

- File existence
- Size
- Checksum
- MIME type
- Ownership

### Acceptance Criteria

- Incomplete uploads are not marked READY.
- Invalid media is rejected.
- Verified assets have durable metadata.

---

## CF-035 — Asset Provenance

### Objective

Record where media came from.

### Scope

- Source provider
- Source identifier
- Ingestion method
- Authorization evidence
- Import timestamp

### Acceptance Criteria

- Every ingested source has provenance.
- Provenance is retained through derived assets.
- Missing authorization evidence blocks protected workflows.

---

## CF-036 — Rights Record

### Objective

Persist media usage rights.

### Scope

- Rights owner
- Permission source
- Allowed operations
- Allowed destinations
- Expiry or restrictions

### Acceptance Criteria

- Rights are checked before clipping and publishing.
- Unknown rights do not silently become permission.
- Rights changes can block queued work.

---

# 8. Phase 5 — Manual Editorial Workflow

Build manual workflows before AI automation.

## CF-037 — Source Asset Listing

### Objective

Show ingested assets to the user.

### Scope

- Workspace-scoped list
- Pagination
- Basic metadata

### Acceptance Criteria

- Cross-workspace assets are not visible.
- Pagination is bounded.
- Asset state is displayed accurately.

---

## CF-038 — Manual Clip Creation

### Objective

Create a clip from a source asset using timestamps.

### Scope

- Source asset
- Start time
- End time
- Clip identity

### Acceptance Criteria

- Start time is non-negative.
- End time is greater than start time.
- Clip duration respects configured limits.
- Rights are validated.

---

## CF-039 — Clip Revision

### Objective

Version editorial changes.

### Scope

- Clip revision
- Timestamp changes
- Change reason
- Revision number

### Acceptance Criteria

- Revisions are immutable.
- Editing creates a new revision.
- Existing render outputs are not silently modified.

---

## CF-040 — Clip Approval

### Objective

Allow a user to approve or reject a clip revision.

### Scope

- Approval status
- Actor
- Timestamp
- Rejection reason

### Acceptance Criteria

- Approval is tied to a specific revision.
- Editing after approval invalidates approval.
- Autonomous publishing cannot bypass approval policy.

---

# 9. Phase 6 — Media Rendering

## CF-041 — Render Configuration

### Objective

Define a versioned render configuration.

### Scope

- Resolution
- Aspect ratio
- Codec
- Container
- Crop mode
- Subtitle settings
- Audio settings

### Acceptance Criteria

- Configuration is validated.
- Configuration is serializable.
- Renderer version is recorded.

---

## CF-042 — Render Identity

### Objective

Calculate deterministic render identity.

### Scope

- Clip revision
- Render configuration
- Renderer version
- Relevant input checksum

### Acceptance Criteria

- Equivalent render requests produce the same identity.
- Changed configuration produces a different identity.
- Duplicate requests reuse the same logical render.

---

## CF-043 — Render Request

### Objective

Persist a render request.

### Scope

- Render identity
- Resource class
- Status
- Job reference

### Acceptance Criteria

- Render requests are durable.
- Duplicate render identities are prevented.
- Render requests can be retried safely.

---

## CF-044 — FFmpeg Capability Check

### Objective

Verify the media engine environment.

### Scope

- FFmpeg availability
- Version
- Required codecs
- Required filters

### Acceptance Criteria

- Missing capabilities produce a clear error.
- Unsupported configurations are rejected before rendering.
- API handlers do not perform heavy rendering.

---

## CF-045 — Segment Extraction

### Objective

Extract a media segment.

### Scope

- Input asset
- Start/end timestamps
- FFmpeg execution
- Temporary output

### Acceptance Criteria

- Output duration is validated.
- Failed extraction does not produce READY output.
- Resource limits are enforced.

---

## CF-046 — Fixed Crop

### Objective

Render a clip using a fixed crop strategy.

### Scope

- 9:16
- 16:9
- 1:1
- Configured crop position

### Acceptance Criteria

- Output dimensions are correct.
- Crop configuration is reproducible.
- Gameplay/screen content is not forced into face tracking.

---

## CF-047 — Subtitle Source

### Objective

Persist subtitle text and timing.

### Scope

- Subtitle segments
- Timing
- Text
- Speaker metadata where available

### Acceptance Criteria

- Subtitle data is editable.
- Subtitle data is versioned.
- Subtitle timing is validated.

---

## CF-048 — Subtitle Rendering

### Objective

Burn subtitles into a rendered clip.

### Scope

- Subtitle style
- Position
- Font
- Color
- Background or outline

### Acceptance Criteria

- Output subtitle style matches configuration.
- Subtitle configuration is reproducible.
- Unsupported fonts or styles fail clearly.

---

## CF-049 — Audio Normalization

### Objective

Apply configured audio processing.

### Scope

- Audio stream validation
- Normalization
- Optional processing

### Acceptance Criteria

- Audio remains present when expected.
- Invalid audio output is rejected.
- Processing does not exceed configured resource limits.

---

## CF-050 — Render Quality Control

### Objective

Validate rendered media.

### Scope

- File existence
- Duration
- Codec
- Resolution
- Aspect ratio
- Audio/video streams
- Checksum

### Acceptance Criteria

- Invalid output is never marked READY.
- Partial output is removed or quarantined.
- QC result is persisted.

---

## CF-051 — Immutable Clip Version

### Objective

Persist a verified rendered output.

### Scope

- Render request
- Stored asset
- Version number
- QC result

### Acceptance Criteria

- READY clip versions are immutable.
- A new render creates a new version.
- Publication references a specific clip version.

---

## CF-052 — Thumbnail Generation

### Objective

Generate a thumbnail from a clip version.

### Scope

- Configured timestamp
- Image extraction
- Thumbnail asset

### Acceptance Criteria

- Thumbnail is linked to the clip version.
- Failed thumbnail generation does not corrupt the video version.
- Output dimensions are validated.

---

# 10. Phase 7 — Channels and Distribution

## CF-053 — Connected Account Entity

### Objective

Persist connected provider accounts.

### Scope

- Provider
- Account identity
- Connection state
- Credential reference

### Acceptance Criteria

- Tokens are encrypted at rest.
- Tokens are not stored in queue messages.
- Revoked accounts are marked appropriately.

---

## CF-054 — Channel Entity

### Objective

Persist destination channels.

### Scope

- Workspace
- Connected account
- Provider channel ID
- Channel status

### Acceptance Criteria

- Channel belongs to a workspace.
- Provider identity is unique where applicable.
- Channel status is independently managed.

---

## CF-055 — Provider Capability Snapshot

### Objective

Persist provider capabilities.

### Scope

- Supported operations
- Media constraints
- Account eligibility
- Checked timestamp

### Acceptance Criteria

- Unsupported operations are rejected.
- Stale capabilities trigger refresh or preflight failure.
- Capabilities are not assumed from provider name alone.

---

## CF-056 — Distribution Plan

### Objective

Create a plan to distribute one clip version.

### Scope

- Clip version
- Workspace
- Creator
- Plan status

### Acceptance Criteria

- Only READY clip versions can be selected.
- Rights are checked.
- Plan creation is idempotent.

---

## CF-057 — Distribution Plan Revision

### Objective

Version distribution intent.

### Scope

- Revision number
- Policy version
- Clip version
- Target count

### Acceptance Criteria

- Revisions are immutable.
- Changes create a new revision.
- Existing confirmed publications remain history.

---

## CF-058 — Distribution Target

### Objective

Persist one destination in a plan revision.

### Scope

- Channel
- Schedule
- Timezone
- Destination metadata reference

### Acceptance Criteria

- Duplicate targets are prevented.
- Targets become immutable after fan-out begins.
- Large target lists are not stored as one giant JSON document.

---

## CF-059 — Destination Metadata Revision

### Objective

Persist destination-specific metadata.

### Scope

- Title
- Description
- Tags
- Disclosure
- Provider-specific fields

### Acceptance Criteria

- Metadata is validated for the destination.
- Metadata changes are versioned.
- Metadata is not mutated after an attempt begins.

---

## CF-060 — Resumable Fan-Out

### Objective

Create independent publication records from a plan.

### Scope

- Stable cursor
- Bounded batch
- Lease
- Fencing token
- Idempotent inserts

### Acceptance Criteria

- Fan-out resumes after worker crash.
- Duplicate execution does not create duplicate publications.
- Batch size is configurable and bounded.
- Plan becomes dispatchable only after fan-out completion.

---

## CF-061 — Destination Publication State Machine

### Objective

Define one publication lifecycle per destination.

### Scope

- READY
- SCHEDULED
- CLAIMED
- UPLOADING
- PUBLISHING
- PUBLISHED
- RETRYABLE_FAILURE
- PERMANENT_FAILURE
- AUTH_REQUIRED
- QUOTA_EXCEEDED
- POLICY_REJECTED
- UNKNOWN_PROVIDER_STATE

### Acceptance Criteria

- Invalid transitions are rejected.
- One destination failure does not change another destination.
- PUBLISHED requires provider evidence or reconciliation.

---

## CF-062 — Publication Attempt

### Objective

Record each provider attempt.

### Scope

- Attempt number
- Upload/publish phase
- Request fingerprint
- Provider request/session IDs
- Result classification

### Acceptance Criteria

- Attempts are append-only.
- Attempt numbers are unique per publication and phase.
- Uncertain attempts are not silently treated as failures.

---

## CF-063 — Publication Evidence

### Objective

Persist evidence of provider publication.

### Scope

- Provider publication ID
- URL
- Response or lookup evidence
- Observation timestamp

### Acceptance Criteria

- Evidence is append-only.
- Secrets are redacted.
- A publication is not marked confirmed without evidence.

---

## CF-064 — Fake Publishing Adapter

### Objective

Implement a deterministic fake provider.

### Scope

- Validation
- Upload simulation
- Publish simulation
- Status lookup
- Configurable failures

### Acceptance Criteria

The fake adapter can simulate:

- Successful publication
- Permanent failure
- Retryable failure
- Rate limit
- Timeout before acceptance
- Timeout after acceptance
- Worker crash after provider acceptance

No real provider is required for these tests.

---

## CF-065 — Publication Reconciliation

### Objective

Resolve uncertain provider outcomes.

### Scope

- UNKNOWN state
- Provider status lookup
- Evidence persistence
- Safe retry decision

### Acceptance Criteria

- Timeout-after-acceptance does not cause blind duplicate publication.
- Unknown outcomes remain visible.
- Reconciliation can confirm success or safely permit retry.

---

## CF-066 — Independent Destination Retry

### Objective

Retry only failed destinations.

### Scope

- Retryable state
- Backoff
- Provider Retry-After
- Destination-specific attempt history

### Acceptance Criteria

- Successful destinations are not republished.
- Permanent failures are not retried automatically.
- Retry limits are enforced.

---

## CF-067 — Publication Scheduler

### Objective

Claim due publication work.

### Scope

- Due-time query
- Bounded batch
- Lease
- Fair scheduling

### Acceptance Criteria

- No worker is created per channel.
- Due work is claimed safely.
- One workspace cannot consume unlimited capacity.
- Stale workers cannot overwrite newer state.

---

## CF-068 — Provider and Account Rate Limiter

### Objective

Enforce provider quotas.

### Scope

- Provider/account/operation key
- Concurrency limit
- Quota reservation
- Retry-After handling

### Acceptance Criteria

- Quota exhaustion blocks work safely.
- Rate limits are visible.
- Identity rotation or quota evasion is not implemented.

---

## CF-069 — Rendition Compatibility

### Objective

Determine whether an existing clip version meets destination requirements.

### Scope

- Codec
- Container
- Resolution
- Duration
- Size
- Aspect ratio

### Acceptance Criteria

- Compatible renditions are reused.
- Incompatible renditions require a new render.
- One shared rendition can serve multiple destinations when requirements match.

---

## CF-070 — Two-Destination End-to-End Test

### Objective

Prove the core distribution workflow.

### Workflow

1. Create an authorized source asset.
2. Create a manual clip.
3. Render a clip version.
4. Approve it.
5. Create a distribution plan.
6. Fan out to two fake destinations.
7. Publish both.
8. Simulate one destination failure.
9. Retry only the failed destination.
10. Simulate timeout after provider acceptance.
11. Reconcile without duplicate publication.

### Acceptance Criteria

- Workflow state survives API restart.
- Workflow state survives worker restart.
- Successful publication is not duplicated.
- Temporary assets remain protected by references and leases.

This is the first critical production-quality vertical slice.

---

# 11. Phase 8 — Asset Cleanup and Reconciliation

## CF-071 — Cleanup Eligibility

### Objective

Determine whether an app-owned asset can be cleaned.

### Scope

- Expiration
- Asset ownership
- References
- Active leases
- Legal hold
- Pending publication

### Acceptance Criteria

- User-owned originals are never automatically deleted.
- Expiry alone does not authorize deletion.
- Referenced or leased assets are protected.

---

## CF-072 — Cleanup Worker

### Objective

Delete eligible temporary assets.

### Scope

- Bounded cleanup batch
- Deletion state
- Provider deletion
- Retry

### Acceptance Criteria

- Cleanup is idempotent.
- Failed deletion is retried safely.
- DB/storage mismatch is reconciled.

---

## CF-073 — Storage Reconciliation

### Objective

Detect storage inconsistencies.

### Scope

- Missing objects
- Orphaned objects
- Incorrect metadata
- Deletion discrepancies

### Acceptance Criteria

- Missing READY assets are flagged.
- Orphaned objects are not immediately deleted without policy checks.
- Reconciliation produces actionable records.

---

## CF-074 — Stuck Job Reconciliation

### Objective

Recover jobs that exceed expected duration.

### Scope

- Stale leases
- Missing heartbeats
- Attempt state
- External side-effect classification

### Acceptance Criteria

- Safe pre-side-effect jobs can be retried.
- Jobs with uncertain side effects enter reconciliation.
- Recovery is bounded and observable.

---

# 12. Phase 9 — AI Analysis

AI analysis is implemented only after the manual clip and render workflow works.

## CF-075 — AI Provider Contract

### Objective

Define a replaceable AI provider interface.

### Scope

- Request
- Response
- Model identity
- Cost metadata
- Timeout
- Error classification

### Acceptance Criteria

- Business logic does not depend on a single AI vendor.
- Provider failures are normalized.
- Unsupported capabilities are explicit.

---

## CF-076 — Source Metadata Ingestion

### Objective

Persist source metadata for analysis.

### Scope

- Title
- Creator
- Duration
- Timestamp
- Source identity

### Acceptance Criteria

- Metadata has provenance.
- Duplicate source identity is prevented.
- Invalid metadata is rejected.

---

## CF-077 — Transcription Provider

### Objective

Generate timestamped speech transcription.

### Scope

- Audio input
- Transcript segments
- Confidence where available
- Provider metadata

### Acceptance Criteria

- Transcript timestamps are validated.
- Provider/model version is stored.
- Failed transcription does not corrupt source metadata.

---

## CF-078 — Audio Signal Extraction

### Objective

Extract audio-based candidate signals.

### Scope

- Audio peaks
- Pauses
- Speech segments
- Optional heuristic signals

### Acceptance Criteria

- Signals include timestamps.
- Heuristic signals are not treated as ground truth.
- Processing is resource-bounded.

---

## CF-079 — Sparse Frame Sampling

### Objective

Sample video frames for visual analysis.

### Scope

- Sampling configuration
- Timestamped frames
- Frame storage lifecycle

### Acceptance Criteria

- Entire video is not sent blindly to an LLM.
- Sampling is deterministic for a configuration.
- Temporary frames are cleaned safely.

---

## CF-080 — Scene Change Detection

### Objective

Identify scene boundaries.

### Scope

- Frame differences
- Scene timestamps
- Confidence or score

### Acceptance Criteria

- Scene signals are timestamped.
- Results are versioned.
- False positives do not create clips automatically.

---

## CF-081 — Analysis Run Identity

### Objective

Prevent duplicate analysis.

### Scope

- Source checksum
- Pipeline version
- Model version
- Prompt version
- Sampling configuration hash

### Acceptance Criteria

- Equivalent analysis requests reuse the same logical run.
- Changed configuration creates a new run.
- Analysis history is retained.

---

## CF-082 — Analysis Signal Persistence

### Objective

Persist timestamped analysis signals.

### Scope

- Signal type
- Start/end timestamp
- Confidence
- Payload

### Acceptance Criteria

- Signals belong to an analysis run.
- Signals are queryable by timestamp.
- Invalid timestamps are rejected.

---

## CF-083 — Highlight Candidate Generation

### Objective

Generate candidate clip windows.

### Scope

- Signal combination
- Candidate boundaries
- Candidate score
- Explanation

### Acceptance Criteria

- Candidate boundaries are valid.
- Candidate generation is deterministic for the same inputs/configuration.
- Candidate score includes evidence, not only an unexplained number.

---

## CF-084 — Highlight Candidate Review

### Objective

Show AI candidates for human review.

### Scope

- Candidate list
- Evidence
- Explanation
- Approve/reject action

### Acceptance Criteria

- User can inspect why a candidate was suggested.
- Approval is tied to a candidate/revision.
- AI does not silently publish.

---

## CF-085 — Boundary Refinement

### Objective

Improve candidate start/end timestamps.

### Scope

- Setup and payoff
- Sentence boundaries
- Duration constraints

### Acceptance Criteria

- Candidate remains within source duration.
- Configured duration limits are respected.
- Refinement does not invent source content.

---

# 13. Phase 10 — Advanced Media Processing

## CF-086 — Crop Strategy Contract

### Objective

Define replaceable crop strategies.

### Scope

- Fixed crop
- Face/speaker tracking
- Gameplay crop
- Split-screen
- Manual keyframes

### Acceptance Criteria

- Strategy selection is explicit.
- Unsupported strategies fail clearly.
- Crop configuration is versioned.

---

## CF-087 — Face and Speaker Tracking

### Objective

Track relevant subjects for crop positioning.

### Scope

- Detection provider
- Tracking data
- Timestamped coordinates

### Acceptance Criteria

- Tracking output is timestamped.
- Missing faces fall back safely.
- Gameplay and screen recordings do not require face tracking.

---

## CF-088 — Manual Crop Keyframes

### Objective

Allow user-defined crop movement.

### Scope

- Keyframe timestamps
- Crop position
- Interpolation strategy

### Acceptance Criteria

- Keyframes are validated.
- Crop behavior is reproducible.
- Manual configuration overrides automatic tracking.

---

## CF-089 — Silence Trimming

### Objective

Optionally remove configured silence.

### Scope

- Silence detection
- Trim configuration
- Timeline adjustment

### Acceptance Criteria

- Silence trimming is optional.
- Timing remains valid.
- Important speech is not removed without validation.

---

# 14. Phase 11 — Source Monitoring and Discovery

## CF-090 — Source Adapter Contract

### Objective

Define source provider capabilities.

### Scope

- Creator lookup
- Recent content
- Live status
- Authorized media access
- Chat access
- Native clipping

### Acceptance Criteria

- Unsupported capabilities are explicit.
- Adapter contract tests exist.
- Provider-specific code remains isolated.

---

## CF-091 — YouTube Source Adapter

### Objective

Implement supported YouTube source operations.

### Scope

- Official API operations
- Authorized metadata access
- Capability reporting

### Acceptance Criteria

- Current official documentation is verified.
- Quotas and account permissions are recorded.
- Unsupported operations are not faked.

---

## CF-092 — Twitch Source Adapter

### Objective

Implement supported Twitch source operations.

### Scope

- Creator lookup
- Content metadata
- Live status
- Supported native clipping

### Acceptance Criteria

- API capability is verified.
- OAuth scopes are documented.
- Unsupported media access is rejected.

---

## CF-093 — Kick Source Adapter

### Objective

Implement supported Kick source operations.

### Scope

- Verified provider capabilities
- Creator/content metadata where permitted
- Live status where permitted

### Acceptance Criteria

- Provider capabilities are verified before implementation.
- No unauthorized scraping or access-control bypass is introduced.
- Unsupported operations remain unavailable.

---

## CF-094 — Creator Entity

### Objective

Persist monitored creators.

### Scope

- Workspace
- Provider
- Provider creator ID
- Creator metadata

### Acceptance Criteria

- Provider identity is unique.
- Creator belongs to a workspace.
- Creator metadata has a source.

---

## CF-095 — Creator Monitoring Configuration

### Objective

Configure creator monitoring.

### Scope

- Poll interval
- Enabled state
- Last successful poll
- Provider cursor

### Acceptance Criteria

- Disabled creators are not polled.
- Polling is bounded.
- Provider rate limits are respected.

---

## CF-096 — Source Polling Worker

### Objective

Poll configured sources.

### Scope

- Due source selection
- Bounded polling
- Cursor/ETag
- Backoff

### Acceptance Criteria

- Polling is resumable.
- Duplicate content is prevented.
- Idle sources do not create idle workers or timers.

---

## CF-097 — Trend Normalization

### Objective

Normalize trend data.

### Scope

- Topic
- Category
- Language
- Region
- Timestamp
- Source

### Acceptance Criteria

- Equivalent topics can be deduplicated.
- Source and freshness are retained.
- Weak signals are not presented as definitive trends.

---

## CF-098 — Trend Scoring

### Objective

Score trend relevance.

### Scope

- Workspace campaign relevance
- Creator relevance
- Freshness
- Evidence

### Acceptance Criteria

- Score is explainable.
- Scoring configuration is versioned.
- One weak signal cannot claim a trend is established.

---

## CF-099 — Trend Review

### Objective

Present discovery results for human review.

### Scope

- Ranked trends
- Evidence
- Freshness
- Follow/monitor actions

### Acceptance Criteria

- User can inspect evidence.
- Actions are authorized.
- Trend discovery does not automatically publish.

---

# 15. Phase 12 — Live Stream Workflow

## CF-100 — Live Session Identity

### Objective

Persist live sessions.

### Scope

- Creator
- Provider session ID
- Start/end time
- Status

### Acceptance Criteria

- Duplicate live sessions are prevented.
- Session timestamps are validated.
- Session identity is separate from VOD identity.

---

## CF-101 — Live Status Monitor

### Objective

Track supported live status.

### Scope

- Polling
- State transitions
- Rate limits
- Reconnect behavior

### Acceptance Criteria

- Monitoring is capability-gated.
- Reconnects use bounded backoff.
- Disabled monitoring stops work.

---

## CF-102 — Authorized Live Buffer

### Objective

Implement an authorized rolling buffer.

### Scope

- Buffer duration
- Storage limits
- Timestamp alignment
- Resource admission

### Acceptance Criteria

- Buffer is used only when source access permits it.
- Buffer duration is configurable.
- Buffer storage is bounded.
- No multiple local decoders are started by default on an 8 GB machine.

---

## CF-103 — Chat Signal Ingestion

### Objective

Collect supported live chat signals.

### Scope

- Message timestamps
- Message velocity
- Unique participants
- Spam filtering

### Acceptance Criteria

- Chat access is authorized.
- Signals are timestamped.
- Spam does not dominate candidate scoring.

---

## CF-104 — Chat Spike Detection

### Objective

Detect reaction spikes.

### Scope

- Configurable time window
- Velocity threshold
- Repetition filtering

### Acceptance Criteria

- Spike detection is deterministic for the same input.
- Thresholds are configurable.
- A spike creates a candidate signal, not an automatic publication.

---

## CF-105 — Live Clip Request

### Objective

Request a clip from a supported live source.

### Scope

- Native clip or authorized buffer
- Pre-roll/post-roll
- Buffer delay
- Session identity

### Acceptance Criteria

- Unsupported live clipping is rejected.
- Clip source type is recorded.
- Buffer timing is validated.

---

# 16. Phase 13 — Assisted Automation

## CF-106 — Automation Rule Entity

### Objective

Persist versioned automation rules.

### Scope

- Rule configuration
- Workspace
- Version
- Enabled state

### Acceptance Criteria

- Rules are validated.
- Rule revisions are immutable.
- Rules cannot bypass rights or policy checks.

---

## CF-107 — Automation Rule Evaluation

### Objective

Evaluate rules against workflow evidence.

### Scope

- Source conditions
- Candidate score
- Duration constraints
- Destination selection

### Acceptance Criteria

- Evaluation is deterministic for the same rule/evidence.
- Evaluation result is persisted.
- Rules do not directly bypass execution-time checks.

---

## CF-108 — Approval Queue

### Objective

Manage items requiring human approval.

### Scope

- Candidate approval
- Clip approval
- Publication approval

### Acceptance Criteria

- Approval is tied to a specific revision.
- Rejected items do not proceed.
- Approval history is auditable.

---

## CF-109 — Assisted Automation Workflow

### Objective

Allow AI to prepare work while a human approves it.

### Scope

- Rule evaluation
- Candidate creation
- Render preparation
- Approval queue

### Acceptance Criteria

- Assisted mode is the default.
- No unapproved content is silently published.
- User can inspect evidence and output.

---

# 17. Phase 14 — Rewards and Analytics

## CF-110 — Reward Campaign Entity

### Objective

Persist reward campaigns.

### Scope

- Provider
- Campaign rules
- Eligibility
- Status

### Acceptance Criteria

- Campaign rules are versioned.
- Eligibility is explicit.
- Unsupported campaign operations are rejected.

---

## CF-111 — Reward Eligibility Validation

### Objective

Validate content against campaign requirements.

### Scope

- Account
- Region
- Duration
- Destination
- Content requirements

### Acceptance Criteria

- Eligibility result includes reasons.
- Unknown requirements block submission.
- Validation is performed before external submission.

---

## CF-112 — Reward Submission Entity

### Objective

Track reward submissions.

### Scope

- Publication evidence
- Submission attempt
- Provider response
- Status

### Acceptance Criteria

- Submission is idempotent where possible.
- Unknown outcomes are reconciled.
- Submission history is append-only.

---

## CF-113 — Reward Provider Adapter

### Objective

Implement one verified reward provider.

### Scope

- Official API or permitted workflow
- Submission
- Status lookup

### Acceptance Criteria

- Terms and capabilities are verified.
- CAPTCHA or anti-bot bypass is not implemented.
- Unsupported providers remain disabled.

---

## CF-114 — Analytics Snapshot

### Objective

Persist provider analytics observations.

### Scope

- Metric name
- Metric definition
- Observation window
- Timestamp
- Provider source

### Acceptance Criteria

- Metrics are not overwritten as if they were timeless values.
- Metric definitions are retained.
- Provider changes do not silently alter historical meaning.

---

## CF-115 — Analytics Dashboard

### Objective

Display publication and performance metrics.

### Scope

- Publication status
- Destination results
- Analytics snapshots

### Acceptance Criteria

- Data comes from persisted observations.
- Missing metrics are shown as unavailable.
- The UI does not invent provider values.

---

# 18. Phase 15 — Local Agent

## CF-116 — Device Agent Entity

### Objective

Register a local processing agent.

### Scope

- Device identity
- Workspace
- Status
- Last heartbeat

### Acceptance Criteria

- Agent identity is revocable.
- Agent belongs to a workspace.
- Device secrets are not exposed in logs.

---

## CF-117 — Agent Authentication

### Objective

Authenticate the local agent.

### Scope

- Device token
- Revocation
- Outbound authentication

### Acceptance Criteria

- Local control ports are not exposed unauthenticated.
- Revoked agents cannot claim work.
- Credentials are stored securely.

---

## CF-118 — Agent Heartbeat

### Objective

Report agent availability.

### Scope

- Heartbeat
- Resource usage
- Capability information

### Acceptance Criteria

- Offline agents are detected.
- Heartbeat state is persisted.
- No work is assigned to an unavailable agent.

---

## CF-119 — Agent Task Claim

### Objective

Allow the agent to claim authorized render work.

### Scope

- Task assignment
- Lease
- Fencing token
- Resource requirements

### Acceptance Criteria

- Agent claims are bounded.
- Duplicate claims are safe.
- A stale agent cannot mark newer work complete.

---

## CF-120 — Agent Render Execution

### Objective

Execute media processing locally.

### Scope

- Input retrieval
- FFmpeg execution
- Output verification
- Progress reporting

### Acceptance Criteria

- Local resource limits are respected.
- Partial output is not marked READY.
- Agent disconnects are recoverable.

---

## CF-121 — Resource Admission

### Objective

Prevent local machine overload.

### Scope

- RAM threshold
- CPU threshold
- Disk threshold
- Concurrent render limit

### Acceptance Criteria

- Work is paused or deferred under pressure.
- No unlimited FFmpeg processes are started.
- The 8 GB workstation remains responsive under the configured profile.

---

## CF-122 — Local Agent Recovery

### Objective

Recover interrupted local work.

### Scope

- Lease expiry
- Partial output
- Retry or restart
- Resource cleanup

### Acceptance Criteria

- Partial output is not READY.
- Recovery is idempotent.
- A disconnected agent does not block the workflow indefinitely.

---

# 19. Phase 16 — Autonomous Publishing

Do not begin this phase until the previous reliability and policy features are verified.

## CF-123 — Autonomous Mode Configuration

### Objective

Configure autonomous publishing explicitly.

### Scope

- Allowlisted channels
- Allowed sources
- Allowed render profiles
- Limits
- Budget

### Acceptance Criteria

- Autonomous mode is opt-in.
- Configuration is versioned.
- Missing limits block activation.

---

## CF-124 — Execution-Time Policy Gate

### Objective

Revalidate policy before every irreversible action.

### Scope

- Kill switch
- Rights
- Approval
- Channel allowlist
- Provider capability
- Quota
- Budget
- Cancellation

### Acceptance Criteria

- Policy changes during queue wait block execution.
- Failed checks produce typed reasons.
- No external call occurs after a blocking policy failure.

---

## CF-125 — Budget and Quota Enforcement

### Objective

Prevent unexpected processing and publishing costs.

### Scope

- Workspace budget
- Provider budget
- Soft and hard limits
- Usage records

### Acceptance Criteria

- Hard limits block work.
- Soft limits generate warnings.
- Paid fallback is never silently enabled.

---

## CF-126 — Autonomous Workflow

### Objective

Run approved automation rules without manual intervention within configured limits.

### Scope

- Rule evaluation
- Candidate selection
- Rendering
- Publication
- Audit

### Acceptance Criteria

- Rights and policy checks run at execution time.
- Kill switch stops autonomous actions.
- Publication evidence is persisted.
- Failure recovery does not duplicate successful publications.

---

# 20. Phase 17 — Product and Operational Hardening

## CF-127 — Workspace Data Export

### Objective

Allow workspace data export.

### Scope

- Metadata
- Workflow history
- Asset references
- Export status

### Acceptance Criteria

- Export is workspace-scoped.
- Export is asynchronous for large data.
- Secrets are excluded.

---

## CF-128 — Workspace Deletion

### Objective

Implement workspace deletion lifecycle.

### Scope

- Deletion request
- Revocation
- Retention policy
- Asset lifecycle
- Audit

### Acceptance Criteria

- Deletion does not remove user-owned originals without explicit authorization.
- External credentials are revoked or invalidated where supported.
- Deletion is resumable and auditable.

---

## CF-129 — Provider Credential Revocation

### Objective

Handle revoked provider credentials.

### Scope

- Revocation state
- Account status
- Pending publication handling

### Acceptance Criteria

- OAuth failures are actionable.
- Affected jobs do not retry indefinitely.
- Credentials are not exposed in errors.

---

## CF-130 — Production Failure Test Suite

### Objective

Verify critical failure behavior.

### Required Scenarios

- Database commit succeeds but queue enqueue fails.
- Outbox event is delivered twice.
- Worker crashes before provider call.
- Provider accepts upload but worker crashes before database update.
- One destination succeeds and another fails.
- Clip changes after scheduling.
- Kill switch changes while work is queued.
- OAuth is revoked.
- Provider returns rate limit.
- Cleanup runs while publication references an asset.
- Object deletion succeeds but database update fails.
- Local agent disconnects during render.
- RAM or disk threshold is exceeded.
- Reward submission receives an uncertain response.

### Acceptance Criteria

- Every scenario has an automated test or documented reproducible test.
- Critical state transitions are verified against persistence.
- No test relies only on mocked happy-path functions.

---

## CF-131 — Load and Resource Benchmark

### Objective

Validate the workload assumptions.

### Scope

- Approximately 10,000 publication jobs/day
- Approximately 5,000 configured channels
- Uneven workload distribution
- Peak arrival rate
- Upload duration
- Provider quotas
- Retry rate
- Media size
- Local 8 GB resource profile

### Acceptance Criteria

- Average throughput is not treated as proof of capacity.
- Peak assumptions are documented.
- Queue backlog and recovery time are measured.
- Resource limits are validated on representative hardware.

---

# 21. First Implementation Milestones

## Milestone 1 — Foundation

Complete:

- CF-001 to CF-015

Result:

- Repository understood
- Authentication works
- Workspace isolation works
- Audit and kill switch exist

## Milestone 2 — Durable Workflows

Complete:

- CF-016 to CF-025

Result:

- Jobs survive restarts
- Duplicate delivery is safe
- Outbox and inbox exist
- Worker leases are implemented

## Milestone 3 — Authorized Asset Ingestion

Complete:

- CF-026 to CF-036

Result:

- Assets have identity and provenance
- Storage is abstracted
- Rights are recorded
- Original files are protected

## Milestone 4 — Manual Clip Creation

Complete:

- CF-037 to CF-040

Result:

- User can create, edit, and approve a clip manually

## Milestone 5 — Media Rendering

Complete:

- CF-041 to CF-052

Result:

- A valid immutable clip version can be produced

## Milestone 6 — Reliable Distribution

Complete:

- CF-053 to CF-070

Result:

- One clip version can be published to multiple fake destinations
- Destination failures are independent
- Unknown outcomes are reconciled
- Duplicate publications are prevented

## Milestone 7 — Safe Cleanup

Complete:

- CF-071 to CF-074

Result:

- Temporary assets can be cleaned safely
- User originals remain protected
- Stuck workflows can recover

## Milestone 8 — AI-Assisted Clipping

Complete:

- CF-075 to CF-089

Result:

- AI generates explainable candidates
- Human review is available
- Candidate rendering works

## Milestone 9 — Discovery and Live Workflows

Complete:

- CF-090 to CF-105

Result:

- Supported creators and sources can be monitored
- Trends can be normalized and reviewed
- Live clipping works only where authorized and supported

## Milestone 10 — Automation and Rewards

Complete:

- CF-106 to CF-115

Result:

- Assisted automation is available
- Reward submissions are tracked
- Analytics are evidence-based

## Milestone 11 — Local Agent

Complete:

- CF-116 to CF-122

Result:

- Local rendering works within resource limits
- Agent disconnection is recoverable

## Milestone 12 — Autonomous Publishing

Complete:

- CF-123 to CF-126

Result:

- Autonomous publishing operates only within explicit policy and limits

## Milestone 13 — Production Readiness

Complete:

- CF-127 to CF-131

Result:

- Data lifecycle is defined
- Failure behavior is verified
- Workload and resource assumptions are measured

---

# 22. Coding Agent Task Execution Prompt

Use this prompt for every feature.

You are implementing ClipForge Factory from the product specification, architecture review, LLD, and feature backlog.

Your task is to implement **one feature ID only**.

Before coding:

1. Read the source specification and LLD.
2. Inspect the existing repository.
3. Read the selected feature card.
4. Verify its dependencies are complete.
5. Identify the bounded context that owns the feature.
6. Identify the invariant.
7. Identify the existing contracts and patterns.
8. Propose the smallest implementation plan.
9. Identify the tests before implementation.

During implementation:

- Do not implement unrelated features.
- Do not rewrite working code without evidence.
- Do not create new abstractions without a clear need.
- Do not add dependencies without justification.
- Do not bypass authorization.
- Do not place secrets in logs or queue payloads.
- Do not store media bytes in PostgreSQL.
- Do not make external calls inside database transactions.
- Do not treat queue delivery as business truth.
- Do not claim external publication without evidence.
- Do not retry uncertain provider outcomes blindly.
- Do not mark incomplete media as READY.
- Do not delete user-owned originals.
- Do not introduce microservices or infrastructure without demonstrated need.

After implementation:

1. Run the relevant tests.
2. Run lint and type checks.
3. Verify the feature's acceptance criteria.
4. Review the diff for unrelated changes.
5. Check failure and retry behavior.
6. Update documentation if contracts changed.
7. Report the result.

If a dependency is missing, stop and report the blocker.

If the feature is too large, split it into smaller feature IDs before coding.

If the specification is ambiguous, identify the exact ambiguity. Do not silently invent a business rule.

---

# 23. Mandatory Feature Review Checklist

Before marking a feature VERIFIED, answer:

- [ ] Does the feature have one clear responsibility?
- [ ] Is its bounded context identified?
- [ ] Is its invariant documented?
- [ ] Are its inputs and outputs defined?
- [ ] Are dependencies complete?
- [ ] Is authorization enforced?
- [ ] Are database constraints present where required?
- [ ] Is duplicate execution safe?
- [ ] Is failure behavior explicit?
- [ ] Are external side effects recoverable?
- [ ] Are resource limits respected?
- [ ] Are logs safe and useful?
- [ ] Are tests independent and reproducible?
- [ ] Does the feature preserve existing behavior?
- [ ] Is the diff limited to the feature?
- [ ] Are acceptance criteria verified?

---

# 24. Non-Negotiable Architecture Rules

1. PostgreSQL is the business source of truth.
2. Redis/BullMQ is an execution mechanism, not permanent business state.
3. Critical database-to-queue transitions use the transactional outbox.
4. Message processing is at-least-once and idempotent.
5. External publication is not exactly-once by transport guarantee.
6. Unknown provider outcomes require reconciliation.
7. Each destination has an independent publication lifecycle.
8. READY clip versions are immutable.
9. Distribution plan revisions are immutable.
10. Fan-out is bounded and resumable.
11. Worker claims use leases and fencing tokens.
12. External calls happen outside database transactions.
13. User-owned originals are never automatically deleted.
14. Asset cleanup checks references, leases, and retention policy.
15. Provider capabilities are verified and explicit.
16. Rights and authorization are checked before protected actions.
17. Assisted publishing is the default.
18. Autonomous publishing requires explicit policy, allowlists, limits, budgets, and a kill switch.
19. Local media processing must respect the 8 GB workstation profile.
20. The initial deployment is a modular monolith with a small number of worker processes.
21. Do not add Kubernetes, Kafka, or a microservice fleet without evidence.
22. Do not claim unlimited free storage or compute.
23. Do not bypass platform access controls, DRM, CAPTCHA, or provider restrictions.
24. Do not implement a real provider adapter before verifying its current official capabilities.

---

# 25. Final Rule

**Do not optimize for the number of features implemented. Optimize for the number of features that are independently verified and safe to build upon.**

A feature is not complete because the AI generated code.

A feature is complete when:

- Its contract is clear.
- Its invariant holds.
- Its tests pass.
- Its failure behavior is understood.
- Its implementation does not degrade the existing architecture.