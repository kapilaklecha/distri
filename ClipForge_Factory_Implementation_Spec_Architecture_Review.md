# ClipForge Factory — AI Video Content Automation Platform

> **Document purpose:** This is the product and engineering source of truth for an AI coding agent building ClipForge Factory. Read this document before proposing architecture changes or implementing features. Preserve the constraints and principles below unless the user explicitly changes them.

## 1. Product vision

Build a modular, resource-efficient platform that automates the workflow of discovering content, monitoring creators and live streams, identifying high-value moments, producing short-form clips, and distributing them to multiple social channels.

The platform should support both:

- **Assisted mode:** AI prepares recommendations and media; a human reviews and approves.
- **Autonomous mode:** Configured rules allow the system to process and publish automatically within explicit limits.

The product must support multiple workspaces, creators, sources, campaigns, channels, and destinations.

### Core capabilities

1. Manage connected social accounts and channels through supported authorization flows.
2. Connect existing email/social accounts; do not build a bot to create Gmail accounts.
3. Discover trending topics and relevant creators.
4. Follow and monitor configured creators.
5. Monitor new videos and supported live streams.
6. Detect high-value moments using video, audio, transcript, and live-chat signals.
7. Extract clips and add accurate, editable subtitles.
8. Track faces/speakers and intelligently crop to vertical or other aspect ratios.
9. Publish one asset to multiple channels with destination-specific settings.
10. Schedule and retry publishing safely.
11. Integrate with content-reward campaigns where APIs or permitted workflows exist.
12. Operate continuously without requiring the user's PC to remain on for cloud-capable tasks.
13. Run a lightweight local agent for optional local media processing.
14. Clean up temporary files and cloud assets automatically.
15. Support YouTube, Twitch, and Kick source monitoring where APIs and permissions permit; support YouTube and Instagram publishing where official APIs and account eligibility permit. Add other platforms through adapters.

## 2. Non-negotiable engineering principles

- **Correctness before automation:** Do not silently publish unreviewed or unlicensed content.
- **Rights and platform compliance:** Only access, download, clip, and publish media through authorized APIs, platform-supported features, or sources for which the user has permission. Never bypass access controls, DRM, CAPTCHA, or platform restrictions.
- **No fake guarantees:** Do not claim unlimited free cloud compute, guaranteed delivery, exactly-once external publishing, or universal API support.
- **Modular, not over-engineered:** Start with a modular monolith and separate worker processes. Do not introduce Kubernetes, Kafka, or a microservice fleet without demonstrated need.
- **Database is authoritative:** PostgreSQL is the source of truth. Redis is for queue coordination/cache, not permanent business state.
- **Idempotent workflows:** Repeated jobs or retries must not create duplicate clips, uploads, or submissions.
- **Explicit state machines:** Model lifecycle states and transitions. Avoid opaque boolean flags.
- **Observable operations:** Every job needs status, progress, timestamps, attempts, error classification, and correlation IDs.
- **Resource-aware execution:** Never start unlimited downloads, decoders, or renders. Respect CPU, memory, disk, battery, and configured concurrency.
- **User-owned originals are protected:** Never delete a user's original Drive files. Cleanup applies only to app-owned temporary artifacts unless the user explicitly authorizes deletion.
- **Provider abstraction:** AI, source, storage, publishing, and reward providers must be replaceable behind interfaces.
- **Configuration over hardcoding:** Retention, limits, render profiles, automation rules, and retry policies must be configurable.
- **Human-readable failures:** Explain what failed, whether it is retryable, and what the user can do.

## 3. High-level architecture

Use three logical planes.

### 3.1 Control plane

Responsible for:

- Authentication and workspace access
- Connected accounts and channels
- Creator/source configuration
- Campaigns and automation rules
- Scheduling and job orchestration
- Approval queues
- Publishing coordination
- Analytics and audit logs
- Dashboard/API

The control plane should remain lightweight. It must not perform heavy FFmpeg rendering inside API request handlers.

### 3.2 Execution plane

Specialized worker processes execute jobs:

- Discovery worker
- Source monitoring worker
- AI analysis worker
- Media rendering worker
- Publishing worker
- Reward submission worker
- Cleanup/reconciliation worker

Workers communicate through durable queue jobs and update PostgreSQL state.

### 3.3 Storage plane

- **Google Drive:** User-selected originals and user-owned exports, through the Drive connector.
- **Local SSD:** Temporary FFmpeg input/output and working files.
- **Cloudflare R2:** Temporary cloud handoff/shared processing assets when useful and cost-effective.
- **PostgreSQL:** Asset metadata, ownership, lifecycle, and references—not video binary storage.

Do not assume free-tier pricing or quotas remain unchanged. Verify current provider pricing before production deployment.

### 3.4 Local agent

A lightweight Windows agent can:

- Receive authorized render tasks
- Download or read permitted input assets
- Run FFmpeg
- Upload finished artifacts
- Report progress and resource usage
- Pause/resume safely

The local agent should use outbound connections only, authenticate with a revocable device token, and never expose an unauthenticated local control port.

Cloud discovery, scheduling, and publishing should continue when the PC is off. Local rendering pauses when it is off; route work to a cloud media worker only if one is configured and funded.

## 4. Recommended technology stack

| Area       | Initial choice                                 | Notes                                           |
| ---------- | ---------------------------------------------- | ----------------------------------------------- |
| Dashboard  | Next.js + TypeScript                           | Responsive control panel                        |
| UI         | Tailwind + shadcn/ui                           | Keep components consistent                      |
| API        | NestJS + TypeScript                            | Modular monolith                                |
| Database   | PostgreSQL + Prisma                            | Authoritative business state                    |
| Queue      | Redis + BullMQ                                 | Durable job coordination; configure persistence |
| Media      | FFmpeg                                         | Extraction, crop, subtitles, encoding           |
| CV         | MediaPipe/OpenCV or provider abstraction       | Face/speaker tracking                           |
| Speech     | Whisper-compatible or hosted transcription API | Provider abstraction                            |
| LLM        | Hosted model behind provider interface         | Candidate analysis, metadata                    |
| Storage    | Drive + local SSD + optional R2                | Explicit lifecycle policies                     |
| Progress   | SSE initially                                  | WebSocket only if a real requirement appears    |
| Deployment | Docker Compose initially                       | No Kubernetes at MVP                            |

Python workers may be introduced for CV/ML libraries, but do not create a Python service solely because AI is involved. Use the simplest runtime that supports the required workload.

## 5. Repository structure

Use a monorepo:

```
clipforge/
  apps/
    web/
    api/
    scheduler/
    workers/
      discovery/
      monitoring/
      ai-analysis/
      media/
      publishing/
      rewards/
      cleanup/
    local-agent/
  packages/
    database/
    shared-types/
    config/
    queue/
    storage/
    ai-providers/
    source-adapters/
    publishing-adapters/
    reward-adapters/
    media-engine/
    observability/
  infrastructure/
    docker/
    compose/
    deployment/
  docs/
    architecture/
    decisions/
    runbooks/
  .env.example
  README.md
```

Avoid duplicating domain logic across worker apps. Put reusable logic in packages and keep workers focused on orchestration.

## 6. Backend modules

NestJS modules:

- `auth`
- `users`
- `workspaces`
- `workspace-members`
- `accounts`
- `channels`
- `creators`
- `sources`
- `trends`
- `campaigns`
- `automation`
- `clips`
- `publishing`
- `rewards`
- `storage`
- `workers`
- `notifications`
- `analytics`
- `audit`

Each module should own its domain services, DTOs, validation, persistence logic, and API routes. Do not make controllers contain business workflows.

## 7. Domain model and database entities

Use UUIDs unless a provider requires an external identifier. All workspace-owned records should include `workspaceId` and enforce tenant boundaries.

Core entities:

- `User`
- `Workspace`
- `WorkspaceMember`
- `ConnectedAccount`
- `Channel`
- `Creator`
- `CreatorSource`
- `SourceVideo`
- `LiveSession`
- `Campaign`
- `CampaignSource`
- `AutomationRule`
- `Trend`
- `HighlightCandidate`
- `Clip`
- `ClipVersion`
- `StoredAsset`
- `RenderJob`
- `PublishJob`
- `RewardCampaign`
- `RewardSubmission`
- `RightsRecord`
- `AuditLog`
- `DeviceAgent`
- `ProviderCredential` or equivalent encrypted credential record

### Modeling rules

- A **Clip** is the logical editorial item.
- A **ClipVersion** is a rendered output/profile/version.
- A **PublishJob** is one destination-specific publication attempt.
- One clip can have multiple versions and multiple publishing destinations.
- One source video can produce multiple candidates and clips.
- Store provider IDs separately from internal IDs.
- Store asset ownership, storage provider, object key, checksum, MIME type, size, and expiration.
- Store rights/authorization evidence and source provenance.
- Never put access tokens or refresh tokens in queue payloads.
- Use database constraints and unique indexes for deduplication.

## 8. Job system

Use BullMQ queues with explicit job types. Suggested queues:

- `discovery`
- `source-monitoring`
- `ai-analysis`
- `media-render`
- `publishing`
- `reward-submission`
- `cleanup`
- `reconciliation`

### Job envelope

Every job should contain:

- `jobId`
- `workspaceId`
- `entityId` or relevant internal IDs
- `idempotencyKey`
- `jobType`
- `priority`
- `attempt`
- `maxAttempts`
- `timeout`
- `resourceRequirements`
- `createdAt`
- `traceId`

Do not include secrets or large media blobs in job payloads. Pass asset references.

### Retry policy

Classify errors:

- **Retryable:** transient network failure, temporary provider outage, rate limit, worker interruption.
- **Permanent:** invalid input, unsupported media, policy rejection, revoked permissions, invalid destination.
- **Action required:** OAuth expired/revoked, quota exhausted, user approval required.

Use exponential backoff with jitter for transient errors. Respect provider `Retry-After` when available. A 429 should not be retried immediately.

### Idempotency

Use unique idempotency keys for:

- Source ingestion
- Candidate generation
- Render output
- Destination publishing
- Reward submission

External platforms may not support idempotency keys. Persist upload/session/post identifiers and reconcile provider state before retrying uncertain outcomes.

### Reconciliation

Run periodic jobs to:

- Find jobs stuck beyond expected duration
- Check provider upload/publication status
- Detect orphaned files
- Repair database/storage mismatches
- Avoid duplicate publishing after worker crashes

## 9. Source and creator adapters

Create a common adapter contract, for example:

```
interface SourceAdapter {
  getCreatorProfile(input: CreatorLookup): Promise<CreatorProfile>;
  listRecentContent(input: ContentQuery): Promise<SourceItem[]>;
  getLiveStatus(input: CreatorLookup): Promise<LiveStatus>;
  getAuthorizedMedia(input: MediaRequest): Promise<AuthorizedMediaRef>;
  getSupportedCapabilities(): SourceCapabilities;
}
```

Capabilities must be explicit:

- Creator lookup
- Recent content
- Live status
- Authorized media access
- Chat access
- Native clipping
- VOD access

Do not assume every platform exposes every capability. Return unsupported capability errors rather than faking behavior.

Initial source adapters:

- YouTube
- Twitch
- Kick
- Google Drive
- Direct user upload

A source monitor should track:

- Last successful poll
- Provider cursor/ETag where supported
- Rate limit state
- Last content ID
- Live session status
- Retry and backoff state

## 10. Trend and creator discovery

Discovery pipeline:

1. Query supported trend sources.
2. Normalize topic, category, language, region, timestamp, and source.
3. Deduplicate equivalent topics.
4. Score relevance against workspace campaigns and creator profiles.
5. Present a ranked list with evidence and freshness.
6. Let automation rules decide whether to follow, monitor, or create a campaign.

Trend score should be explainable and configurable. Do not claim a topic is trending based on a single weak signal.

Creator monitoring must not imply that the system can access private content. Use public metadata and authorized account integrations only.

## 11. AI highlight detection pipeline

Do not send every frame or an entire long video to an LLM. Use a staged, cost-controlled pipeline.

### Stages

1. **Ingest metadata**
   - Duration, title, creator, platform, timestamps, source rights.
2. **Audio analysis**
   - Transcription
   - Speech segments
   - Audio peaks and pauses
   - Optional laughter/emotion signals, treated as heuristic
3. **Visual analysis**
   - Sparse frame sampling
   - Scene-change detection
   - Face/speaker presence
   - Relevant visual events
4. **Live chat analysis**
   - Message velocity
   - Emote/reaction spikes
   - Unique participants
   - Spam filtering
5. **Candidate generation**
   - Combine timestamped signals into candidate windows.
6. **Candidate scoring**
   - Semantic interest
   - Surprise/humor/reaction
   - Pacing
   - Context completeness
   - Standalone value
   - Audio/visual quality
   - Campaign relevance
7. **Boundary refinement**
   - Include setup and payoff.
   - Avoid cutting mid-sentence.
   - Respect configured clip duration.
8. **Review or automation**
   - Approval queue in assisted mode.
   - Rule validation in autonomous mode.

### Candidate schema

```
interface HighlightCandidate {
  sourceId: string;
  startMs: number;
  endMs: number;
  score: number;
  signals: Array<{
    type: string;
    timestampMs: number;
    confidence?: number;
    value?: unknown;
  }>;
  explanation: string;
  status: "NEW" | "APPROVED" | "REJECTED" | "CLIPPED";
}
```

Keep scoring explainable. Do not store only a mysterious AI score.

## 12. Live stream clipping

Live clipping is a capability-gated feature. It must use a platform-supported clip API, authorized stream access, or a permitted rolling buffer.

### Live workflow

