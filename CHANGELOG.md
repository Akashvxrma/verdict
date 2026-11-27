# Changelog

All notable changes to Verdict are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-11-28

### Added
- **Live SSE Streaming and Follow-Ups:** Added `POST /api/ask/stream` (`stage`, `done`, `error` Server-Sent Events) backed by `on_stage` callbacks in `verdict/engine/ask.py`, plus deterministic schema-grounded `suggested_followups` in `verdict/api/present.py`, clickable follow-up chips and live stage checklist in `frontend/src/screens/Ask.tsx`, and multi-turn `toThreadBrief` / "Download Thread Brief (.md)" export in `frontend/src/lib/export.ts`.
- **Interactive UI and Workbench Polish:** Added `Bar | Line | Scatter` chart mode switching and SVG download in `AutoChart.tsx`; `DELETE /api/databases/{id}` upload deletion with confirmation and collapsible read-only SQL Workbench (with CSV export) in `Data.tsx`; grouped `GET /api/threads` view with turn counts in `History.tsx`; Answer Cache inspection/clearing in `Admin.tsx`; and compact `/api/health` sidebar indicator in `AppShell.tsx`.
- **Engine, Connector and Lifecycle Polish:** Added domain synonym expansion for knowledge meanings/examples in `verdict/engine/knowledge.py` while keeping `find_conflict` strict (`use_synonyms=False`, `near >= 0.9`); PostgreSQL FK and row-count extraction in `verdict/connectors/postgres.py`; and graceful `ask_pool.shutdown(wait=False, cancel_futures=True)` in `verdict/api/main.py` lifespan teardown.
- **Stream Cancellation:** `_run_fresh` now accepts an optional caller-supplied `cancel_event` parameter; `ask_stream` creates and sets a `stream_cancel` event in its `finally` block so the pipeline worker stops promptly when the SSE connection drops.

### Fixed
- **Standard SQL cast in `postgres.py`:** Replaced `c.reltuples::bigint` with `COALESCE(CAST(c.reltuples AS BIGINT), 0)` so the query parses cleanly via `sqlglot.transpile` without PostgreSQL-specific cast syntax.
- **Stream cancellation propagation:** `ask_stream` now passes its own `threading.Event` to `_run_fresh` and sets it in `finally`, ensuring the background worker is signalled when the SSE connection is closed or aborted.

### Verification (all gates on `end-product` before merge)
- pytest: 354 passed, 7 skipped
- eval offline: 24/24 (100.0%)
- npm lint: 0 warnings, 0 errors (oxlint)
- npm build: clean (vite, 57 modules)
- e2e browser: 8/8 routes pass
- docker compose config: valid

### Added
- **Live SSE Streaming & Follow-Ups:** Added `POST /api/ask/stream` (`stage`, `done`, `error` Server-Sent Events) backed by `on_stage` callbacks in `verdict/engine/ask.py`, plus deterministic schema-grounded `suggested_followups` in `verdict/api/present.py`, clickable follow-up chips and live stage checklist in `frontend/src/screens/Ask.tsx`, and multi-turn `toThreadBrief` / "Download Thread Brief (.md)" export in `frontend/src/lib/export.ts`.
- **Interactive UI & Workbench Polish:** Added `Bar | Line | Scatter` chart mode switching and SVG download in `AutoChart.tsx`; `DELETE /api/databases/{id}` upload deletion with confirmation and collapsible read-only SQL Workbench (with CSV export) in `Data.tsx`; grouped `GET /api/threads` view with turn counts in `History.tsx`; Answer Cache inspection/clearing in `Admin.tsx`; and compact `/api/health` sidebar indicator in `AppShell.tsx`.
- **Engine, Connector & Lifecycle Polish:** Added domain synonym expansion for knowledge meanings/examples in `verdict/engine/knowledge.py` while keeping `find_conflict` strict (`use_synonyms=False`, `near >= 0.9`); PostgreSQL FK and `pg_class.reltuples` row-count extraction in `verdict/connectors/postgres.py`; and graceful `ask_pool.shutdown(wait=False, cancel_futures=True)` in `verdict/api/main.py` lifespan teardown.

## [1.0.0] - 2026-11-28

