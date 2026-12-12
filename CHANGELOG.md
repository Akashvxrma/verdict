# Changelog

All notable changes to Verdict are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2026-12-12

### Added
- **Three-Agent Trust Architecture (`verdict/agents/`, `verdict/trust/`):** Replaced single-model agreement voting with independent Analyst, Challenger, and Evidence Verifier agents paired with a deterministic trust engine (`ALLOW` / `REVIEW` / `BLOCK`) enforcing SQL policy, table/column permissions, semantic contracts, join grain, invariants, and immutable SHA-256 receipts (`GET /api/receipts/{id}`).
- **Semantic Contracts & Tenant Intelligence Profiles (`verdict/engine/contracts.py`, `verdict/intelligence/`):** Drafts, versioning, four-eyes approval, YAML import/export (`/api/contracts`), per-role model rosters, vendor allowlists, and evaluated tenant profile rollouts (`/api/profiles`).
- **Permission-Aware Document RAG (`verdict/engine/documents.py`, `verdict/store/vectors.py`):** Upload PDF, Markdown, and text documents with per-document ACLs (`/api/knowledge/documents`), background chunking/embedding, SQLite and PostgreSQL 16 + `pgvector` retrieval, and chunk hashes in receipts.
- **Enterprise Multi-Tenancy, RBAC & OIDC SSO (`verdict/store/`, `verdict/rbac.py`, `verdict/api/sso.py`):** Organization scoping, PostgreSQL 16 Row-Level Security migrations (`0001`–`0005`, `verdict-migrate`), Fernet credential encryption (`verdict/secretbox.py`), log redaction (`verdict/redact.py`), audit retention (`/api/audit`), API keys (`vk_...`), and OIDC + PKCE single sign-on with DNS domain verification.
- **Tenant Data Source Connectors (`verdict/connectors/`, `/api/connections`):** Added encrypted connection registry and read-only adapters for PostgreSQL, Snowflake, BigQuery, and Databricks alongside SQLite and DuckDB.
- **External Verification API & Python SDK (`POST /v1/verify`, `clients/python/`):** Versioned verification endpoint and typed sync/async `verdict-client` Python SDK (`VerdictClient`, `AsyncVerdictClient`).
- **Frontend v2 (`frontend/`):** Expanded React 19 + TypeScript SPA with Trust Center, Contracts, Agents, Profiles, Connections, Audit Log, Performance, Organization, Replay, and native `node --test` UI test suite.
- **Observability, Operations & CI Regression Gate:** Prometheus `/metrics`, `/ready`, structured JSON logging with request IDs, Grafana dashboards and alert rules (`docker/monitoring/`), PostgreSQL backup/restore verification (`scripts/restore_check.sh`), DemoShop 105-question exam (`examples/demo_shop/`, `verdict/eval/pipeline_eval.py`), mutation suite, and `ruff` + `mypy` enforcement.

### Changed
- Retired the v1 agreement-voting engine into `verdict/eval/legacy/` for historical benchmark comparison only.
- Unified repository ownership, MIT licensing, package metadata (`2.0.0`), security advisories, and documentation under [`Akashvxrma/verdict`](https://github.com/Akashvxrma/verdict).

## [1.1.0] - 2026-11-28

### Added
- **Live SSE Streaming and Follow-Ups:** Added `POST /api/ask/stream` (`stage`, `done`, `error` Server-Sent Events) backed by `on_stage` callbacks, schema-grounded `suggested_followups`, and multi-turn `toThreadBrief` Markdown export.
- **Interactive UI and Workbench Polish:** Added chart mode switching (`Bar | Line | Scatter`) and SVG download in `AutoChart.tsx`, `DELETE /api/databases/{id}` upload deletion, read-only SQL Workbench with CSV export, grouped `GET /api/threads` history, Answer Cache controls, and `/api/health` sidebar indicator.
- **Engine, Connector and Lifecycle Polish:** Added domain synonym expansion in `verdict/engine/knowledge.py`, PostgreSQL FK and row-count extraction, and graceful worker pool shutdown with SSE stream cancellation propagation.

## [1.0.0] - 2026-11-28

### Added
- Initial autonomous AI data analyst platform: read-only SQLite/DuckDB/PostgreSQL sandboxes, local schema profiler, bounded self-repair loop, deterministic sanity and perturbation checks, multi-step SQL + AST-guarded Python planner, cell-bound executive narratives, scheduled anomaly monitors, React 19 SPA, Docker Compose setup, and GitHub Actions CI.