```
OFFLINE
  -> DETECTED
  -> CONNECTING
  -> BUFFERING
  -> MONITORING
  -> CLIP_REQUESTED
  -> CLIP_EXTRACTED
  -> PROCESSING
  -> READY
```

Include failure states such as `AUTH_REQUIRED`, `RATE_LIMITED`, `SOURCE_UNAVAILABLE`, and `FAILED`.

### Requirements

- Configurable rolling buffer, initially 2–5 minutes only if the authorized source permits it.
- Reconnect with bounded backoff.
- Chat spike detector with spam/repetition filtering.
- Timestamp alignment between chat, stream, and VOD.
- Clip request must account for buffer delay and pre-roll/post-roll.
- Track whether a clip came from a live buffer, native platform clip, or VOD.
- Stop monitoring when campaign limits are reached.
- Do not run multiple local stream decoders by default on an 8 GB machine.

## 13. Media rendering pipeline

Pipeline:

```
Candidate
  -> Validate source access
  -> Extract segment
  -> Optional silence trimming
  -> Detect/track subject
  -> Choose crop strategy
  -> Generate/edit subtitles
  -> Audio normalization
  -> Render output
  -> Generate thumbnail
  -> Validate file
  -> Store ClipVersion
  -> Cleanup intermediates
```

### Crop strategy

Support:

- 9:16 vertical
- 16:9 landscape
- 1:1 square

Crop modes:

- Face/speaker tracking
- Fixed center crop
- Gameplay/screen-content crop
- Split-screen layout
- Manual crop keyframes

Do not force face tracking on gameplay or screen recordings. Allow user override and store crop configuration separately from the final rendered file.

### Subtitles

- Generate from transcript.
- Preserve punctuation and speaker changes where possible.
- Allow style presets and manual correction.
- Support SRT/VTT and burned-in subtitles.
- Keep subtitle source/config so the clip can be rerendered without redoing transcription.

### Render validation

Validate:

- File exists and is non-empty
- Duration is within configured bounds
- Codec/container is supported
- Audio/video streams exist as expected
- Output resolution/aspect ratio is correct
- No failed or partial upload artifact is marked READY

## 14. Publishing and multi-channel distribution

A distribution plan contains one source clip and multiple destinations.

Each destination creates an independent `PublishJob`.

### Publishing adapter

```
interface PublishingAdapter {
  validate(input: PublishRequest): Promise<PublishValidation>;
  publish(input: PublishRequest): Promise<PublishResult>;
  getStatus(input: ProviderPublicationRef): Promise<PublicationStatus>;
  supportsCapability(capability: PublishingCapability): boolean;
}
```

### Workflow

```
DRAFT
  -> READY
  -> SCHEDULED
  -> UPLOADING
  -> PUBLISHING
  -> PUBLISHED
```

Failure states:

- `RETRYABLE_FAILURE`
- `PERMANENT_FAILURE`
- `AUTH_REQUIRED`
- `QUOTA_EXCEEDED`
- `POLICY_REJECTED`
- `UNKNOWN_PROVIDER_STATE`

### Requirements

- OAuth with least-privilege scopes.
- Encrypt refresh tokens at rest.
- Refresh tokens safely and handle revocation.
- Validate title, description, tags, format, duration, and account eligibility before upload.
- Support resumable upload when provider supports it.
- Store provider upload/post IDs.
- Prevent duplicate jobs with idempotency keys.
- Retry only failed destinations; do not republish successful destinations.
- Use destination-specific metadata and render profiles.
- Reconcile uncertain publication states before retry.
- Show actual provider result; do not report success before confirmation.

Publishing to Instagram or other platforms must be limited to supported account types and API capabilities. Do not promise that every account can publish every media format.

## 15. Reward campaign integration

Workflow:

1. Discover or configure reward campaign.
2. Parse campaign rules.
3. Validate content, account, region, duration, and other eligibility requirements.
4. Publish to the required destination.
5. Collect confirmed publication URL/ID.
6. Submit campaign proof through supported API or permitted UI.
7. Track submission status, approval, rejection, and earnings.
8. Notify the user of missing evidence or policy issues.

Prefer official APIs. Browser automation is allowed only where the service's terms permit it. Do not bypass CAPTCHA, anti-bot controls, or eligibility checks. Keep each reward provider behind an adapter.

## 16. Automation rules

Automation should be declarative and scoped.

Example rule:

```
{
  "mode": "ASSISTED",
  "sourceIds": ["source-id"],
  "conditions": {
    "minimumHighlightScore": 0.82,
    "minimumClipDurationSeconds": 20,
    "maximumClipDurationSeconds": 60
  },
  "actions": {
    "createClip": true,
    "renderProfiles": ["9:16"],
    "publishDestinations": [],
    "requireApproval": true
  },
  "limits": {
    "clipsPerSourcePerDay": 5,
    "clipsPerWorkspacePerDay": 20
  }
}
```

Rules need:

- Enabled/disabled state
- Assisted/autonomous mode
- Source and campaign scope
- Conditions
- Actions
- Daily/weekly limits
- Destination restrictions
- Quiet hours
- Approval requirements
- Audit history

Provide a workspace-wide **kill switch** that immediately stops new autonomous publishing and reward submissions. In-flight uploads should be handled safely, not abruptly corrupted.

Start with assisted mode. Autonomous publishing should require explicit user configuration and a trusted campaign.

## 17. Storage lifecycle and cleanup

### Storage roles

- Drive: user-owned source and export storage.
- Local SSD: temporary media processing.
- R2: temporary cloud handoff only when needed.
- Database: metadata and references.

### Initial retention defaults

These are starting defaults, not hard-coded guarantees:

| Artifact                           | Initial retention                                     |
| ---------------------------------- | ----------------------------------------------------- |
| User original in Drive             | Never delete automatically                            |
| Downloaded source copy             | Delete after processing, subject to active references |
| Audio/frame analysis intermediates | Delete after analysis                                 |
| Rejected candidate media           | 24 hours                                              |
| Failed render output               | 3 days                                                |
| Temporary R2 object                | 24 hours                                              |
| Generated clip                     | 7 days unless user chooses longer                     |
| Published clip copy                | User-configurable                                     |

### Cleanup algorithm

Run every 15 minutes initially:

1. Find expired app-owned assets.
2. Verify no active job, pending upload, or retained reference exists.
3. Delete the object from the correct storage provider.
4. Mark the asset deleted only after confirmed deletion or a reconciled provider result.
5. Record audit details.
6. Retry transient failures.
7. Reconcile orphaned storage objects periodically.

Never delete user originals or assets currently referenced by a pending publication.

## 18. Low-resource mode: Windows + WSL2 + Docker, 8 GB RAM

The user's development PC has 8 GB RAM. Local processing must be conservative.

### WSL2 starting configuration

```
[wsl2]
memory=3GB
processors=2
swap=2GB

[experimental]
autoMemoryReclaim=gradual
```

Apply changes with:

```
wsl --shutdown
```

This is a starting point; adjust after measuring the actual Windows and Docker workload.

### Local execution policy

- One local render at a time initially.
- FFmpeg thread count starts at 1; benchmark before increasing.
- Use streaming/piping where possible; do not load full videos into RAM.
- Use low process priority (Below Normal) for background rendering.
- Avoid local large language models and local transcription models by default.
- Prefer hosted AI providers with timeouts, budgets, and rate limits.
- Disable local live decoders by default.
- Pause work when RAM, disk, battery, or temperature thresholds are exceeded.
- Do not automatically launch every container, browser, and dashboard at startup.
- Allow the local agent to pause, resume, and report resource status.

### Redis caution

If BullMQ stores job data in Redis, do not use an eviction policy that can discard queue keys. Prefer `noeviction`, configure persistence, and monitor memory. LRU eviction is appropriate only for disposable cache data, not queue state.

### Node memory

A worker may start with a conservative Node heap limit such as:

```
NODE_OPTIONS=--max-old-space-size=256
```

Do not apply a single heap limit blindly to every service; measure and tune each process.

## 19. Security and account management

- Use OAuth authorization code flow with PKCE where applicable.
- Store credentials encrypted at rest using a managed secret/key strategy.
- Keep provider scopes minimal.
- Never log tokens, cookies, passwords, or secret headers.
- Never include credentials in BullMQ payloads.
- Support disconnect, revoke, and token rotation.
- Use workspace-level authorization on every API and job.
- Validate webhook signatures when providers support them.
- Maintain audit logs for account connection, automation changes, publication, deletion, and reward submission.
- Restrict local-agent registration and revoke compromised devices.
- Do not automate Gmail account creation. Users connect existing accounts and channels through supported workflows.
- Do not use browser automation to evade platform controls.

## 20. API and dashboard requirements

Dashboard areas:

- Overview / job activity
- Connected accounts and channels
- Creators and source monitoring
- Trends and discovery
- Campaigns and automation rules
- Candidate review queue
- Clip editor / preview
- Publishing calendar and destination status
- Reward campaigns and submissions
- Storage usage and cleanup
- Local agent health
- Settings, permissions, and audit log

Use SSE for job progress initially. The UI should show:

- Job state
- Progress percentage where meaningful
- Current stage
- Retry status
- Clear failure message
- Required user action
- Destination-specific publishing status

Do not invent progress percentages when the worker cannot measure progress. Use stage-based progress instead.

## 21. Observability

Use structured logs with:

- `traceId`
- `workspaceId`
- `jobId`
- `entityId`
- `provider`
- `operation`
- `durationMs`
- `errorCode`

Metrics:

- Queue depth and oldest job age
- Job success/failure/retry rate
- Render duration and output size
- Provider latency and rate-limit events
- Storage usage and cleanup failures
- Local agent RAM/CPU/disk status
- Publishing success by destination

Avoid logging personal media content, full transcripts, or secrets by default.

## 22. Deployment model

### Development

Windows:

- Next.js dashboard
- NestJS API
- PostgreSQL
- Redis
- Local agent
- FFmpeg

Use Docker Compose for PostgreSQL and Redis. Run FFmpeg on the host if container access to local media is cumbersome.

### Initial production

A small cloud deployment can host:

- Web/API
- Scheduler
- PostgreSQL
- Redis
- Lightweight discovery/monitoring workers
- Publishing workers

Media workers should be separate when workload requires it. The local agent connects outbound to the cloud controller.

Do not deploy Kubernetes at the beginning. Add infrastructure only when scaling, availability, or operational evidence justifies it.

## 23. Implementation roadmap

### Phase 1 — Foundation

- Monorepo
- Auth and workspace isolation
- PostgreSQL/Prisma schema
- Redis/BullMQ
- Job state tracking
- Storage abstraction
- Local agent registration and heartbeat
- Audit logs

### Phase 2 — First vertical slice

Build this end-to-end before adding broad automation:

```
Upload authorized video
  -> Analyze
  -> Show highlight candidates
  -> Select candidate
  -> Render subtitles + crop
  -> Preview
  -> Publish to two connected destinations
  -> Confirm status
  -> Cleanup temporary files
```

### Phase 3 — Publishing reliability

- OAuth connection flows
- Destination adapters
- Scheduling
- Resumable upload
- Retry and reconciliation
- Multi-channel distribution

### Phase 4 — Creator and trend discovery

- Creator adapters
- Source polling
- Trend normalization/scoring
- Campaign setup
- Monitoring controls

### Phase 5 — Live clipping

- Live status monitoring
- Authorized rolling buffer/native clip support
- Chat signal ingestion
- Spike detection
- Live-to-clip workflow

### Phase 6 — Autonomous automation and rewards

- Declarative rules
- Assisted/autonomous mode
- Limits and kill switch
- Reward adapters
- Submission tracking
- Analytics and feedback loop

## 24. MVP acceptance criteria

The MVP is not complete until:

- A user can connect an authorized source and destination.
- A source asset can be ingested without losing provenance.
- AI can generate candidate timestamps with explanations.
- A user can select/edit a candidate.
- The media worker renders a valid clip with subtitles and crop.
- A clip can be distributed to at least two supported destinations independently.
- One failed destination does not duplicate successful publications.
- Job state survives API/worker restarts.
- Temporary assets are cleaned without deleting user originals.
- OAuth failures and rate limits are actionable.
- Local processing respects the 8 GB RAM resource policy.
- A workspace kill switch stops autonomous actions.
- Rights and source authorization are recorded.

## 25. Instructions to the AI coding agent

Before implementing:

1. Inspect the existing repository and report what already exists.
2. Compare it against this specification.
3. Identify conflicts, missing infrastructure, and existing code worth preserving.
4. Propose a small implementation plan with files/modules and acceptance tests.
5. Do not rewrite the entire project without evidence.
6. Do not add dependencies or infrastructure without explaining why.
7. Implement one vertical slice at a time.
8. Write tests for state transitions, authorization, idempotency, retries, cleanup, and publishing reconciliation.
9. Use typed contracts and runtime validation at provider boundaries.
10. Keep secrets out of logs, source control, and job payloads.
11. Never invent provider capabilities. Verify the official API and account requirements before implementing an adapter.
12. If a requirement is impossible, unsupported, unsafe, or likely to violate platform terms, stop and explain the constraint instead of building a workaround.
13. Keep the code production-oriented: clear boundaries, small functions, explicit errors, observability, and maintainable tests.
14. Prefer the simplest correct solution. Do not prematurely create microservices.
15. Update architecture decision records when changing a foundational decision.

## 26. Open decisions to verify before production

These require current provider/API research or user confirmation:

- Exact YouTube/Instagram publishing permissions and account eligibility
- Twitch/Kick live media and chat access capabilities
- Current Google Drive and Cloudflare R2 pricing/quotas
- Reward platform APIs and terms
- Cloud media worker budget and fallback policy
- Retention preferences for generated clips
- Which channels may publish autonomously
- Region/language preferences for trend discovery
- Whether the product is single-user initially or multi-tenant from day one

