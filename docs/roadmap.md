# RAGnarok Implementation Roadmap

Last updated: 2026-12-26

## Working rule

Complete phases in order. A phase is complete when its observable outcome and verification gate pass. Reranking and visual polish are the first items deferred when schedule pressure appears.

Deferred details and completion conditions live in [todo.md](todo.md). Keep phase
status here and record new agreed follow-ups there.

## Phase 0: Repository foundation

Target: Day 1

- [x] Initialize Git with `main` as the default branch.
- [x] Scaffold Next.js App Router with strict TypeScript, npm, Tailwind, ESLint, and `apps/web/src/`.
- [x] Add canonical `lint`, `typecheck`, `test`, `check`, and `build` scripts.
- [x] Add semantic CSS variables and mobile-first base styles.
- [x] Add Vitest; defer Playwright configuration until the first user flow exists.
- [x] Add `.env.example` and validate server environment variables.
- [x] Add a basic health endpoint.

Gate: a clean install can lint, type-check, test, build, and serve the health endpoint.

## Phase 1: Local infrastructure and persistence

Target: Days 1-2

- [x] Add Docker Compose services for PostgreSQL with pgvector, Redis, and local S3-compatible storage.
- [x] Configure Drizzle and committed migrations.
- [x] Add Better Auth user, account, session, verification, and rate-limit tables.
- [x] Add the owned document table with source-specific database constraints.
- [x] Add chunk and chunk-configuration tables for ingestion; vectors belong to Phase 5.
- [ ] Add conversation, message, retrieval-run, and candidate tables when the question-answering flow requires them.
- [ ] Verify database persistence across container restarts.

Gate: migrations create the schema from an empty database and the application can read/write a test record.

Failure test: stop PostgreSQL and confirm the application reports a bounded, observable failure.

## Phase 2: Authentication and authorization

Target: Day 2

- [x] Select Better Auth with email/password and GitHub OAuth support.
- [x] Implement sign in, sign out, protected routes, and cached server-side identity lookup.
- [x] Add direct `userId` ownership to document resources.
- [x] Test cross-user document reads at the repository/query boundary.
- [x] Test cross-user PDF upload finalization at the persistence boundary.
- [ ] Test cross-user text editing and deletion when those workflows are implemented.

Gate: two test users cannot read or mutate each other's resources, including by submitting another user's identifier manually.

## Phase 3: Document sources and object storage

Target: Day 3

- [x] Submit and list owned plain-text documents.
- [ ] Edit submitted plain-text documents.
- [x] Upload PDFs directly to object storage with a configurable file-size limit.
- [x] Enforce PDF page, extracted-content, download-size, and processing-time limits.
- [x] Store original PDF bytes in object storage and metadata in PostgreSQL.
- [ ] Delete owned documents.
- [x] Expose document state in the UI.

Gate: a user can create, list, edit where allowed, and delete private sources without synchronous ingestion.

Failure test: make object storage unavailable and verify no falsely completed document remains.

## Phase 4: Queue and ingestion worker

Target: Day 4

Delivery priority: the text/PDF ingestion path works. Proceed to Phase 5 embeddings
and retrieval, then grounded answers, before expanding edge-case work. Keep focused
checks for each change; defer broader fault testing until the product flow is complete.
Outbox/reconciliation, durable retry exhaustion, retry UI, and shutdown supervision
remain tracked reliability follow-ups before public deployment. They do not block
starting Phase 5. Text editing/re-ingestion remains a separate unfinished V1 feature.
Unchecked items below are retained as follow-ups, not represented as completed work.

Work through the following steps in order. RabbitMQ replaces the original BullMQ plan; Redis is disabled by default. Text submission now saves the source, commits queued state, and publishes to the Python worker. Verified PDF uploads now publish too. Dependency, migration, and infrastructure commands are run by the user as part of the learning flow, then inspected and verified.

