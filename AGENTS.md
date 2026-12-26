# RAGnarok Engineering Instructions

## Scope

- Read `docs/product-requirements.md` and `docs/architecture.md` before architectural changes.
- Keep V1 within the agreed two-week scope. Do not add deferred technologies without a demonstrated requirement.
- Do not modify unrelated behavior. Explain any necessary scope expansion before implementing it.
- Keep documentation-only requests limited to documentation. Do not install packages or change application behavior.
- Update affected docs when agreed requirements change. Resolve conflicting requirements before implementing dependent behavior.

## Context by task

- When starting a phase, check `docs/product-requirements.md` and the relevant section of `docs/roadmap.md`. Consult `docs/todo.md` for deferred work.
- For extension work, start with `apps/job-extension/README.md` and the relevant guide in `docs/`. Use actual scan results to justify new detection rules.
- Apply `repository-service-boundaries` when changing repositories, services, or transactions. Apply `db-service-test-patterns` when writing or reviewing persistence-backed service tests.

## Git

- Name branches `<purpose>/<short-kebab-case-description>`. Use `feature/` for new features, `fix/` for bug fixes, or another prefix that matches the work, such as `docs/`, `refactor/`, `test/`, or `chore/`. Never include `codex` anywhere in a branch name, regardless of case.
- Keep each branch focused on one reviewable outcome. Related fixes can share a branch.
- Use Conventional Commits. Do not commit unless explicitly requested.
- Never commit secrets, `.env` files, uploaded documents, database volumes, or private evaluation data.

## Incremental implementation

- Start with the smallest working implementation of the current phase. Make its input, operation, output, and next step easy to follow before adding refinements.
- Implement one observable phase at a time. Keep future phases and speculative edge cases out of the current increment.
- Add edge-case handling after a concrete failure, example, or explicit requirement demonstrates the need. Preserve existing authorization, privacy, and navigation safeguards.
- Keep related logic together in a small number of files. Several named functions in one file are preferable to a chain of files that hides the flow.
- Introduce an interface, abstraction, dependency, or module only when it serves current behavior or a real boundary. Do not build scaffolding solely for a future LLM, fallback, or integration.
- Explain the baseline and its actual limitations. Refine it gradually from observed results instead of implementing the complete planned architecture at once.

## TypeScript

- Use strict TypeScript. Never use `any`; use `unknown` with narrowing or define an interface.
- Prefer interfaces unless a union, mapped type, or inference provides a concrete reason for a type alias.
- Prefer small named functions for application behavior and arrow functions for callbacks.
- Keep untrusted boundaries runtime-validated and public inputs/outputs explicitly typed.
- Use `console.dir(object, { depth: null })` for object diagnostics so nested data stays readable. Do not stringify objects solely for logging. Include a `level` field when severity matters. Never log API keys, authorization headers, or session cookies; keep requested model-input diagnostics in development backend logs.

## Architecture

- Keep `apps/web/src/app` thin: parse transport input, authenticate, call a service, and map the result.
- Keep trusted Node.js behavior in `apps/web/src/server`; client code must not import from it.
- Keep `apps/web/src/shared` environment-neutral. It must not import secrets, database clients, BullMQ, storage clients, or Node-only APIs.
- Services own workflows, business rules, typed domain errors, and multi-repository transactions.
- Repositories own persistence queries and DB-facing shapes; they do not encode user workflows.
- Keep retrieval and generation separate. Apply user authorization inside persistence and retrieval queries.
- For the first version, route all model inference through OpenRouter, including embeddings, text generation, classification, tool selection, and Jev decisions. Do not call model vendors directly or add another gateway unless the user changes this decision. Keep `OPENROUTER_API_KEY` server-side.
- Use DTOs only at real boundaries and expose the minimum safe, serializable fields.
- Avoid mixed client/server barrel files. Small component barrels are optional.
- The worker entry point delegates to ingestion services; it must not contain the ingestion workflow itself.

## React and UI