Do not silently assume these decisions. Use provider capability flags and configuration so the architecture remains adaptable.

---

# 27. Domain-Driven Design (DDD) — Required Design

The system must be designed around business capabilities and domain invariants, not around database tables or generic CRUD modules.

## 27.1 Bounded contexts

Use these bounded contexts as the initial domain map. They may live in one NestJS modular monolith; a bounded context does **not** imply a separate microservice.

| Bounded context       | Owns                                                                                  | Does not own                   |
| --------------------- | ------------------------------------------------------------------------------------- | ------------------------------ |
| Identity & Workspace  | Users, workspace membership, roles, tenant access                                     | Media workflows                |
| Account Connection    | OAuth lifecycle, provider credentials, connected accounts                             | Clip publishing business state |
| Source & Monitoring   | Creator subscriptions, source ingestion, live session observation                     | Rendered clip lifecycle        |
| Discovery             | Trends, topic signals, creator recommendations                                        | Publishing                     |
| Editorial             | Candidate review, clip intent, editorial decisions                                    | Physical file storage          |
| Media Production      | Render plans, render execution, clip versions, media validation                       | Destination publication state  |
| Distribution          | Distribution plans, destination jobs, scheduling, provider publication reconciliation | Source monitoring              |
| Automation            | Rules, limits, approval policy, autonomous action authorization                       | Worker execution details       |
| Rewards               | Reward campaign rules, eligibility, proof submission, reward status                   | Social publication itself      |
| Asset & Storage       | Asset metadata, ownership, references, retention, deletion                            | Editorial meaning of a clip    |
| Observability & Audit | Operational events, audit records, metrics                                            | Business decisions             |

### Context boundaries are enforced through contracts

- A context may read another context's published query model, but it must not write directly to another context's tables.
- Cross-context changes happen through application commands or domain/integration events.
- Shared packages should contain primitives and contracts, not a shared mutable domain model.
- Avoid a giant `CommonService`, generic repository that bypasses domain rules, or a single `VideoService` owning every workflow.

## 27.2 Aggregate roots and invariants

Aggregates are transaction boundaries. Keep them small; do not put an entire campaign, all clips, and all publication jobs into one aggregate.

### Workspace aggregate

Root: `Workspace`

Invariants:

- Workspace is active before new autonomous work is accepted.
- Membership and role changes are authorized.
- Workspace limits and kill-switch state are checked before automation actions.
- Every workspace-owned command is tenant-scoped.

### Source Subscription aggregate

Root: `SourceSubscription` (or `CreatorSubscription`)

Invariants:

- One workspace cannot create duplicate active subscriptions to the same normalized source unless explicitly allowed.
- Monitoring configuration and polling cursor are updated atomically.
- A disabled subscription cannot enqueue new monitoring work.
- Provider IDs are not assumed globally unique; scope them by provider/account.

### Live Session aggregate

Root: `LiveSession`

Invariants:

- A session has one authoritative lifecycle state.
- Only valid state transitions are accepted.
- Buffer references cannot be expired while a clip request still depends on them.
- Session identity must be deduplicated by provider + source + provider session identifier where available.

### Editorial Clip aggregate

Root: `Clip`

Invariants:

- A clip references one source and an approved/valid candidate or an explicit manual time range.
- Clip timing satisfies `startMs >= 0`, `endMs > startMs`, and source-duration bounds when duration is known.
- Editorial approval is distinct from render completion and publication.
- Rejected candidates cannot be silently converted into publishable clips.
- Clip metadata revisions are versioned or auditable.

### Media Version aggregate

Root: `ClipVersion` (or a `MediaProduction` aggregate)

Invariants:

- A version is immutable once marked `READY`; changes create a new version.
- A READY version must reference a validated asset with checksum, duration, dimensions, and codec metadata.
- A render request is uniquely identified by clip + render configuration revision + renderer version.
- Failed or partial outputs are never exposed as valid versions.

### Distribution aggregate

Root: `DistributionPlan`

Invariants:

- The plan identifies a source ClipVersion and a set of intended destinations.
- Each destination has its own metadata, schedule, policy, and publication status.
- A destination's successful publication is not rolled back because another destination failed.
- Editing a plan after jobs have started creates an explicit revision or amendment; it must not mutate the meaning of already executed jobs.

`PublishJob` is a separate destination-level lifecycle record. Do not aggregate every destination's network operation into one long-running database transaction.

### Automation Rule aggregate

Root: `AutomationRule`

Invariants:

- Rule is validated before activation.
- Autonomous actions are constrained by workspace and rule limits.
- Kill switch and permission checks are evaluated at execution time, not only when a job is enqueued.
- Rule revision is recorded on every action so later edits do not rewrite history.

### Asset aggregate

Root: `StoredAsset` or `AssetRecord`

Invariants:

- An asset has explicit ownership, provider, key, checksum, lifecycle state, and retention policy.
- An asset cannot be deleted while protected references or active leases exist.
- Deletion is a workflow, not a single database `DELETE`.
- External storage deletion and database state changes are reconciled because they cannot be committed atomically.

## 27.3 Domain services versus infrastructure services

Domain services should express business decisions:

- `CandidateEligibilityService`
- `ClipBoundaryPolicy`
- `DistributionPolicy`
- `AutomationAuthorizationPolicy`
- `RewardEligibilityService`
- `AssetRetentionPolicy`

Infrastructure services should execute technical work:

- FFmpeg runner
- Provider API client
- Object storage client
- Queue publisher
- OAuth token refresh client

Do not put business rules inside controllers, queue processors, or provider adapters.

## 27.4 Domain events and integration events

Examples of domain events:

- `SourceSubscriptionEnabled`
- `SourceItemDiscovered`
- `LiveSessionStarted`
- `HighlightCandidateCreated`
- `ClipApproved`
- `ClipVersionReady`
- `DistributionPlanCreated`
- `DestinationPublicationConfirmed`
- `AssetRetentionExpired`

Events should have:

- Event ID
- Event type and schema version
- Occurred-at timestamp
- Aggregate ID and aggregate version
- Workspace ID
- Correlation/trace ID
- Minimal payload

Do not use events as a substitute for querying current state. Events are facts; current state remains queryable from the owning context.

## 27.5 Context map

```
Identity & Workspace
       |
       v
Automation -----> Source & Monitoring -----> Discovery
   |                       |
   |                       v
   +------------------> Editorial
                           |
                           v
                    Media Production
                           |
                           v
                       Distribution -----> Account Connection
                           |
                           v
                         Rewards

All contexts -----> Asset & Storage
All contexts -----> Observability & Audit
```

The diagram is conceptual. Implement cross-context integration through explicit contracts and persisted events, not direct cross-module database writes.

---

# 28. Data-Intensive Application Design

ClipForge handles large media, asynchronous workflows, external APIs, expensive computation, and uncertain network outcomes. The design must account for data volume, consistency, availability, and operational failure.

## 28.1 Data ownership and consistency

- PostgreSQL is the authoritative store for business state.
- Redis/BullMQ is a delivery and coordination mechanism; a queue message is not proof that a business operation completed.
- Object storage is authoritative for binary object existence, while PostgreSQL owns the asset's logical lifecycle and references.
- Provider APIs are authoritative for external publication state.
- Reconciliation connects these separate sources of truth.

There is no single distributed transaction spanning PostgreSQL, Redis, object storage, AI providers, and social platforms. Design around this fact.

## 28.2 Transactional outbox

**Gap in the original design:** writing a business record and then enqueueing a job separately can lose work if the process crashes between the two operations.

Required pattern:

1. In one PostgreSQL transaction, update domain state and insert an `OutboxEvent`.
2. A publisher reads unpublished outbox rows.
3. It sends the event/job to BullMQ.
4. It marks the outbox row delivered.
5. Delivery may happen more than once; consumers must be idempotent.

Use an outbox for important transitions such as:

- Candidate approved → render requested
- Clip version ready → distribution jobs requested
- Publication confirmed → reward submission eligible
- Asset expired → cleanup requested

Do not require the outbox for every low-value cache refresh. Use it where losing the event would leave business state inconsistent.

## 28.3 Inbox/deduplication and idempotent consumers

Each consumer should persist a processed-message record or use a domain-level unique constraint.

Example uniqueness:

- Ingest: `(provider, providerAccountId, providerContentId)`
- Candidate: `(sourceId, analysisRunId, startMs, endMs, candidateAlgorithmVersion)` where exact boundaries are normalized
- Render: `(clipId, renderConfigHash, rendererVersion)`
- Publish: `(distributionPlanId, destinationId, planRevision)`
- Reward submission: `(rewardCampaignId, providerPublicationId, submissionRevision)`

A duplicate message must return the existing result or safely resume—not create a second operation.

## 28.4 External publishing: at-least-once, not exactly-once

Exactly-once publication cannot be guaranteed across an external platform unless the platform provides a strong idempotency contract.

Required protocol:

1. Persist `PublishJob` as `PREPARED`.
2. Persist provider upload/session ID when available.
3. Mark `SUBMITTING` before the external call.
4. Store confirmed provider publication ID and response.
5. If the worker crashes or times out after submission, mark `UNKNOWN_PROVIDER_STATE`.
6. Query provider status or reconcile using the upload/session ID before retrying.
7. Never blindly retry an unknown result.

Use a unique destination job per publication intent. A new intentional repost must be a new intent/revision, not a retry.

## 28.5 Data flow and media movement

Do not move large video files through:

- NestJS request memory
- Redis job payloads
- PostgreSQL bytea
- SSE/WebSocket messages

Use direct/resumable upload to storage where supported, then pass asset IDs and signed/authorized references to workers.

Media processing should:

- Stream or seek files rather than loading full files into RAM.
- Use bounded local scratch space.
- Record checksums and metadata.
- Use temporary object keys and atomic/finalization steps.
- Verify output before promoting it to a READY asset.

## 28.6 Asset lifecycle and reference safety

A single `expiresAt` field is insufficient for safe deletion.

Add:

- `AssetReference` or equivalent reference table
- `AssetLease` for active worker/upload usage
- `AssetLifecycleState`: `ACTIVE`, `EXPIRING`, `DELETE_PENDING`, `DELETED`, `DELETE_FAILED`
- `retentionPolicyId`
- `deletionRequestedAt`
- `deletedAt`
- `checksum`
- `storageVersion` or provider generation when available

Deletion protocol:

1. Mark `EXPIRING`.
2. Prevent new references unless retention is renewed.
3. Check references and active leases.
4. Wait for leases to expire or be released.
5. Delete provider object.
6. Confirm deletion/reconcile.
7. Mark `DELETED`.

Use a grace period for recently published or recently edited assets. Cleanup must be restartable and idempotent.

## 28.7 Database schema and indexing

Create indexes from actual query patterns, not by indexing every field.

Initial candidates:

- Workspace + created time for dashboard lists
- Workspace + status + updated time for job queues/status views
- Provider + provider content ID for source deduplication
- Creator subscription + next poll time for scheduler
- Publish destination + status + scheduled time
- Asset lifecycle state + expiration time
- Clip + version number
- Unique idempotency keys

Requirements:

- Use foreign keys where practical.
- Use database constraints for invariant enforcement that must survive concurrent requests.
- Use optimistic concurrency (`version` column) for mutable aggregates.
- Use pagination with stable ordering and cursor pagination for large datasets.
- Avoid unbounded `findMany`/offset pagination for high-volume event and job tables.
- Inspect query plans before adding complexity.

## 28.8 Concurrency and leases

Multiple workers may claim the same logical work.

Use:

- Database uniqueness constraints
- Queue-level concurrency limits
- Per-provider rate limiters
- Lease/claim fields for long-running jobs where appropriate
- Lease expiry and recovery
- Fencing token or monotonically increasing attempt/version when stale workers could overwrite newer results

A worker that lost its lease must not finalize a result over a newer worker's output.

## 28.9 Backpressure and resource scheduling

Queues must not grow without control.

Add:

- Per-workspace quotas
- Per-provider concurrency and rate limits
- Maximum queued media bytes
- Maximum local scratch usage
- Maximum live sessions per agent
- Job priorities and aging
- Admission control when storage, RAM, or provider quota is exhausted

Do not accept unlimited live sessions or render jobs just because the queue can store them.

## 28.10 Live-stream data and time alignment

Live chat and media are separate streams with clock drift and late arrival.

Store:

- Provider event timestamp
- Ingestion timestamp
- Stream/session ID
- Time offset or synchronization metadata
- Message/event ID for deduplication

Use event time for highlight correlation and ingestion time for operational lag. Define a bounded lateness window before finalizing chat-spike candidates. Late messages may update candidate confidence but should not silently rewrite already published clips.

## 28.11 AI analysis reproducibility and cost control

AI output is nondeterministic and provider/model versions change.

Persist an `AnalysisRun` with:

- Source asset/version
- Pipeline version
- Model/provider/version
- Prompt/template version
- Sampling configuration
- Input/output token or cost metadata where available
- Started/completed timestamps
- Status and error
- Output schema version

Cache or reuse results only when the input and pipeline configuration match. A model upgrade should create a new analysis run, not overwrite the old result.

Use staged analysis and budgets:

- Cheap metadata/audio heuristics first
- Sparse visual sampling
- LLM evaluation only on candidates
- Workspace/provider cost limits
- Timeouts and cancellation

## 28.12 Schema and event evolution

- Version event schemas.
- Keep backward-compatible consumers during rollout.
- Do not rename/remove event fields without migration strategy.
- Use expand-migrate-contract for database changes.
- Prisma migrations must be reviewed and committed.
- Never use destructive schema introspection or `db pull` as a substitute for controlled migrations in production.
- Include migration tests and rollback/forward-fix plans.