- [x] Define and unit-test a minimal versioned ingestion message input in `ingestion-input.ts`.
- [x] Establish a baseline of 1,000 Unicode code points and 150 target overlap; sample PDF chunks reviewed. Retrieval-based tuning remains in the backlog.
- [x] Generate and inspect `apps/ingestion-worker/uv.lock` with uv; confirm the installed LangChain splitter version.
- [x] Verify the Python LangChain chunker, sample, and 10 unittest tests against installed dependencies.
- [x] Install pytest and verify the existing suite under the configured runner.
- [x] Add the chunk/configuration schema and generated migration; verify constraints against a fresh Testcontainers database.
- [x] Install Psycopg and Python Testcontainers; verify the source/configuration repositories.
- [x] Implement and verify text ingestion, revision guards, atomic chunk replacement, and advisory-lock coordination.
- [x] Install aio-pika and verify the RabbitMQ consumer integration test.
- [x] Implement PostgreSQL text loading, object-storage PDF loading, bounded extraction, and the ingestion service.
- [x] Install pypdf and verify extraction plus page-aware chunking on synthetic PDF fixtures, including blank pages, encryption, malformed input, and deterministic global ordinals.
- [x] Adapt the ingestion service to database source type and atomically persist PDF page metadata; test ownership, revisions, duplicate delivery, and safe extraction failures with the storage boundary replaced in tests.
- [x] Install boto3 and verify the S3 loader against disposable MinIO through the real worker.
- [x] Enforce a 30-second deadline for PDF download and extraction in one terminable child process. Phase 5 chunking and embedding run in the parent afterward.
- [x] Disable Redis by default and remove the web application's Redis requirement.
- [x] Add RabbitMQ configuration and a Python consumer client.
- [x] Install amqplib and connect the TypeScript publisher to text submission.
- [x] Configure matching queue names through required environment variables in both runtimes.
- [x] Validate versioned messages in Python and verify real TypeScript-to-Python delivery.
- [ ] Add shared valid/invalid contract fixtures across both runtimes; see [backlog](todo.md).
- [x] Publish ingestion messages after text submission.
- [x] Publish after verified PDF completion, with safe repeat/concurrent completion.
- [ ] Publish after revision-safe text editing.
- [x] Add a thin Python RabbitMQ consumer that delegates to the ingestion service and acknowledges committed text outcomes.
- [ ] Recover durable pending publication and abandoned processing after failures.
- [x] Add three attempts per delivery, backoff, operation deadlines, diagnostic key/value logs, and safe expected-failure state.
- [ ] Persist retry exhaustion across restarts and standardize cross-runtime JSON logs; see [backlog](todo.md).
- [x] Make duplicate execution and chunk replacement idempotent with revision guards and atomic persistence; service tests cover redelivery and rollback.

Local text/PDF flow was confirmed working by the user on 2026-09-21 after applying
migrations and switching PDF extraction to layout mode. This does not establish
production readiness or complete the deferred reliability work.

Gate: documents move visibly through queued, processing, completed, and failed states.

Failure test: terminate the worker mid-job, restart it, and verify a retry cannot produce duplicate active chunks.

## Phase 5: Embeddings and semantic retrieval

Target: Day 5

- [x] Establish a local BGE-small English baseline, then switch ingestion and query embeddings to `openai/text-embedding-3-small` through OpenRouter at 1,536 dimensions.
- [x] Generate chunk embeddings during text/PDF ingestion and atomically persist vectors, model identity, and completion in pgvector. Existing development documents can be recreated as needed.
- [x] Embed standalone queries through OpenRouter and retrieve five exact cosine candidates.
- [x] Apply ownership, selected documents, completed status, current revision, and compatible embedding filters inside retrieval queries.
- [x] Persist retrieval timings, cosine scores, evidence snapshots, and safe failures; show them in chat.

Gate: a deterministic test corpus retrieves the expected owned document in top-k.

## Phase 6: Grounded generation and citations

Target: Day 6

- [x] Keep `retrieve()` and `generate()` as separate boundaries.
- [x] Implement explicit, versioned context and prompt construction.
- [x] Add a bounded context budget and source identifiers in the prompt.
- [x] Generate answers from supplied evidence with abstention instructions and a deterministic no-evidence response.
- [x] Validate returned citation identifiers against selected chunks and link them to saved evidence.

Gate: the UI produces an answer whose citations open the exact source evidence, and an unsupported question abstains.

## Phase 7: Metadata and hybrid retrieval

Target: Day 7

- [ ] Filter by selected documents and other justified metadata.
- [ ] Add PostgreSQL full-text retrieval.
- [ ] Fuse semantic and lexical ranks with a simple documented strategy.
- [ ] Record candidates and rankings for each stage.

Gate: exact identifiers favor lexical retrieval while semantic paraphrases remain discoverable, with both paths visible in the trace.

## Phase 8: Context refinement and optional reranking

Target: Day 8

- [ ] Deduplicate overlapping evidence and finalize context ordering.
- [ ] Test context-size and prompt-injection handling.
- [ ] Add reranking only if the deployed core schedule remains safe.

Gate: selected context is bounded, inspectable, and does not contain unexplained duplicate chunks.

## Phase 9: Trace and debug experience

Target: Day 9

- [x] Persist one retrieval run per question, with retry execution identity and generation explicitly deferred.
- [ ] Display filters, models, prompt version, candidates, scores, selected chunks, latencies, tokens, and safe errors.
- [ ] Correlate answer, trace, request, and logs.
- [ ] Sanitize all public trace fields.
- [ ] Agree on operational observability before implementation: shared JSON log fields, severity rules, safe diagnostics, identifiers, and stage durations across TypeScript and Python.
- [ ] Add OpenTelemetry tracing across publication and worker processing using AMQP headers; keep diagnostic traces separate from persisted user-facing RAG traces.

Gate: a recruiter can inspect the full retrieval-to-generation path from an answer without server access.

## Phase 10: Evaluation

Target: Day 10