### Added
- **Autonomous AI Data Analyst pipeline:**
  - Read-only local database profiler (`verdict/engine/profiler.py`) computing row counts, NULL rates, column bounds, low-cardinality distinct values, and inferred/explicit foreign keys with SHA-256 caching and strict cloud privacy separation.
  - Bounded inspect-plan-repair self-healing loop (`verdict/engine/repair.py`) handling execution errors, empty/NULL answers, filtered `COUNT(*) = 0`, and filter casing/spelling mismatches.
  - Deterministic sanity and perturbation checks (`verdict/engine/sanity.py`, `verdict/verifier/perturb.py`) catching Cartesian/multiplicative join fan-out, sign/percentage range violations, ungrounded concepts, and hardcoded literal responses via DDL-only schema clones and synthetic probe rows.
  - Multi-step SQL + Python investigation planner (`verdict/engine/planner.py`) with `cannot_answer` abstention support and honest step-level failure reporting.
  - Cell-bound executive narratives (`verdict/engine/narrative.py`) linking cited metrics directly to verified `(step_id, row, col)` cells.
  - Deterministic AutoChart inference (`verdict/api/present.py`, `frontend/src/components/AutoChart.tsx`) supporting line, bar, and scatter charts.
  - Scheduled anomaly monitors (`verdict/engine/monitor.py`, `/api/saved/{id}/schedule`, `/api/saved/check-due`) with deterministic investigation replay.
  - Multi-turn conversation threads (`/api/threads/{id}`) with standalone cache isolation.
- **Multi-engine connectors & data ingestion (`verdict/connectors/`, `verdict/engine/ingest.py`):**
  - Read-only SQLite, DuckDB (`.duckdb`, `.parquet`, `.csv` with timeout interrupt), and PostgreSQL (`VERDICT_POSTGRES_DSN`, `SET TRANSACTION READ ONLY` on `/api/sql/run`) support.
  - CSV, XLSX, Parquet, and SQLite dataset upload ingestion.
- **Frontend & Product UI (`frontend/`):**
  - React 19 + Vite + Tailwind SPA with multi-turn Ask threads, inline 2-meaning disambiguation, interactive Receipt drawer, Executive Brief Markdown export, Saved Monitors history table, Data Profiler view, Review Queue, Knowledge catalog, Model Arena, and Admin panel.
- **Evaluation, Packaging & CI:**
  - Curated 24-case v1 benchmark suite (`verdict/eval/v1_suite.py`, `scripts/eval_v1.py`) with Wilson 95% confidence intervals and `--mode offline` / `--mode live`.
  - Full-stack API end-to-end test suite (`tests/test_e2e_flows.py`) and headless browser smoke check (`scripts/e2e_browser_check.py`).
  - Multi-stage `Dockerfile`, `docker-compose.yml` (with optional `ollama` profile), and GitHub Actions CI (`.github/workflows/ci.yml`).

### Security
- `sqlglot`-based AST safety pre-filter paired with SQLite `mode=ro` URI, strict SQLite authorizer callback, and isolated child-process execution timeouts.
- AST-validated Python analytics sandbox (`verdict/verifier/python_sandbox.py`) executing under `python -I`, blocking unsafe imports, `eval`/`query`/`exec`/`compile`, file I/O, and Pandas/NumPy disk methods, and enforcing 5,000-row and 4 MB serialized JSON output caps.
- Non-root container user (`verdict`) in `Dockerfile` and tenant isolation across uploads, asks, threads, review items, and saved monitors.

### Verification
- Verified locally at release time: 355 backend tests passed (7 torch-dependent training tests skipped when `[train]` extra is absent), 24/24 offline v1 benchmark suite passed, `oxlint` 0 errors/0 warnings, production frontend bundle built cleanly, and 8/8 SPA routes verified via headless browser smoke test.

### Known Limitations
- Direct-query confidence relies on single-model self-agreement unless a second independent model is configured.
- Knowledge matching relies on word/TF-IDF similarity unless metric meanings are curated.
- External warehouse `/api/ask` NL-to-SQL profiling supports SQLite and uploaded CSV/XLSX/Parquet/SQLite files; external PostgreSQL connections are queried read-only through `/api/sql/run`.
- Local `docker build` was not executed when the host Docker daemon was inactive; container build verification runs in GitHub Actions CI.