## 28.13 Observability and operational targets

Track:

- Queue lag and oldest message age
- End-to-end time from source discovery to candidate
- Candidate-to-render duration
- Render success and failure rates
- Publication confirmation latency
- Unknown publication state count
- Storage bytes by lifecycle state
- Cleanup backlog and deletion failures
- Provider rate-limit and quota events
- AI cost per source hour / per accepted clip
- Local-agent resource saturation

Define service-level objectives after baseline measurements. Do not invent precise SLOs before traffic and provider behavior are known.

---

# 29. Architecture Gap Analysis — Changes Required Before Production

The original specification describes components, but the following gaps must be closed before reliable autonomous operation.

| Priority | Gap                                              | Why it matters                                                 | Required change                                                               |
| -------- | ------------------------------------------------ | -------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| P0       | No explicit bounded contexts/ownership           | Modules can become tightly coupled CRUD layers                 | Adopt Section 27 context map and ownership rules                              |
| P0       | No transactional outbox                          | State can commit while job enqueue is lost                     | Add outbox for critical domain transitions                                    |
| P0       | External publish uncertainty                     | Timeout may occur after platform accepted the post             | Add `UNKNOWN_PROVIDER_STATE` and reconciliation protocol                      |
| P0       | Asset deletion based mainly on expiry            | Could delete media during upload/render or while referenced    | Add references, leases, lifecycle states, deletion workflow                   |
| P0       | Rights provenance not modeled deeply             | Automation could clip/publish unauthorized media               | Store authorization source, scope, evidence, expiry, and allowed operations   |
| P0       | Autonomous policy only broadly described         | Rule can become unsafe if limits checked only at enqueue       | Re-check permissions, limits, kill switch, and rights at execution time       |
| P1       | Aggregate boundaries missing                     | Large transactions and domain leakage likely                   | Define roots/invariants and keep aggregates small                             |
| P1       | Analysis output not versioned                    | Model changes can cause irreproducible clips and costly reruns | Add AnalysisRun, model/prompt/pipeline versions                               |
| P1       | No provider capability registry                  | UI/worker may assume unsupported APIs                          | Add capability discovery/configuration per account/provider                   |
| P1       | Queue delivery semantics underspecified          | Duplicate messages and worker crashes are normal               | Add inbox/idempotency, retries, leases, and reconciliation                    |
| P1       | Live chat/media time alignment missing           | Hot moments can be clipped at wrong timestamps                 | Store event time, ingestion time, offsets, and lateness policy                |
| P1       | Storage quota/backpressure incomplete            | Temporary assets and queues can exhaust disk/R2                | Add admission control and per-workspace quotas                                |
| P1       | Multi-destination plan revision behavior unclear | Editing while jobs run can change what was intended            | Immutable plan revisions or explicit amendments                               |
| P1       | Database indexing/query strategy incomplete      | Dashboard and polling queries can degrade at scale             | Add query-driven indexes, cursor pagination, query-plan review                |
| P1       | Event schema evolution absent                    | Deployments can break queued events                            | Version contracts and use expand-migrate-contract                             |
| P2       | Analytics model unspecified                      | Operational metrics and product analytics may become mixed     | Separate operational metrics from business analytics/read models              |
| P2       | Backup/restore and disaster recovery absent      | PostgreSQL/Redis/object state can diverge after incident       | Define DB backups, restore drills, Redis recovery, object reconciliation      |
| P2       | Local-agent job ownership/fencing absent         | Old agent task may upload stale output                         | Use lease, attempt ID, fencing/version checks                                 |
| P2       | Cost budget and quota enforcement absent         | AI and cloud processing can create surprise bills              | Add provider/workspace budgets and hard/soft limits                           |
| P2       | User deletion/data export policy absent          | Multi-tenant product needs lifecycle compliance                | Define workspace/account deletion, export, retention, and provider revocation |

## 29.1 Corrections to earlier architectural assumptions

1. **BullMQ is not the source of truth.** PostgreSQL owns business state. Redis persistence helps queue recovery but does not replace the outbox or reconciliation.
2. **A `PublishJob` is not proof of publication.** Only provider-confirmed state or a reconciled result is.
3. **A storage object is not safe to delete just because `expiresAt` passed.** References and leases must be checked.
4. **A modular monolith is the initial deployment, not a license for cross-module table writes.** Enforce context ownership from the beginning.
5. **One worker per named capability is not necessarily one deployed service per capability.** Start with a small number of worker processes consuming separate queues; split only when resource isolation or scaling requires it.
6. **“Exactly once” is an application-level goal, not a transport guarantee.** Use at-least-once delivery plus idempotent processing and reconciliation.
7. **AI scores are not ground truth.** Keep evidence, confidence, version, and human feedback.
8. **Free storage/compute is not a dependable production strategy.** Free tiers can change and always-on processing has real cost.

## 29.2 Recommended first implementation sequence

Do not implement trend discovery, live clipping, reward automation, and autonomous publishing simultaneously.

Build in this order:

1. Workspace + identity + authorization
2. Asset ingestion + rights/provenance
3. Outbox + queue + job state + idempotency
4. Manual clip/candidate workflow
5. Versioned render pipeline
6. Multi-destination distribution with reconciliation
7. Asset references/leases/cleanup
8. Assisted automation
9. Creator monitoring and discovery
10. Live clipping
11. Reward integrations
12. Autonomous publishing after policy and reliability tests pass

The first production-quality vertical slice should prove failure recovery—not merely the happy path:

```
Upload authorized source
  -> persist source and outbox event
  -> analyze with versioned pipeline
  -> approve candidate
  -> render immutable ClipVersion
  -> create a revisioned DistributionPlan
  -> publish independently to two destinations
  -> simulate worker crash after provider acceptance
  -> reconcile without duplicate publication
  -> cleanup temporary assets only after references/leases are released
```

## 30. Agent execution contract

When working from this document, the coding agent must:

- Treat Sections 1–26 as product and initial architecture requirements.
- Treat Sections 27–29 as required domain/data reliability design.
- Identify which bounded context owns each new entity, command, event, and query.
- State the invariant before implementing a domain operation.
- Use an outbox for critical database-to-queue transitions.
- Design every external side effect for uncertain outcomes and reconciliation.
- Add database constraints for concurrency-sensitive invariants.
- Keep media binary data out of database rows and queue messages.
- Keep external provider adapters isolated and capability-driven.
- Add tests for duplicate delivery, worker crash, timeout-after-success, expired lease, and cleanup with active references.
- Do not implement autonomous actions until the kill switch, rights checks, limits, audit, and reconciliation are working.
- Update this document and an ADR when an architectura
---

# 31. Architecture Review Addendum — Implementation Decisions

> This addendum extends Sections 1–30. It does not discard the original product vision, stack, constraints, or roadmap. Where this addendum makes a reliability requirement more precise, implement the more precise requirement. It records recommended solutions, not a claim that every provider offers identical capabilities.

## 31.1 Architectural thesis

ClipForge is not merely an AI clip generator followed by an upload queue. It is a **rights-aware media workflow and multi-destination distribution system**.

The durable workflow is:

```text
Authorized source
  -> Source identity and provenance
  -> Analysis run and evidence
  -> Editorial decision
  -> Immutable clip/render version
  -> Versioned distribution plan
  -> Independent destination publication
  -> Provider-confirmed or reconciled outcome
  -> Analytics snapshot / reward eligibility
  -> Reference-safe retention and cleanup
```

Keep the initial deployment a **modular monolith plus a small number of worker processes**. Boundaries are logical and enforced in code; they do not require a fleet of microservices.

## 31.2 Industry patterns and their application

The following are established patterns documented in media workflow/MAM systems, cloud VOD pipelines, and data-intensive/distributed systems. Apply them pragmatically:

| Industry pattern | Common purpose | ClipForge application |
|---|---|---|
| Media Asset Management (MAM) | Stable asset identity, metadata, relationships, versions, lifecycle | Model source assets, segments, editorial clips, renditions, publication references, and retention explicitly |
| Mezzanine/master + derived renditions | Preserve a high-quality source/master; create delivery-specific outputs | Keep an editorial master or reproducible render source; create immutable destination renditions from render profiles |
| Workflow orchestration/state machine | Coordinate ingest, processing, QC, publishing, and recovery | Persist workflow state in PostgreSQL; use BullMQ for execution delivery; make stages resumable |
| Transactional outbox | Avoid losing work between a database commit and queue publication | Commit domain change and outbox event in one PostgreSQL transaction; relay at least once |
| Idempotent consumers + reconciliation | Handle duplicate delivery and uncertain external side effects | Unique constraints, operation keys, provider IDs, UNKNOWN state, and provider reconciliation |
| Capability-driven adapters | Handle differences between APIs, accounts, formats, and permissions | Store per-account/provider capability snapshots and revalidate before external actions |
| Object lifecycle + reference management | Control storage cost without deleting active/valuable media | Asset references, retention policies, leases, and safe deletion workflow |
| Operational analytics snapshots | Separate provider metrics and reporting from transactional workflow state | Persist timestamped, source-defined analytics observations; do not overwrite raw facts |

These patterns are documented in the sources listed in Section 42. The exact entity names and implementation below are ClipForge recommendations, not standards mandated by those sources.

## 31.3 Revised domain lifecycle and content identity

The current model has `SourceVideo`, `HighlightCandidate`, `Clip`, and `ClipVersion`. Preserve these where practical, but make identity and lineage explicit.

Recommended relationships:

```text
SourceAsset
  └── SourceSegment (optional normalized segment identity)
        └── HighlightCandidate (analysis-specific evidence; may be many)
              └── EditorialClip (stable editorial intent)
                    ├── ClipVersion (immutable rendered version)
                    │     └── DistributionAsset / Rendition (destination/profile output)
                    └── DistributionPlan (versioned intent)
                          └── DestinationPublication (one destination's lifecycle)
```

Terminology can map to existing entities; do not create duplicate tables just to match these names. Add the minimum fields and relations needed to preserve identity, provenance, and revisions.

### Identity rules

- Internal IDs are stable UUIDs; provider IDs are scoped by provider and account where appropriate.
- Ingest deduplication key: provider + connected account/source + provider content ID. For uploaded files, use workspace + checksum + import identity, while allowing intentional duplicate imports.
- A candidate is an analysis result, not the canonical identity of a clip. Record analysis model/pipeline version, evidence, normalized boundaries, and source reference.
- A clip's editorial identity survives re-rendering. A rendered file is a `ClipVersion`/rendition, not the clip itself.
- Perceptual hashes, transcript similarity, and visual similarity are **signals for duplicate detection**, not proof of identity. Store match score and evidence; allow human resolution.
- Preserve source start/end offsets and any timeline/timebase mapping. Do not assume live chat, VOD, and native clips use identical clocks.

## 31.4 Versioning and immutability

Treat approved outputs and external publication history as immutable facts.

- A `ClipVersion` is immutable after READY. Changes to crop, subtitle text/style, audio, render profile, or source boundaries create a new version.
- A `DistributionPlan` has a monotonically increasing revision. Editing destinations, schedule, metadata, or target version creates a new revision or explicit amendment.
- A scheduled publication records the plan revision it was created from.
- A worker must reject stale work if its expected revision no longer matches the current authorized revision, unless the operation has already crossed an external side-effect boundary and must be reconciled.
- Published media is not silently replaced when the editorial clip changes. Create a new publication/update operation only if the destination API supports it and the user/policy explicitly permits it.
- Store render configuration, renderer version, source asset checksums, subtitle revision, profile, and output checksum with each render.

## 31.5 Distribution is a lifecycle, not a queue job

`PublishJob` can remain the execution/job record, but it must not be the business aggregate or evidence of publication.

Recommended concepts:

- `DistributionPlan`: intent to distribute a specific approved clip/version to one or more destinations.
- `DistributionPlanRevision`: immutable configuration snapshot (destinations, schedule, metadata, policy, version references).
- `DestinationPublication`: destination-specific state and provider identity.
- `PublicationAttempt`: an individual network/execution attempt with timestamps, request correlation, response classification, and outcome.
- `PublicationEvidence`: provider response, post ID/URL, status lookup result, or user-confirmed evidence.

Each destination proceeds independently. A successful destination remains successful when another destination fails. Retry only the failed or unresolved destination after reconciliation.

### Publication state model

Use explicit states, adapting the original Section 14 states:

```text
DRAFT -> VALIDATING -> READY -> SCHEDULED -> UPLOADING -> PUBLISHING
                                                     -> CONFIRMED
                                                     -> FAILED_RETRYABLE
                                                     -> FAILED_PERMANENT
                                                     -> AUTH_REQUIRED
                                                     -> QUOTA_BLOCKED
                                                     -> POLICY_REJECTED
                                                     -> UNKNOWN_PROVIDER_STATE
                                                     -> CANCELLED (only before irreversible side effect)
```

`PUBLISHED` should mean provider-confirmed or reconciled publication, not merely that an upload request returned without an error.

### Unknown outcome protocol

If a provider may have accepted a request but the worker timed out/crashed before recording the response:

1. Mark the attempt `UNKNOWN_PROVIDER_STATE`.
2. Persist known upload session IDs, provider request IDs, destination/account, idempotency key, and request time.
3. Query provider status or search for the publication using supported identifiers.
4. Reconcile to confirmed, failed, or still-unknown.
5. Retry only when evidence makes duplication acceptably unlikely or the provider supports a documented idempotency/resume contract.
6. If no reliable API exists, surface an actionable manual reconciliation step. Never claim exactly-once delivery.

## 31.6 Transactional outbox and queue authority

PostgreSQL is the business source of truth. BullMQ/Redis schedules and executes work; it is not the authoritative record of what happened.

