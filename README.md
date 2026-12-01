# Verdict

**Autonomous, verifiable AI Data Analyst and text-to-SQL trust platform (`v1.1.0`).**

Verdict turns natural-language data analysis from unverified guesses into an auditable pipeline. Every generated query runs inside an isolated read-only sandbox, results undergo deterministic sanity and sensitivity checks, complex root-cause questions decompose into multi-step SQL + AST-guarded Python analyses, and every narrative figure binds directly to a verified result cell.

See [`docs/API.md`](docs/API.md) for the HTTP/JSON contract, [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for local and container deployment, [`CHANGELOG.md`](CHANGELOG.md) for release notes, [`CONTRIBUTING.md`](CONTRIBUTING.md) for contributor guidelines, and [`SECURITY.md`](SECURITY.md) for security policy.

## Architecture

```
+-----------------------------------------------------------------------+
|  React 19 + Tailwind SPA (frontend/)                                  |
|  Multi-turn Ask, Receipt, AutoChart, Review Queue, Saved Monitors     |
+-----------------------------------+-----------------------------------+
                                    | HTTP / JSON (/api/*)
                                    v
+-----------------------------------------------------------------------+
|  FastAPI Backend (verdict/api/)                                       |
|  Auth & Credits, Thread History, Knowledge Store, Reviews & Monitors  |
+-----------------------------------+-----------------------------------+
                                    |
                                    v
+-----------------------------------------------------------------------+
|  Autonomous Engine (verdict/engine/)                                  |
|  Profiler -> Prompt Builder -> Self-Repair -> Sanity & Perturbation   |
|  -> Multi-Step Planner -> Cell-Bound Narrative -> Scheduled Monitor   |
+-------------------+-------------------------------+-------------------+
                    |                               |
                    v                               v
+-----------------------------------+   +-------------------------------+
| Read-Only SQL Execution Sandboxes |   | AST-Guarded Python Sandbox    |
| SQLite (mode=ro + authorizer)     |   | Isolated subprocess (-I)      |
| DuckDB / PostgreSQL (READ ONLY)   |   | pandas, numpy, scipy, capped  |
+-------------------+---------------+   +---------------+---------------+
                    |                                   |
                    +-----------------+-----------------+
                                      v
                        SQLite App Store (data/app.db)
```

## Key Capabilities

- **Live streaming progress & multi-turn analytical threads (`POST /api/ask/stream`, `GET /api/threads`):** Server-Sent Events stream real-time analysis stages (`profiling`, `generating`, `executing`, `repairing`, `verifying`, `investigating`, `narrating`) with conversational follow-ups, one-click schema-grounded follow-up suggestions (`suggested_followups`), and full Thread Brief Markdown export.
- **Interactive workbench & dataset management (`Data`, `History`, `Admin`, `AutoChart`):** switch between valid bar/line/scatter chart modes, export charts as SVG, run read-only ad-hoc queries with CSV export in the SQL Workbench, delete user-uploaded databases (`DELETE /api/databases/{id}`), browse grouped conversation threads, inspect live server health, and manage the Answer Cache (`/api/admin/cache`).
- **Read-only local schema profiling & privacy boundary (`verdict/engine/profiler.py`, `verdict/connectors/postgres.py`):** computes row counts, NULL rates, min/max bounds, low-cardinality distinct values, and explicit/inferred foreign keys (including PostgreSQL `pg_class.reltuples` and `information_schema` FKs) cached by DB SHA-256. Cloud model prompts never receive raw rows or sampled column values; local Qwen receives full schema/value context.
- **Bounded inspect-plan-repair loop (`verdict/engine/repair.py`):** automatically detects execution errors, empty results, NULL scalars, filtered `COUNT(*) = 0` queries, and filter literal casing/spelling mismatches, probing and repairing up to `VERDICT_REPAIR_MAX_ITERS` times.
- **Sanity, ambiguity & anti-memorization checks (`verdict/engine/sanity.py`, `verdict/verifier/perturb.py`, `verdict/engine/ambiguity.py`):** flags Cartesian/multiplicative join fan-out, out-of-range counts or percentages, missing domain schema concepts, genuine two-meaning SQL splits with inline disambiguation, and table-ignoring constant literals via DDL-only schema clones and synthetic probe rows.
- **Multi-step analytical planner & Python sandbox (`verdict/engine/planner.py`, `verdict/verifier/python_sandbox.py`):** plans SQL + Python statistical analyses (variance decomposition, anomaly detection, correlation) with AST allowlisting, disabled file I/O (`builtins.open`/`io.open` blocked), row caps (`5000`), and JSON output caps (`4 MB`).
- **Deterministic AutoChart & cell-bound narratives (`verdict/api/present.py`, `verdict/engine/narrative.py`):** infers line, bar, and scatter specs deterministically, verifies every number against `(step_id, row, col)` result cells, and supports Executive Brief Markdown (`.md`) export.
- **Scheduled anomaly monitors (`verdict/engine/monitor.py`, `/api/saved`):** monitors saved queries and deterministic investigation pipelines hourly, daily, or weekly with baseline drift alerts.
- **Multi-engine connectors & uploads (`verdict/connectors/`, `verdict/engine/ingest.py`):** supports CSV, XLSX, Parquet, and SQLite uploads plus read-only DuckDB (`.duckdb`/`.parquet`/`.csv`) and PostgreSQL (`VERDICT_POSTGRES_DSN`) querying.
- **Private local Qwen & Model Arena (`POST /api/arena/run`):** evaluates local trained Qwen (`verdict-qwen`), base Qwen, and optional outside models side-by-side in direct mode without heuristic masking.

## Quickstart

### 1. Local Development

Requires Python 3.11 or 3.12 and Node.js 22 (or 20+).

```bash
python3.11 -m venv .venv
source .venv/bin/activate
pip install -e ".[app,dev]"
# Optional: pip install -e ".[app,dev,duckdb,postgres]"

cp .env.example .env
# Edit .env to set VERDICT_ADMIN_EMAIL / VERDICT_ADMIN_PASSWORD and model endpoints

cd frontend
npm ci
npm run build
cd ..

uvicorn verdict.api.main:app --port 8000
```

When `frontend/dist` is present, FastAPI serves both `/api/*` and the React SPA at `http://localhost:8000`. During active frontend development, run `cd frontend && npm run dev` on port `5173`.

### 2. Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

To run a self-contained Ollama container alongside Verdict, use the `ollama` profile and set `VERDICT_QWEN_URL=http://ollama:11434/v1` (or `http://host.docker.internal:11434/v1` when using Ollama on the Docker host):

```bash
docker compose --profile ollama up --build
```

To bake optional DuckDB and PostgreSQL connector drivers into the image:

```bash
docker build --build-arg EXTRAS="app,duckdb,postgres" -t verdict:v1.1.0 .
```

## Evaluation & Honest Benchmarks

- **Measured BIRD dev (1,534 questions, execution accuracy):**
  - Qwen2.5-Coder-1.5B Base: `24.6%`
  - Verdict SFT v2 (1.5B): `43.5%` (+353 recovered vs -64 lost, McNemar p ~ 1.7e-49)
  - BIRD ground-truth SQL audit (`verdict/audit`): `1,531 / 1,534` (`99.8%`) executed cleanly.
- **Curated v1 Autonomous Suite (`verdict/eval/v1_suite.py`, `scripts/eval_v1.py`):**
  - 24 benchmark tasks across `examples/sales.csv` and a 4-table e-commerce schema (`direct_clean`, `self_repair`, `unanswerable`, `ambiguity_and_sanity`, `investigation`), reporting per-category Wilson 95% confidence intervals and `p50`/`p95` latencies.
  - `--mode offline` runs deterministic mock writers for CI regression gating (offline mock pass rates validate pipeline logic and safeguards, not live LLM accuracy, and are never written to `results/results.json`).
  - `--mode live --provider {ollama,openai,gemini}` measures real model endpoints and optionally writes `tested_trust` and `arena_models` to `results/results.json` when `--write-results` is passed.

## Verification Commands

```bash
# Full backend unit, security, and API E2E suite
.venv/bin/pytest -q

# Curated 24-case offline benchmark gate
.venv/bin/python scripts/eval_v1.py --mode offline --attempts 4 --out /tmp/v1_eval_report.json

# Frontend lint and production bundle
cd frontend && npm run lint && npm run build && cd ..

# Headless browser smoke check across core SPA routes
.venv/bin/python scripts/e2e_browser_check.py
```

## Known Limitations & Disclaimer

- Direct query confidence still relies on single-model self-agreement when no independent second model is configured; shared semantic misunderstandings across attempts can still agree.
- Knowledge matching relies on word/TF-IDF similarity unless canonical metric meanings are curated.
- External warehouse `/api/ask` NL-to-SQL profiling currently targets SQLite and uploaded CSV/XLSX/Parquet/SQLite datasets; external PostgreSQL connections via `VERDICT_POSTGRES_DSN` are supported read-only on `/api/sql/run`.
- DuckDB and PostgreSQL drivers (`duckdb`, `psycopg[binary]`) and GPU training packages (`torch`, `transformers`, `peft`, `trl`) are optional extras.

Verdict is a decision-support platform executing read-only SQL queries and restricted Python statistics. Validate critical business figures independently before production reliance.

## Maintainer & Repository

- **Author & Maintainer:** Akash Verma ([`@Akashvxrma`](https://github.com/Akashvxrma))
- **Repository:** [`github.com/Akashvxrma/verdict`](https://github.com/Akashvxrma/verdict)

## License

MIT — see [`LICENSE`](LICENSE). Copyright (c) 2026 Akash Verma.