- Use Next.js App Router and keep Client Components at the smallest interactive boundary.
- Use Tailwind utilities with semantic CSS variables. Do not add global component selectors or raw colors when a token exists.
- Support long text and 320px-wide screens without horizontal page overflow.
- Preserve visible focus states and semantic HTML. Do not rely on hover alone for primary actions.

## Quality

- Add dependencies only when they solve a current requirement.
- Keep each application's unit and integration tests under its own `tests/unit` and `tests/integration`, mirroring its `src` path.
- Only read, add, modify, or run tests when the user explicitly requests that work. Historical plans and general requests for validation do not authorize test work.
- Inspect aggregate scripts before running them. For application changes, run the relevant typecheck and build. Skip scripts that run tests unless the user requested those tests.
- When requested, focus tests on working behavior and concrete risks such as authorization, retrieval accuracy, and failure handling.
- Report failed, skipped, or unavailable checks. Mark a phase complete only when its acceptance criteria pass.
- No emoji in code comments.

### Database migrations

- Never create or edit Drizzle-generated migration SQL or snapshot files by hand.
- Change schema definitions under `apps/web/src/server/db/schema`, then run `npm run db:generate` from `apps/web`.
- Review generated SQL for intended constraints, destructive operations, and unexpected schema changes before applying or committing it.
- Do not inspect generated snapshot JSON unless migration generation or schema history requires debugging.
- Add custom data-migration SQL only when required, call it out explicitly, and keep Drizzle metadata generator-owned.
- When migration tests are requested, verify committed migrations against a fresh Testcontainers database.

### Database integration tests

- Run database integration tests against disposable Testcontainers infrastructure, never the development database.
- Apply committed migrations from an empty database before integration tests.
- Organize service integration tests by service method and name tests after business invariants.
- Use nested `describe` blocks only when they group multiple tests or clarify a meaningful scenario.
- Arrange existing state through pure fixtures and focused seed helpers that write directly through Drizzle, bypassing application repositories and services.
- Before adding a test helper, search existing fixtures, seeders, and support utilities; reuse or extend a helper when it represents the same test mechanic.
- Centralize mechanical setup repeated across test files, but keep business-specific scenario composition visible in each test.
- Use only the service method under test as the action, then verify service-visible results and relevant persisted side effects independently.
- Cover meaningful successful and rejected service outcomes, especially authorization and state-transition boundaries.
- Build expected values from fixtures, explicit inputs, and controlled timestamps; do not copy the service result into the expected database value.
- Keep repository tests narrow and cover their persistence contract, ownership filtering, ordering, and non-trivial query behavior.
- Assert exact affected rows or constraint identifiers when identity and relational behavior matter.
- Deduplicate test mechanics, not business meaning; helpers must not hide the scenario being protected.
- Prefer isolated per-test database state. Use `beforeAll` only for immutable, expensive shared reference data, and never share mutable scenario rows merely to reduce insert counts without a measured performance problem.

## Communication

- Respond in English unless Portuguese is explicitly requested.
- Explain the scope before each increment. Afterward, report changes file by file with the reason and verification performed.
- For both TypeScript and Python, briefly explain new implementation decisions and non-obvious logic. Justify each new dependency, abstraction, or mechanism; do not repeat explanations for familiar or unchanged behavior.
- Before changing Python, read `apps/ingestion-worker/AGENTS.md`. Short explanations replace exhaustive line-by-line walkthroughs unless requested.

## Efficient development

- Build simple, functional UI. Do not refine visual design or run extensive screenshot/viewport checks unless requested or needed to diagnose a concrete defect.
- Read focused file sections, reuse context, and inspect diffs instead of repeatedly dumping full files. Keep tool output bounded and show only relevant failures or summaries.
- Run the relevant application typecheck and build once. Run tests only when requested. Repeat checks only after meaningful changes, failures, or unresolved concerns.
- Preserve authorization, persistence, failure-handling, and other correctness checks. Efficiency must not hide failures or skip required verification.
- Keep progress updates and final reports concise. Explain decisions rather than narrating routine tool calls.