For important transitions:

```text
PostgreSQL transaction:
  update aggregate state/version
  insert OutboxEvent with event ID + schema version
commit

Outbox relay:
  publish job/event to BullMQ
  mark event delivered

Worker:
  validate event + expected aggregate version
  perform idempotent operation
  persist result + follow-up outbox event
```

- Delivery is at-least-once. Consumers must be idempotent.
- Use an inbox/processed-event record where domain uniqueness alone is insufficient.
- Do not put media bytes, access tokens, or large transcripts in queue payloads; pass internal IDs and asset references.
- Add unique database constraints for concurrency-sensitive invariants. Application-level “check then insert” is not enough.
- BullMQ retry/backoff is an execution convenience; persist business retry timing/status in PostgreSQL for recovery and visibility.

## 31.7 Scheduler and persistent scheduling

Do not rely only on Redis delayed jobs for long-term scheduling.

- Store `scheduledAt`, timezone, schedule revision, status, and next eligible execution in PostgreSQL.
- A lightweight scheduler claims due records with concurrency-safe locking/claim semantics and enqueues execution.
- Use a lease/claim expiry so a crashed scheduler cannot permanently strand a plan.
- The worker validates workspace status, kill switch, rights, policy, destination connection, capability snapshot age, and plan revision immediately before the external side effect.
- Respect provider `Retry-After`, account quotas, destination rate limits, and bounded exponential backoff with jitter.
- Repeated scheduler scans must not create duplicate publication operations.

## 31.8 Provider capability registry

Provider adapter existence does not imply every connected account can perform every operation.

Persist a capability snapshot per provider/account (and API version where relevant), including:

- Supported operations (discover, media access, live status, chat, native clip, upload, publish, update/delete, status lookup)
- Allowed media types, aspect ratios, durations, and upload constraints where documented
- Account eligibility/type and required authorization scopes
- Quotas/rate limits and observed reset information when available
- API version, check timestamp, expiry/staleness, and evidence/source
- Capability state: supported, unsupported, unknown, temporarily unavailable

Use capabilities to drive UI and preflight validation. Refresh on connection, scheduled checks, provider error, and before high-risk actions when the snapshot is stale. Never convert an unknown capability into “supported.”

## 31.9 Distribution policy and autonomy governance

Separate **automation rules** (what workflow to trigger) from **distribution policy** (what external actions are permitted).

Policy should be workspace- and destination-scoped, versioned, auditable, and evaluated at execution time. Include:

- Assisted vs autonomous mode
- Allowed source/rights classes
- Allowed channels/destinations
- Approved content/campaign scope
- Required review level
- Max clips/posts per day/week and per source
- Spend, compute, and storage budgets
- Quiet hours/timezone
- Minimum confidence/quality/QC thresholds
- Account eligibility and capability requirements
- Kill-switch state and policy revision

For autonomous publishing, require all gates: valid rights evidence, valid source/destination authorization, explicit enabled policy, within limits, approved/eligible content, QC passed, current capability, and kill switch inactive. Re-check immediately before publication.

## 31.10 Rights and provenance as first-class domain data

A `RightsRecord` must be more than a boolean.

Record, where applicable:

- Source owner/provider and source URL/provider ID
- Authorization basis (user-owned, licensed, platform-permitted, direct upload, etc.)
- Evidence reference or user attestation
- Permitted operations (analyze, clip, render, publish, monetize, submit to rewards)
- Territory, platform, expiry, and attribution requirements if applicable
- Recorded-by, recorded-at, and verification status
- Revocation/expiry state

Rights checks should block the relevant operation, not necessarily delete the source metadata. No scraping, DRM bypass, private-content access, or anti-bot circumvention.

## 31.11 Media master, destination renditions, and QC

Preserve an editorially approved master/source recipe and produce destination-specific renditions as immutable assets.

A render record should include:

- Source asset/version and exact segment boundaries
- Render profile ID + profile revision
- Renderer/FFmpeg version and relevant build/config
- Crop strategy and keyframes
- Subtitle transcript/revision/style
- Audio settings
- Output checksum, size, codec, duration, dimensions, frame rate
- Render status, logs, and validation results

### Destination-aware quality control

QC should be a persisted result, not a transient log. Separate:

1. **Technical QC:** container/codec, dimensions, duration, stream presence, file integrity, audio levels, frame-rate/encoding constraints.
2. **Editorial QC:** complete context, cut boundaries, subtitle accuracy, crop correctness, readable safe areas, no unintended blank/frozen frames.
3. **Policy QC:** rights, content restrictions, destination rules, metadata completeness, required disclosure/attribution.
4. **Destination preflight:** account capabilities, supported format, metadata limits, and upload constraints.

A failed QC result blocks READY/publishing unless an authorized user overrides with an audit record.

## 31.12 Asset references, leases, and safe cleanup

`StoredAsset` should distinguish logical asset state from physical object state.

Suggested fields/relations:

- Asset ID, workspace/owner, storage provider, object key, checksum, size, MIME, kind
- Lifecycle state: ACTIVE, RETENTION_PENDING, DELETE_PENDING, DELETED, DELETE_FAILED
- Retention policy/revision and `expiresAt`
- References from source, clip version, distribution, publication, reward evidence, or user export
- Active processing/upload leases with owner, expiry, and heartbeat
- Created/last-verified/deleted timestamps

Cleanup rules:

- Expiry makes an asset eligible; it does not prove it is safe to delete.
- Check references, active leases, pending uploads, scheduled publications, and user retention choices.
- Mark deletion intent, delete from provider, verify result, then mark deleted.
- Never automatically delete user-owned originals in Drive.
- Reconcile missing objects and orphaned objects separately; do not silently rewrite metadata to hide inconsistency.
- Use bounded cleanup batches and provider rate limits.

## 31.13 Analytics and feedback loop

Analytics are a separate read/measurement context, not the source of truth for publication workflow.

- Store provider metric observations as append-only snapshots with `observedAt`, provider, account, publication ID, metric name, value, unit, and metric-definition/version where known.
- Preserve provider-defined windows and definitions. Do not compare raw views/engagement across platforms as if they mean the same thing.
- Keep operational metrics (queue latency, render duration, API errors) separate from content performance analytics.
- Build optimization only after enough reliable feedback exists. AI scores are hypotheses; retain evidence, model/pipeline version, and human feedback.
- Do not allow analytics optimization to bypass rights, policy, destination constraints, or approval requirements.

## 31.14 Metadata provenance and revisions

Title, description, hashtags, disclosure, and destination-specific fields may differ by destination.

- Store a shared editorial metadata draft and destination-specific metadata revisions.
- Track provenance: user-written, AI-suggested, campaign template, or provider-generated.
- Store the prompt/model/template version for AI-generated metadata when useful for audit/reproduction.
- Validate character limits and required fields against current provider capability/API rules.
- Editing metadata after publication must not mutate the historical request/evidence. It creates a new revision and only triggers an update if the provider supports it and the user authorizes it.

## 31.15 Cloud and local media execution policy

The local PC is a constrained execution node, not a required always-on server.

- Discovery, persistent scheduling, account management, and publishing can run in the cloud where configured.
- Local rendering runs only while the local agent is online and healthy.
- Cloud render fallback is an explicit policy requiring a configured provider, budget, and user authorization. Never silently incur cloud cost.
- Job routing should consider capability, available RAM/CPU/disk, queue age, estimated duration, source accessibility, and budget.
- Enforce a single local render initially on the 8 GB machine; use measured resource telemetry to tune.
- Pause/defer rather than crash or overload when resource thresholds are exceeded.
- Store worker heartbeats and leases; a stale local agent must not retain work indefinitely.

## 31.16 Cost and quota controls

Introduce workspace/provider budgets before autonomous scale:

- AI tokens/requests and model cost estimates
- Transcription minutes
- Render CPU time or cloud worker cost
- Storage GB-days and operation counts
- Provider API quota/rate-limit state
- Reward submission limits

Support hard stops and soft warnings. Every fallback provider/model/worker must be explicit in configuration and audit logs. Do not promise free or unlimited processing. Re-verify current prices and quotas before production; provider pricing can change.

## 32. Open Decisions — Decision Register

The original Section 26 questions remain open until the user or verified provider documentation resolves them. Track each with owner, status, evidence, and decision date.

| ID | Decision | Required resolution / implementation approach |
|---|---|---|
| D-01 | YouTube/Instagram publishing scopes and account eligibility | Verify official docs and connected account eligibility; store scopes/capabilities; do not assume all accounts qualify |
| D-02 | Twitch/Kick live media and chat access | Verify each API/terms path; capability-gate native clips, stream access, VOD, and chat independently |
| D-03 | Google Drive and R2 cost/quota | Recheck current pricing, limits, rate quotas, and free tiers before deployment; configure budgets |
| D-04 | Reward platform API and terms | Provider-by-provider research; use official API or permitted workflow only; no CAPTCHA/anti-bot bypass |
| D-05 | Cloud media worker budget/fallback | User-approved hard budget, allowed region/provider, fallback on/off; no implicit paid fallback |
| D-06 | Generated clip retention | User/workspace configurable policy; defaults remain provisional; references override expiry |
| D-07 | Autonomous channels | Explicit destination allowlist and policy; default assisted/no autonomous publishing |
| D-08 | Trend discovery region/language | Workspace preferences, source support, user-editable configuration |
| D-09 | Single-user vs multi-tenant launch | Product decision; schema and authorization should remain workspace-aware as specified |
| D-10 | Duplicate/repost handling | Define whether reposts are blocked, flagged, or allowed per campaign/destination; similarity is evidence, not absolute identity |
| D-11 | Editing a clip after scheduling/publishing | Use immutable versions and plan revisions; define update/replacement policy per destination |
| D-12 | Publication uncertainty | Provider-specific reconciliation strategy; manual action when API cannot establish outcome |
| D-13 | Partial multi-destination failure | Independent destination states; preserve success and retry only failed/unknown destinations |
| D-14 | Schedule amendments/cancellation | Define cancellation cutoff before irreversible side effects; stale revision check at execution |
| D-15 | Capability refresh cadence | Provider-specific TTL and refresh triggers; stale capability blocks or revalidates risky actions |
| D-16 | Rights evidence requirements | User attestation vs document/link proof by source type; default block when required evidence is missing |
| D-17 | Analytics and optimization | Initial metrics, provider windows, privacy/retention, and minimum data before automated optimization |
| D-18 | Operational limits | Workspace CPU/AI/storage/API quotas and warning/hard-stop behavior |

Do not fabricate answers for unresolved decisions. Implement configurable defaults only where they are safe and reversible; label them as provisional.

## 33. Recommended Implementation Sequence — Revised

Do not build trend discovery, live clipping, reward automation, and autonomous publishing in parallel. Prioritize the failure-safe core.

### Stage 0 — Repository assessment

- Inspect existing repository, schema, modules, jobs, adapters, and tests.
- Map existing implementation to bounded contexts and this spec.
- Identify reusable code, migration risk, and missing invariants.
- Produce a short plan with files, tests, and rollback/migration notes.

### Stage 1 — Durable foundation

- Workspace authorization and rights/provenance records
- Asset identity and lifecycle/reference model
- Job status and outbox
- Idempotency constraints/inbox
- Worker leases/heartbeats and structured errors
- Audit events and correlation IDs

### Stage 2 — Editorial-to-render vertical slice

- Authorized source ingest
- Versioned analysis run and candidate evidence
- Human candidate selection/editing
- Editorial clip identity
- Immutable ClipVersion and render config hash
- Technical/editorial QC
- Preview and asset reference management

### Stage 3 — Distribution reliability

- Versioned DistributionPlan
- Per-destination publication lifecycle
- Provider capability registry
- Destination metadata revisions
- OAuth/account validation and preflight
- Resumable upload where supported
- UNKNOWN_PROVIDER_STATE + reconciliation
- Scheduled execution from PostgreSQL
- Outbox-driven enqueue

### Stage 4 — Storage, retention, and resource controls

- References and leases
- Safe deletion state machine
- Local agent resource-aware queueing
- Cloud fallback budget/policy
- Storage and processing quotas

### Stage 5 — Assisted automation

- Versioned automation rules and separate distribution policy
- Approval queue
- Workspace kill switch
- Audit/limits and execution-time checks

### Stage 6 — Discovery and live workflows

- Trend/creator normalization and freshness
- Source adapter capability checks
- Live session identity, clock alignment, authorized buffer/native clipping
- Bounded concurrency and local decoder limits

### Stage 7 — Rewards and analytics

- Reward eligibility and evidence lifecycle
- Supported reward adapters
- Append-only provider analytics snapshots
- Feedback and optimization only after metrics are reliable

### Stage 8 — Autonomous publishing

Enable only after the acceptance and failure tests in Section 34 pass, with user-configured channel allowlist, rights, budgets, policy, and kill switch.

## 34. Production Readiness and Failure-Test Matrix

Tests must exercise the real state machine and persistence behavior, not only mocked happy-path functions.