- [ ] Expand the initial synthetic ranking benchmark of 13 questions across eight documents to 15-30 representative gold questions.
- [ ] Measure expected-source retrieval, recall at k, citations, abstention, latency, and token use.
- [ ] Produce a readable command-line or page summary.
- [ ] Keep manual and LLM-judge results explicitly distinguished.

Gate: one command produces a repeatable evaluation report with documented limitations.

## Phase 11: Reliability and test hardening

Target: Day 11

- [ ] Test provider timeouts, malformed PDFs, RabbitMQ loss, worker crashes, and duplicate jobs.
- [ ] Add integration tests for authorization, persistence workflows, and state transitions.
- [ ] Add Playwright coverage for the critical signed-in document-to-answer flow.
- [ ] Verify structured error and logging behavior.
- [ ] Test that a controlled ingestion failure can be diagnosed through correlated logs and traces without exposing document content or credentials.

Gate: expected failures reach explicit recoverable or failed states without hanging or silently losing work.

## Phase 12: Production containers and VPS deployment

Target: Day 12

- [ ] Build separate web and worker targets from one multi-stage Dockerfile.
- [ ] Add production Compose with Nginx, two identical web containers, worker, PostgreSQL, and RabbitMQ.
- [ ] Configure internal networking, volumes, runtime secrets, health checks, graceful shutdown, and restart policies.
- [ ] Configure DNS and HTTPS.
- [ ] Verify backup and restore steps for durable state.
- [ ] Choose and configure centralized log, metric, and trace collection/storage within the VPS budget; agree retention, access, and sampling before choosing the backend.
- [ ] Add an operational dashboard for queue backlog, consumers, ingestion failures/durations, and documents stuck in queued or processing.
- [ ] Add and exercise actionable alerts, including pending work with no consumer. Document the investigation and recovery steps.

Operational logging, metrics, and tracing are required for V1 deployment. Tool selection is deferred until the ingestion flow works. RabbitMQ's management UI is not completed-job history; PostgreSQL remains authoritative. Durable ingestion-attempt history is a separate decision, not a substitute for telemetry.

Gate: the application is reachable through HTTPS and only Nginx exposes public HTTP ports.

## Phase 13: CI/CD and delivery packaging

Target: Days 13-14

- [ ] Run clean install, lint, type checking, tests, and production build in GitHub Actions.
- [ ] Add the simplest explainable VPS deployment flow and post-deploy health check.
- [ ] Complete README architecture and runtime explanations.
- [ ] Capture product, citation, trace, and architecture screenshots.
- [ ] Write portfolio and CV material using only implemented functionality.

Gate: a merge to `main` passes quality gates, deploys predictably, and leaves a recruiter-ready public project.

## Final stop condition

Stop adding features when the deployed application supports private asynchronous ingestion, grounded answers, inspectable citations, an understandable trace, and documented evaluation and deployment. Record unfinished optional work as future work rather than delaying shipment.

## Learning after V1

- Compare alternative Python document extractors on the same PDFs.
- Learn model calls, structured outputs, and tool calling with LangChain where its components help.
- Build a bounded document-search agent, then explore LangGraph branching, checkpoints, and human approval when the exercise requires them.
- Learn tool definitions, validated arguments/results, tool-call execution, and bounded agent loops through that search exercise. Compare structure-aware extraction and agent-directed extraction against the deterministic baseline only after ingestion and retrieval evaluation work.
- Evaluate per-user chunking settings before adding alternative active chunk sets.

These exercises do not block Phase 4 or expand the V1 release gate.

## Job applications after discovery

This work runs separately from the document-chat V1 phases. The extension can
capture job text, navigate to an application and identify controls. The web app
can save an applicant profile. Discovery stops before attaching files, entering
answers or submitting. See the [live scan results](../apps/job-extension/README.md#live-scanner-checkpoint)
and [follow-up criteria](todo.md#job-extension-inspection-and-human-led-workflow).

Start each branch from the integrated work it needs. Keep one reviewable outcome per branch.

| Order | Branch | Completion criterion |
| --- | --- | --- |
| 1 | `feature/applicant-documents` | In Applicant, upload and list CVs and supporting documents and select a default CV. Reuse private storage and ingestion. Keep application files out of general chat retrieval unless explicitly selected. |
| 2 | `feature/cv-extraction` | Propose profile values from a processed CV. Show the source and let the applicant correct or reject changes before saving. Keep manual entry available. |
| 3 | `feature/application-answer-planning` | Show a read-only list of proposed answers with sources. Flag missing or conflicting facts and ask about sensitive eligibility questions. Leave the page untouched. |
| 4 | `feature/supervised-form-filling` | Recheck the target, attach the chosen CV, rescan after site autofill and apply approved answers without overwriting existing values. Stop for review before submission. |
| 5 | `feature/application-answer-retrieval` | Prefer approved saved examples, then evidence from documents the applicant selected. Draft only on request and show sources for review. |

Defer `feature/shadow-dom-support` until the supervised workflow works on regular
forms, or revisit earlier if shadow roots repeatedly block priority employers.
Job search and autonomous submission are separate future decisions.