| Failure/invariant | Expected behavior |
|---|---|
| DB commits but queue enqueue fails | Outbox relay eventually enqueues; no lost workflow |
| Outbox event delivered twice | Idempotent consumer; one logical operation |
| Worker crashes before provider call | Lease expires; safe retry |
| Provider accepts upload, worker crashes before DB update | State becomes/reconciles from UNKNOWN; no blind duplicate |
| One destination succeeds, another fails | Successful publication remains confirmed; only failed destination retries |
| Clip edited after scheduling | New revision/version; stale job rejected before external side effect |
| Policy or kill switch changes during queue wait | Execution-time policy check blocks action |
| OAuth revoked or scope missing | AUTH_REQUIRED/actionable; no infinite retry |
| Provider capability changes | Preflight failure or refresh; unsupported action not attempted |
| Provider rate limit/429 | Honor Retry-After; bounded backoff; quota state visible |
| Cleanup runs while publication references asset | Asset retained; deletion blocked by reference/lease |
| Object deletion succeeds but DB update fails | Reconciliation repairs state; operation idempotent |
| Storage object disappears unexpectedly | Mark discrepancy and alert/reconcile; don't silently claim READY |
| Duplicate source/repost discovered | Dedup/flag based on identity evidence and configured policy |
| Local agent disconnects during render | Lease expires; partial output not READY; resumable/restart safely |
| Local RAM/disk threshold exceeded | Pause/defer work; system remains responsive |
| Reward submission receives uncertain response | Reconcile submission before retry |
| Analytics provider changes metric/window | Preserve metric definition and observation timestamps |

## 35. Definition of Done for an Implementation Task

The coding agent must not mark a task complete solely because code compiles.

For each task:

1. State the invariant/business rule being implemented.
2. Identify owning bounded context and changed contracts/entities.
3. Inspect existing patterns and reuse them where sound.
4. Add migration and rollback considerations for schema changes.
5. Implement runtime validation at external boundaries.
6. Add unit tests for domain transitions and edge cases.
7. Add integration tests for DB constraints, outbox, queue, and provider boundary as relevant.
8. Add failure/retry/idempotency tests for side effects.
9. Add structured logging/metrics without secrets or unnecessary personal media data.
10. Update API/UI states and user-action messages where behavior changes.
11. Update this spec/ADR only when a decision or invariant changes.
12. Report files changed, tests run, assumptions, unresolved risks, and next dependency.

## 36. AI Coding Agent Execution Prompt

Use the following operating contract when handing this document to an implementation agent:

> You are implementing ClipForge Factory from this specification. First inspect the repository and the current implementation; do not assume the document describes code that already exists. Produce a gap report and a staged implementation plan before editing. Preserve working code and migrations unless a concrete defect requires change. Implement one vertical slice at a time, following the bounded-context ownership and domain invariants. PostgreSQL is business truth; BullMQ is execution coordination. Use outbox + idempotent consumers for critical transitions. Model external publishing as destination-specific, versioned, and reconcilable. Never claim exactly-once publication. Do not invent provider capabilities, permissions, quotas, or pricing; verify official current documentation and record evidence. Treat rights, authorization, capability, policy, budgets, QC, and kill-switch checks as mandatory before autonomous side effects. Do not silently incur cloud costs or delete user originals. Keep the 8 GB local machine resource-aware. Do not add microservices, Kafka, Kubernetes, or a new workflow engine unless an observed requirement justifies it. For each implementation, state the invariant, context owner, plan, files, tests, and risks. Stop and ask for a decision when an unresolved user choice materially affects safety, cost, rights, or irreversible behavior.

## 37. Architectural Anti-Patterns to Avoid

- Treating a queue job as the business record or publication proof.
- Modeling every workflow as a generic `status` string with no transition rules.
- Updating published media in place without version/evidence history.
- Using a single shared `Video`/`Media` service to own source, editing, storage, publishing, and rewards.
- Direct cross-context table writes.
- Blind retry after a timeout on an external side effect.
- Deleting objects solely because `expiresAt` is in the past.
- Assuming all provider accounts have the same API capabilities.
- Treating an AI score or perceptual hash as ground truth.
- Silently switching to a paid provider or cloud worker.
- Starting unlimited FFmpeg jobs or loading media entirely into memory.
- Prematurely adopting microservices, Kafka, Kubernetes, or Temporal without demonstrated workflow/scale needs.
- Claiming a platform upload is published before provider confirmation/reconciliation.

## 38. Decision Principles for Future Architecture Changes

When evaluating a proposed change, answer:

1. Which business invariant or measurable bottleneck does it solve?
2. Which bounded context owns it?
3. What is the authoritative source of truth?
4. What happens if the process crashes at each boundary?
5. Is the operation idempotent or reconcilable?
6. What data is immutable/versioned, and what is mutable configuration?
7. What is the resource/cost impact on the low-RAM local environment and cloud budget?
8. Does it add provider coupling or make replacement easier?
9. What operational burden does it introduce?
10. Can the simpler modular-monolith solution satisfy the requirement?

Prefer the simplest design that satisfies correctness, recoverability, observability, and resource constraints.

## 39. Provider Verification Checklist

Before implementing or changing a provider adapter, record:

- Official API documentation URL and date checked
- Supported account types/regions
- OAuth scopes and approval/review requirements
- Exact operations and media types supported
- Upload size, duration, format, metadata, and rate limits
- Resumable upload/idempotency/status lookup behavior
- Webhooks/events and signature verification support
- Terms/permissions relevant to source access, clipping, publishing, and rewards
- Known unsupported actions and graceful UI behavior
- Capability test and refresh strategy

Provider details are time-sensitive. Do not copy old quotas/pricing into code as permanent constants.

## 40. Initial Technical Decisions (ADRs to create)

Create concise ADRs for:

- ADR-001: Modular monolith and bounded contexts
- ADR-002: PostgreSQL as business source of truth; BullMQ as execution queue
- ADR-003: Transactional outbox and idempotent processing
- ADR-004: Asset identity, lineage, immutable renditions, and retention
- ADR-005: Distribution plan revisions and destination publication lifecycle
- ADR-006: Provider capability registry and adapter contracts
- ADR-007: Local-first constrained media execution and explicit cloud fallback
- ADR-008: Rights/provenance and autonomous action policy
- ADR-009: Analytics observations and metric semantics

ADRs should capture context, decision, alternatives, consequences, and revisit triggers. Do not create an ADR for every implementation detail.

## 41. Source-derived vs ClipForge-specific content

- Sections 1–30 preserve the original product and engineering specification.
- Section 31.2 summarizes industry patterns supported by references in Section 42.
- Sections 31.3–41 are architecture recommendations and implementation contracts for ClipForge, based on the original specification and the prior architecture review. They are not claims that a particular vendor mandates this exact schema.
- Open questions in Section 32 are deliberately unresolved until verified or confirmed.

## 42. Industry References for the Agent

Use these as design references; check the current official documentation before implementation. The reference list supports architectural patterns, not assumptions about current provider account eligibility or pricing.

### Media workflow and cloud VOD

- AWS, *Guidance for Video on Demand on AWS*: https://aws.amazon.com/solutions/guidance/video-on-demand-on-aws/
- AWS MediaConvert / VOD workflow documentation: https://docs.aws.amazon.com/solutions/latest/video-on-demand-on-aws/solution-overview.html
- AWS architecture guidance on media workflow stages and orchestration: https://aws.amazon.com/architecture/
- Media Asset Management (MAM) concepts: asset identity, metadata, versions, lifecycle, and workflow integration. Use vendor-neutral MAM architecture as a conceptual reference; do not copy a vendor schema wholesale.

### Data reliability and workflow patterns

- Chris Richardson, *Transactional Outbox*: https://microservices.io/patterns/data/transactional-outbox.html
- AWS Step Functions retry/catch behavior: https://docs.aws.amazon.com/step-functions/latest/dg/concepts-error-handling.html
- Temporal durable execution concepts: https://docs.temporal.io/
- Martin Kleppmann and Chris Riccomini, *Designing Data-Intensive Applications*, 2nd edition: use for consistency, derived data, distributed failure, and data modeling principles.
- Sam Newman, *Monolith to Microservices*: use for context boundaries and incremental decomposition, not as a mandate to create microservices.

### Provider documentation — verify at implementation time

- YouTube Data API overview and quota: https://developers.google.com/youtube/v3/getting-started
- YouTube video upload (`videos.insert`): https://developers.google.com/youtube/v3/docs/videos/insert
- Instagram Platform / Content Publishing: https://developers.facebook.com/docs/instagram-platform/
- Twitch API reference: https://dev.twitch.tv/docs/api/
- Twitch Create Clip endpoint: https://dev.twitch.tv/docs/api/reference/#create-clip
- Google Drive API limits and usage: https://developers.google.com/drive/api/guides/limits
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Cloudflare R2 consistency and S3 compatibility: https://developers.cloudflare.com/r2/

> Provider documentation, quotas, API versions, eligibility, and prices change. The agent must verify these links and the applicable official docs at the time of implementation. If a link redirects or is outdated, locate the current official page and update this reference list.

---

# End of implementation specification

---

# 43. Revised Scale and Throughput Requirements (User-Confirmed Direction)

This section supersedes any earlier assumption that ClipForge is primarily a small, single-user clip generator. The product must be designed as a **high-throughput, multi-tenant media processing and distribution platform**. These are target requirements, not claims that every external platform will permit the requested activity.

## 43.1 Product scale targets

| Capability | Target | Architectural implication |
|---|---:|---|
| Managed channels | Thousands per installation/tenant ecosystem | Channel registry, per-channel state, credential isolation, provider quota scheduling, bulk operations |
| Monitored creators/people | Thousands | Subscription registry, incremental sync, event/webhook ingestion where supported, cursor-based polling and backfill |
| Generated/published clips | Up to 10,000 clips/day | Distributed media workers, throughput budgets, idempotent publication, queue isolation, capacity planning |
| Concurrent asynchronous work | Many independent jobs and workflows | Durable job DAGs, bounded concurrency, cancellation, retries, leases, backpressure |
| Media retention | User-selected preservation policy | Explicit lifecycle/retention policy, durable deletion workflow, cleanup audit and reconciliation |
| Authorization | Roles + attributes + relationships + policy | Central authorization decision model, tenant/resource scoping, audit and policy tests |

10,000/day is approximately **417 clips/hour, 6.94 clips/minute, or 0.116 clips/second averaged over 24 hours**. This average is not a sufficient capacity target: use peak arrival rates, processing-time distributions, upload duration, retries, and burst behavior to size workers. The system should be load-tested at the planned peak multiplier, not merely at the daily average.

Define separate measurable SLOs before production: ingest-to-ready latency, ready-to-publish latency, publication success rate, queue age, provider throttling rate, cleanup completion latency, and cost per successfully published clip. Do not invent an SLA until benchmark results and provider quotas support it.

## 43.2 Important platform boundary

The system must never represent provider quota or policy limits as an internal scaling problem. Provider adapters must expose capability and quota state. If an account/project is not approved for the requested upload volume, the workflow should enter `BLOCKED_BY_PROVIDER_QUOTA` (or a similarly explicit state), report the required remediation, and avoid retry storms. Do not rotate identities, evade limits, or use unauthorized scraping to simulate scale.

For example, current YouTube documentation describes a default 100-call/day video-upload quota bucket per project; quota allocations and rules can change. This means 10,000 daily YouTube uploads require approved capacity and provider-specific validation, not simply more workers. Twitch documents token-bucket rate limits and 429 handling; adapters must honor returned reset/remaining headers. Validate current policies for every destination during implementation and again before launch.

## 43.3 Capacity model and admission control

Create a versioned capacity worksheet and executable load-test profile. Include:

- source count and average/maximum source duration;
- clip count per source and distribution of clip durations;
- decode, analysis, render, encode, QC, and upload time by resolution/codec;
- output bytes per clip and source download bytes;
- expected fan-out (one clip to N destinations);
- average and p95/p99 provider upload latency;
- retry/timeout rates and retry amplification;
- CPU, RAM, GPU/VRAM, disk scratch, IOPS, network and egress limits;
- retention duration and peak temporary-storage occupancy;
- tenant/channel fairness and peak burst factor.

Admission control must reject, defer, or lower-priority schedule work when estimated resource budgets are exceeded. Do not allow a backlog to trigger unbounded downloads, simultaneous FFmpeg processes, or uncontrolled storage growth. Use weighted fair scheduling or per-tenant concurrency quotas so one tenant or channel group cannot starve the rest.

## 43.4 Deployment profiles

**Low-RAM desktop (8 GB RAM):** keep the local application/control plane lightweight. It must not be the assumed 10K/day transcoding cluster. Run only a small configurable number of media jobs, cap FFmpeg threads and memory, stream/proxy large files where possible, use bounded scratch space, and expose a visible pause/resume/stop control. Detect available resources and degrade gracefully.

**Production scale:** horizontally scale stateless API/scheduler/dispatcher and separately scale specialized media worker pools. A worker should advertise capabilities (CPU/GPU, codecs, RAM, local scratch, region, cost class) and receive only compatible jobs. Do not scale all worker types together.

## 44. Multi-Channel Distribution at Scale

### 44.1 Domain model

Add/confirm first-class entities:

- `Provider` and versioned `ProviderCapability`;
- `ConnectedAccount` / `CredentialGrant` (secret reference only; never store raw tokens in job payloads or logs);
- `Channel` with provider, external ID, owner/tenant, state, permissions, and policy;
- `ChannelSubscription` / `CreatorMonitor` with requested data scope, refresh strategy, and consent/authorization evidence;
- `DistributionPlan` (content intent and selected destinations);
- `Publication` (one clip × one destination/channel), independently stateful;
- `ProviderQuotaBucket` / `RateLimitObservation`;
- `PublicationAttempt` with idempotency key, remote operation ID, request/response metadata, and outcome;
- `ProviderWebhookEvent` with deduplication key and receipt time.

A single clip distributed to 500 channels is not one job with 500 hidden side effects. It is a parent distribution workflow with 500 independently tracked publication records (or a compact fan-out representation that preserves the same per-destination correctness). Each destination may succeed, fail, be throttled, require review, or become ambiguous independently.

### 44.2 Publication state machine

Recommended states:

`PLANNED → READY → SCHEDULED → UPLOADING → PROCESSING_REMOTE → PUBLISHED`

Exceptional states:

`BLOCKED_AUTH`, `BLOCKED_QUOTA`, `BLOCKED_POLICY`, `RETRY_WAIT`, `FAILED_PERMANENT`, `UNKNOWN_PROVIDER_STATE`, `CANCELLED`, `DELETED_REMOTE`.

A network timeout after upload initiation is **not** proof of failure. Enter `UNKNOWN_PROVIDER_STATE`, reconcile using provider-supported lookup/webhook, and only retry when duplicate risk is controlled. Never blindly replay a non-idempotent upload.

### 44.3 Provider adapter contract

Every adapter must declare and test:

- API upload, metadata, scheduling, deletion, status lookup, webhook, and analytics support;
- auth scopes and token refresh/revocation behavior;
- per-project, per-account, per-user, and endpoint quota dimensions;
- upload size, duration, media format, and processing restrictions;
- retryable vs permanent error classification;
- idempotency or remote reconciliation strategy;
- privacy, terms, and permitted monitoring semantics;
- capability verification date and source URL.

The application must not expose a feature as available merely because a provider has an API. The feature is available only when the specific account grant, region, provider policy, and quota permit it.

## 45. Monitoring Thousands of Creators/People

Monitoring is a durable subscription workflow, not a cron loop that scans every account every minute.

- Store a canonical monitored identity and provider-specific identity mapping.
- Prefer provider webhooks/events when officially available and authorized.
- Otherwise use incremental cursor-based polling, conditional requests, and adaptive refresh intervals.
- Schedule refreshes by freshness requirement, provider quota, recent activity, and error history.
- Use a shared quota-aware scheduler; do not create one independent timer per person.
- Deduplicate events with provider event IDs or stable content fingerprints.
- Support pause, unsubscribe, consent/authorization expiry, and deletion of monitoring data.
- Use backfill jobs with explicit bounded windows and checkpointed cursors.
- Separate ingestion from downstream analysis so a spike in events does not block monitoring.
- Track freshness (`last_successful_sync`, cursor, next_due_at, error class) and alert on stale subscriptions.

Monitoring must use official or otherwise authorized data access. Do not design scraping, browser automation, or account rotation to evade API restrictions. When a provider cannot supply a field or event, record it as unavailable rather than inventing a workaround.

## 46. 10K Clips/Day: Processing Pipeline and Optimization Strategy

### 46.1 Use a staged, durable media DAG

A clip pipeline should be modeled as explicit stages with persisted inputs/outputs:

`Acquire → Probe → Analyze → SelectSegments → RenderPlan → Decode/Transform/Encode → QC → StoreFinal → FanOutPublish → Reconcile → Retention`

Each stage has a stable input version, output artifact identity, resource class, retry policy, timeout, and observability. A stage should be safely rerunnable without corrupting or duplicating completed work. Reuse completed artifacts when their source fingerprint, transformation parameters, toolchain version, and relevant model version match.

### 46.2 Highest-value optimizations (apply in measured order)

1. **Avoid unnecessary work:** skip unchanged sources; deduplicate source assets by stable provider ID and content fingerprint; cache probes, transcripts, embeddings/analysis and render outputs by immutable versioned keys.
2. **Reduce decode/encode passes:** construct a render plan that combines compatible filters and overlays; avoid repeated lossy intermediate encodes. Use stream copy only when codec, keyframes, timestamps, container and requested edits make it correct; never trade correctness for an assumed speed gain.
3. **Use efficient media primitives:** benchmark FFmpeg filter graphs, hardware acceleration where available, encoder presets, codec profiles and pixel formats against quality and compatibility targets. Keep a tested software fallback.
4. **Bound parallelism:** CPU encoding is not improved by starting unlimited processes. Set per-worker and global concurrency based on measured CPU, RAM, VRAM, disk and network saturation. Avoid nested oversubscription between process-level and encoder-level threads.
5. **Specialize worker pools:** separate download/probe, AI analysis, CPU encode, GPU encode, QC and upload workloads. Apply queue priorities and quotas per stage.
6. **Keep hot data local:** use worker-local scratch/cache with byte and age limits; avoid repeatedly transferring large source files between stages. Cache eviction must not delete durable user-owned assets.
7. **Use adaptive quality/resource profiles:** resolution, bitrate, frame rate, codec and preset are explicit policy inputs; do not silently lower quality. Record the chosen profile and output metrics.
8. **Exploit batch scheduling safely:** group compatible small tasks when process startup dominates, but preserve per-asset isolation, cancellation, retry and result identity.
9. **Make network transfers resumable where supported:** multipart/resumable uploads, bounded buffers, checksums, exponential backoff with jitter, and provider-aware throttling.
10. **Measure end-to-end:** benchmark representative source distributions and report throughput, p50/p95/p99 latency, quality, failures, cost, energy/resource usage and queue age. A microbenchmark alone is not a capacity proof.

### 46.3 Queue and workflow architecture

Use a durable workflow/job database as the source of truth. BullMQ/Redis may be the execution transport, but Redis queue state must not be the only record of business workflow or publication outcome.

- Persist workflow transitions and outbox events transactionally.
- Use at-least-once delivery and idempotent handlers; do not claim exactly-once execution across databases and external APIs.
- Use leases/visibility timeouts, heartbeat, attempt count, deadline, cancellation token, and stale-worker recovery.
- Implement exponential backoff with jitter, provider-specific retry-after, circuit breakers, and dead-letter/parked state.
- Separate interactive, scheduled, bulk backfill, monitoring, media, publication and cleanup queues.
- Apply backpressure from downstream storage, provider quotas, and worker capacity.
- Support priority aging to prevent low-priority jobs from starving indefinitely.
- Keep job payloads small: IDs and immutable references, not video bytes, secrets, or huge metadata documents.
- Partition/shard only after measured bottlenecks and operational needs justify it; design partition keys around tenant/provider/time and avoid hot partitions.

## 47. Strict Media Retention and Cleanup

Cleanup is a core safety and cost-control domain. It must be deterministic, auditable, recoverable where possible, and idempotent.

### 47.1 User-selected retention contract

At project/channel/job creation, capture an explicit retention choice such as:

- `KEEP_SOURCE_AND_CLIPS`;
- `KEEP_SOURCE_DELETE_DERIVATIVES`;
- `KEEP_CLIPS_DELETE_SOURCE`;
- `DELETE_LOCAL_SOURCE_AFTER_VERIFIED_PUBLISH`;
- `DELETE_ALL_LOCAL_MEDIA_AFTER_VERIFIED_PUBLISH`;
- custom retention duration / archive destination.

Do not assume “delete source” means delete the user's original file. Track ownership and origin separately: user-uploaded original, provider-downloaded copy, generated intermediate, final rendered clip, and remote published copy. The user's original must be preserved unless the user explicitly authorizes its deletion and the product clearly communicates the consequence.

### 47.2 Deletion eligibility and safe sequence

A cleanup policy must verify:

1. The asset is owned/managed by this application and its retention policy authorizes deletion.
2. The publication success condition is verified—not merely that an upload request was sent.
3. Required metadata, audit record, and any requested backup/export have completed.
4. No active job lease, retry, review hold, legal hold, or user keep override exists.
5. The asset is not referenced by another retained clip, project, or workflow.
6. The exact object/version and storage location are known.

Then perform:

`MARK_DELETE_PENDING → REFERENCE_CHECK → REMOTE/LOCAL_DELETE → VERIFY_ABSENCE → TOMBSTONE_METADATA → CLEANUP_COMPLETED`

On failure, retain a tombstone and retry/reconcile. Do not silently mark cleanup successful when storage deletion failed. Provide an admin/user-visible cleanup report and an audit trail (who/what policy authorized deletion, which object/version, timestamp, verification result).

### 47.3 Storage and filesystem safeguards

- Use asset IDs and storage keys, not user-supplied filesystem paths.
- Resolve paths under a configured root and reject traversal/symlink escapes.
- Use atomic staging/finalization and checksums for generated files.
- Delete only exact manifests of owned artifacts; never recursively delete broad directories based on a job name.
- Apply byte quotas and scratch-space high-water marks; stop new work before the disk fills.
- Reconcile object storage and database references periodically; detect orphaned objects and dangling metadata.
- Respect object versioning, retention locks, backups and provider deletion semantics.
- Record provider remote deletion separately from local deletion; API deletion may be unavailable or asynchronous.
- Test cleanup against crashes at every transition, duplicate messages, partial deletion, and stale worker leases.

## 48. Authorization: RBAC + ABAC + ReBAC + Policy

Do not choose “role-based OR attribute-based OR policy-based” as mutually exclusive options. They solve different dimensions and should compose.

- **RBAC:** broad job function (Owner, Admin, Operator, Editor, Analyst, Viewer).
- **ABAC:** context and attributes (tenant, channel status, sensitivity, environment, time, quota, resource state).
- **ReBAC:** ownership and sharing relationships (user belongs to organization; team manages channel; editor has access to project).
- **Policy-based decision:** a centralized, testable rule evaluates principal + action + resource + context and returns allow/deny plus reason.

Recommended application contract:

`authorize(principal, action, resource, context) → { decision, reason, policyVersion }`

Requirements:
- Default deny; deny overrides unless an explicit, reviewed policy says otherwise.
- Enforce tenant boundaries in service/query layers, not only UI hiding.
- Check authorization on every sensitive operation and background job execution; jobs carry actor/tenant/policy context and revalidate before destructive or external side effects.
- Separate permission to create a distribution plan from permission to publish, delete media, connect credentials, change retention, or override quota.
- Store credentials in a secret manager/encrypted credential vault; authorize access to secret references, never return secrets in API responses.
- Provide policy simulation, unit tests, versioned policy rollout, decision logs, and periodic access review.
- Prevent privilege escalation through user-editable metadata, channel ownership changes, or stale job payloads.

Evaluate Cedar for application authorization or OPA for broader policy-as-code use; choose based on team familiarity, policy complexity, integration and operational footprint. Do not introduce a distributed authorization service or relationship graph database until the required scale/consistency justifies it. A modular policy interface can support a future engine without coupling domain logic to one vendor.

## 49. Operational and Data-Intensive Design Requirements

### Data model and write paths

- Separate high-churn operational state (job attempts, polling cursors, provider observations) from stable domain records and analytics.
- Use append-only attempt/event records for audit; maintain compact current-state projections for fast reads.
- Add appropriate composite indexes from actual query patterns; validate with `EXPLAIN (ANALYZE, BUFFERS)` and production-like data volume.
- Avoid giant JSON blobs as the only searchable representation. Keep flexible provider payloads alongside normalized fields used for scheduling, policy and reporting.
- Use keyset pagination for large lists; avoid unbounded offsets and unbounded `Promise.all` fan-out.
- Partition high-volume event/attempt tables only when retention, vacuum, index size or query performance measurements justify it.
- Run cleanup/retention in bounded batches; avoid large transaction deletes that generate lock and vacuum pressure.
- Use an outbox/inbox and deduplication keys for reliable event integration.

### Reliability and observability

Track, at minimum:
- jobs queued/running/completed/failed by stage and tenant;
- oldest queue age and throughput per stage;
- worker utilization, CPU/RAM/VRAM, disk free, I/O wait, network throughput;
- provider quota remaining/reset, 429 rate, retry-after, auth expiry;
- publication ambiguous outcomes and reconciliation age;
- cleanup backlog, deletion failures, orphan asset count and storage bytes;
- per-clip and per-destination cost;
- monitor freshness and webhook lag.

Use structured logs with correlation IDs (`tenantId`, `workflowId`, `jobId`, `assetId`, `publicationId`, provider request ID), distributed traces across async boundaries, and metrics with bounded cardinality. Never put raw channel IDs, creator IDs, URLs with private tokens, or user-generated labels into unbounded metric labels. Keep sensitive values out of logs.

## 50. Implementation Gates and Load-Test Acceptance

Do not implement every optimization simultaneously. Use a sequence of evidence-based gates:

1. **Correctness gate:** state machines, idempotency, duplicate delivery, crash recovery, auth enforcement, retention behavior.
2. **Single-node benchmark:** representative videos, measured FFmpeg profiles, 8GB local mode and production worker mode.
3. **Pipeline benchmark:** sustained target rate, queue stability, no unbounded resource growth.
4. **Fan-out benchmark:** thousands of channel records, provider quotas simulated, partial success and reconciliation tested.
5. **Monitoring benchmark:** thousands of subscriptions with realistic refresh intervals and provider quota budgets.
6. **Failure benchmark:** worker crash, Redis restart, database failover, provider 429/5xx, upload timeout, disk-full, object-store outage, revoked credentials, cleanup interruption.
7. **Cost gate:** measured storage, compute, egress and API cost per successful clip; define a budget and alert threshold.
8. **Production readiness:** load test, capacity model, runbooks, dashboards, backup/restore drill, quota approval and policy review.

The acceptance criterion is not “10K jobs can be inserted into a queue.” It is “the full pipeline can sustain the agreed workload and peak profile while meeting correctness, retention, quota, latency, cost, and recovery objectives.”

## 51. Updated Architecture Decision Register

Add these decisions to the existing decision register; do not silently pick defaults:

- **D-19 Scale envelope:** target tenants, channels, monitored identities, daily clips, peak multiplier and SLOs.
- **D-20 Provider quota readiness:** per-provider/per-project upload and monitoring quota approvals, including evidence and renewal process.
- **D-21 Media compute topology:** local-only, self-hosted worker fleet, cloud burst, or hybrid; supported worker capability profiles.
- **D-22 Publication semantics:** per-destination publication records, remote reconciliation, idempotency strategy and ambiguous outcome handling.
- **D-23 Retention defaults:** exact source/intermediate/final/remote retention behavior and explicit consent for original deletion.
- **D-24 Authorization engine:** in-house policy interface vs Cedar/OPA/other; RBAC/ABAC/ReBAC scope and audit requirements.
- **D-25 Monitoring source policy:** official APIs/webhooks per provider, allowed refresh rate, data retention and consent model.
- **D-26 Cost guardrails:** maximum compute/storage/egress/API spend and tenant-level budgets.
- **D-27 Data partitioning:** measured thresholds, partition keys, archival strategy and operational ownership.

## 52. Research References for the Implementing Agent

Use these as starting points, not as proof that every pattern is appropriate. Re-check official documentation and versions when implementing:

- Meta Engineering, *FFmpeg at Meta: Media Processing at Scale* (2026): https://engineering.fb.com/2026/03/02/video-engineering/ffmpeg-at-meta-media-processing-at-scale/
- YouTube Data API overview and quota: https://developers.google.com/youtube/data/getting-started
- YouTube `videos.insert` reference: https://developers.google.com/youtube/v3/docs/videos/insert
- Twitch API rate limits: https://dev.twitch.tv/docs/api/guide
- Cloudflare R2 consistency model: https://developers.cloudflare.com/r2/reference/consistency/
- PostgreSQL queue patterns and `SKIP LOCKED` trade-offs (engineering blog; validate against official PostgreSQL docs and workload): https://www.czeresniowski.dev/writing/postgresql-as-a-queue
- Transactional Outbox pattern: https://microservices.io/patterns/data/transactional-outbox.html
- Cedar policy language and RBAC/ABAC/ReBAC patterns: https://docs.cedarpolicy.com/overview/patterns.html
- Open Policy Agent: https://www.openpolicyagent.org/docs/latest/
- Temporal durable execution concepts: https://docs.temporal.io/
- AWS media services architecture guidance: https://docs.aws.amazon.com/solutions/latest/video-on-demand-on-aws/architecture-overview.html
- Digital asset lifecycle and retention concepts (vendor guide; treat as conceptual, not a neutral standard): https://cloudinary.com/guides/digital-asset-lifecycle

## 53. Agent Instructions for This Revised Scope

Before coding:
1. Read the complete original specification and this architecture review.
2. Inspect the actual repository, schema, migrations, tests, deployment, and current provider integrations. Report discrepancies; do not assume the document matches existing code.
3. Produce a current-state architecture map and a gap analysis against Sections 43–52.
4. Produce a workload/capacity model with explicit unknowns and assumptions. Never claim the 10K/day target is proven without benchmarks and approved provider quotas.
5. Propose a dependency-aware implementation plan and ADRs. Identify the minimum vertical slice that proves end-to-end correctness.
6. Implement in small, reviewable phases. Preserve existing user data and migrations; never perform destructive schema or storage changes without an explicit migration and rollback plan.
7. Add automated tests for idempotency, partial fan-out, provider throttling, ambiguous upload outcomes, authorization, and cleanup crash recovery.
8. Benchmark before and after every performance optimization. Optimize the bottleneck evidenced by profiles, not fashionable technology.
9. Keep the 8GB desktop experience resource-bounded and distinct from the scalable production worker architecture.
10. Stop and ask for a product decision where provider permissions, original-file deletion, quota approval, or data retention cannot safely be inferred.

**Engineering principle:** optimize for throughput under correctness constraints. The platform must never achieve a throughput target by losing user data, duplicating public posts, violating provider limits, weakening tenant isolation, or leaving retained media in uncontrolled storage.

### 52.1 Books and foundational engineering reading

The implementing agent and architecture owner should use these works to reason about trade-offs, not copy architecture diagrams blindly:

- Martin Kleppmann & Chris Riccomini, *Designing Data-Intensive Applications*, 2nd edition (2026): replication, partitioning, transactions, consistency, batch/stream processing and data-system trade-offs. Publisher/author references: https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/ and https://martin.kleppmann.com/
- Michael T. Nygard, *Release It!*, 2nd edition: timeouts, circuit breakers, bulkheads, cascading failures, unbounded work and production stability. https://www.oreilly.com/library/view/release-it-2nd/9781680504552/
- Martin L. Abbott & Michael T. Fisher, *The Art of Scalability*, 2nd edition: capacity, measurement, scaling patterns, organizational/operational consequences and business metrics. https://www.oreilly.com/library/view/art-of-scalability/9780134031408/
- Google, *Site Reliability Engineering* and *Monitoring Distributed Systems*: monitoring, alerting, reliability, service objectives and operational design. https://sre.google/resources/book-update/monitoring-distributed-systems/

Apply the books' underlying principles: identify workload and SLOs; understand bottlenecks and failure propagation; measure before tuning; use isolation and bounded work; keep durable state and replay semantics clear; and account for operational complexity as a real cost. These principles are not a license to add Kafka, Kubernetes, sharding, or a policy server without a demonstrated need.

---

# 54. Clarified Distribution and Capacity Target: 10K Clips Across ~5K Channels

## 54.1 Correct interpretation

The target is approximately **10,000 clip publication jobs per day distributed across a fleet of approximately 5,000 channels**. It is not a requirement to publish three clips to every channel, nor to create a dedicated worker, process, timer, or queue for every channel or monitored person.

At this scale the arithmetic average is about **2 clip publications per channel per day**, but this is a planning average—not a rule. Real channel activity will be uneven. The scheduler must publish only when a channel has eligible content, permission, quota, and a valid schedule. It must not manufacture work to hit an average.

Keep these separate:

- **Content production:** generate and QC clips from source material.
- **Distribution planning:** select eligible clips and destinations under channel policy.
- **Publication execution:** upload/publish a specific clip to a specific destination.
- **Monitoring:** ingest changes/events from followed people and channels.

A clip may have zero, one, or multiple destinations. A channel may receive zero clips on a day. The product must support global volume without forcing per-channel volume.

## 54.2 Workload envelope and sizing math

10,000 clips/day is only 0.116 clips/second when averaged over 24 hours. If the publishing window is 8 hours, the average during that window is 0.347 clips/second. A 5x peak factor would be about 1.74 clips/second. These numbers are not enough to size the system: encode duration, source duration, resolution, codecs, upload bandwidth, retries, and provider throttles dominate.

Capacity must be calculated by stage using measured service demand:

`required_worker_capacity = arrival_rate × average_resource_time_per_job`

Use separate measurements for CPU-seconds, memory peak, GPU-seconds (if any), bytes read/written, network bytes, and provider API time. Add headroom for tail latency, retries, and failure recovery. Validate with representative clips and a sustained benchmark; do not use queue-insertion throughput as the benchmark.

## 54.3 Channel-aware scheduler; no channel worker fleet

Implement a **global scheduler with destination-level constraints**, not one worker per channel.

- Store channel scheduling state and next eligible time in the database.
- Use indexed, bounded candidate selection (due time, status, priority, tenant, destination/provider).
- Apply per-channel and per-provider concurrency/rate limits as policy, not hard-coded worker topology.
- Enforce configurable posting caps, spacing, quiet hours, campaign limits, and duplicate-content rules.
- Use fair scheduling (for example weighted fair queues or deficit round-robin) so high-volume tenants/channels cannot starve small ones.
- Reserve provider quota before dispatch when the provider exposes a quota model; reconcile actual usage afterward.
- Avoid hot polling every channel. Use a durable schedule index, coarse timer wheel/bucket, or delayed queue with database reconciliation. The database remains the source of truth.
- Coalesce redundant monitoring refreshes: one refresh request per entity/provider/window, with subscribers consuming the result.

A channel is a **data record and policy boundary**, not a long-running process.

## 54.4 Work only when needed; bounded and cancellable execution

Do not keep a process alive for every clip, channel, user, or follow target. Use a small control plane and ephemeral/bounded execution pools.

- Idle API/control services remain lightweight.
- Media workers are activated only when eligible work exists.
- Monitoring workers use provider webhooks where available; polling is batched and adaptive.
- Queue messages carry identifiers and small metadata only. Large media stays in object/local storage and is referenced by immutable asset IDs.
- Each worker claims a lease, checks cancellation and policy, performs one bounded stage, writes durable state, and exits or returns to the pool.
- Stop/scale down only after active tasks finish or checkpoint safely; never kill a worker in the middle of an untracked upload or file write.
- Use stage-specific concurrency limits. Do not let 100 upload jobs consume all CPU slots needed for analysis, cleanup, or health checks.
- Apply backpressure at ingestion and fan-out. A queue is a buffer, not permission to create unlimited downstream work.

## 54.5 Scale-to-zero and predictive warm-up

The system should be **cold when idle, warm before demand becomes urgent, and bounded during bursts**. Scale-to-zero is appropriate for stateless workers when the execution platform supports it; it is not appropriate for every component or for jobs that require uninterrupted local state.

Use these signals:

- backlog depth and oldest-job age per stage;
- predicted queue drain time based on recent measured throughput;
- arrival rate and trend (not a single noisy sample);
- worker startup/warmup time;
- CPU, memory, disk I/O, network and provider quota saturation;
- scheduled publishing windows and known campaign/event bursts.

Recommended policy shape:

1. **Idle:** zero or minimum safe workers; no polling loops burning CPU.
2. **Warm-up trigger:** start a small warm pool when predicted backlog/latency crosses a configurable threshold, or when an upcoming scheduled window is within `warmup_lead_time`.
3. **Scale out:** increase workers in bounded steps when backlog continues rising and downstream capacity/quota is available.
4. **Hold:** require a minimum warm duration and a stable observation window before changing capacity again.
5. **Scale down:** only after backlog is low, oldest-job age is healthy, and workers are idle for a cooldown period.
6. **Scale to zero:** after cooldown, if the stage is safe to stop and no lease/checkpoint/upload is active.

Use **hysteresis**, separate scale-up/scale-down thresholds, cooldowns, and maximum scale bounds to prevent oscillation. Warm-up must be driven by a measured threshold and startup duration, not an arbitrary always-on fleet.

Do not wake media compute merely because a channel exists or a person is being followed. Wake the relevant stage only for due, authorized, deduplicated work.

## 54.6 Lightweight desktop requirement

The 8 GB Windows/WSL2 machine is a control/creator node and optional low-priority worker—not the production capacity baseline.

- Default local worker concurrency should be conservative and configurable by RAM/CPU/disk headroom.
- Detect available memory and avoid launching FFmpeg when memory pressure exceeds a safe threshold.
- Use process priority/CPU limits where supported; pause or yield local jobs while the user is active.
- Do not preload large models or hold full media buffers in the UI/API process.
- Prefer streaming file I/O, bounded buffers, temporary-file quotas, and disk-space reservations.
- Keep cloud/self-hosted production workers separate and independently scalable; the desktop can submit, observe, and cancel jobs without hosting the whole fleet.

## 54.7 Required metrics and acceptance tests

Report at minimum:

- clips created/day and publications completed/day;
- channels eligible/active and distribution per channel (p50/p95/max);
- queue depth and oldest-job age by stage;
- end-to-end latency p50/p95/p99;
- resource cost per clip and per successful publication;
- worker cold-start/warm-up duration and idle cost;
- retry, duplicate, ambiguous-outcome, and permanent-failure rates;
- provider quota headroom and blocked jobs;
- cleanup completion lag and bytes retained beyond policy;
- desktop RAM/CPU/disk impact while idle and under local processing.

Load test a realistic skewed distribution, not a perfectly uniform 2 clips/channel. Include channels with no work, a small number with heavy work, bursty schedules, provider throttling, worker termination, and storage cleanup races.

Acceptance means: the platform sustains 10K/day under the agreed workload profile, distributes publications according to policy rather than an arbitrary per-channel count, scales down when idle, warms early enough to meet the SLO, and does not exceed the resource/cost budget. Provider quota approval remains a separate prerequisite.

# 55. Additional Design References: Dynamic Capacity and Media Efficiency

These references support specific mechanisms. Re-check current versions and applicability before implementation:

- KEDA ScaledObject and scaling concepts (queue-driven autoscaling): https://keda.sh/docs/latest/concepts/
- Kubernetes Horizontal Pod Autoscaler behavior and stabilization windows (useful concepts even if Kubernetes is not selected): https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale/
- AWS SQS visibility timeout and redelivery semantics: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
- AWS SQS processing and timeout guidance: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/best-practices-processing-messages-timely-manner.html
- Meta Engineering, FFmpeg processing at scale; discusses multi-output pipelines and reducing repeated decode/process overhead: https://engineering.fb.com/2026/03/02/video-engineering/ffmpeg-at-meta-media-processing-at-scale/
- YouTube Data API quota and upload method limits: https://developers.google.com/youtube/data/getting-started and https://developers.google.com/youtube/v3/docs/videos/insert

## 55.1 Optimization order

Do not interpret “all optimization techniques” as enabling every optimization simultaneously. Use this order:

1. Remove unnecessary work (no forced per-channel output, duplicate monitoring, unused renditions, or repeated analysis).
2. Avoid repeated I/O and decoding; reuse validated intermediates when the source/recipe hash matches.
3. Batch compatible work and use multi-output FFmpeg pipelines only when measurements show a win and quality remains acceptable.
4. Bound concurrency by the actual bottleneck (CPU, memory, disk, network, provider quota).
5. Cache only immutable, versioned results with explicit invalidation.
6. Autoscale using queue age/drain time and measured worker capacity; warm with thresholds and hysteresis.
7. Tune encoding presets, codecs, hardware acceleration, and cloud placement only after quality/per-cost benchmarks.
8. Keep a rollback switch for every high-risk optimization.

**Do not add always-on services, a worker per channel, or permanent warm capacity simply to reduce a few seconds of cold-start latency.** Optimize total cost and SLO together, including idle cost.
