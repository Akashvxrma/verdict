# Contributing to Verdict

Thank you for contributing to Verdict.

## Local Setup

Requires Python 3.11 or 3.12, [`uv`](https://docs.astral.sh/uv/), and Node.js 22 (or 20+).

```bash
make install
```

Or manually:

```bash
uv sync --extra app --extra dev --extra duckdb --extra postgres
cd frontend && npm ci && cd ..
```

## Development Workflow

1. Fork [`Akashvxrma/verdict`](https://github.com/Akashvxrma/verdict) and create a topic branch from `main`.
2. Keep `docs/API.md`, FastAPI routes/schemas (`verdict/api/`), the Python SDK (`clients/python/`), and TypeScript types (`frontend/src/lib/types.ts`) synchronized whenever API payloads change.
3. Add or update unit/integration tests for every bug fix, security control, or feature.
4. Open a pull request against `main` using the PR template.

## Required Verification Gates

Every pull request must pass all local checks and CI gates before merge:

```bash
# Lint (ruff + oxlint) and static types (mypy + tsc -b)
make lint
make typecheck

# Backend unit, security, and API E2E tests
make test

# Deterministic benchmark, mutation suite, and regression gate
uv run python -m verdict.eval.benchmark
uv run python -m verdict.eval.mutations
uv run python -m verdict.eval.regression_gate --split all --workers 4 --out /tmp/verdict_gate

# Frontend unit tests and production build
make test-web
make build

# Python SDK checks
uv run --directory clients/python --extra dev pytest
uv run --directory clients/python --extra dev ruff check .
uv run --directory clients/python --extra dev mypy
```

## Style & Hygiene Rules

- **Zero emojis or decorative symbols:** do not use emojis in source code, comments, logs, docs, or commit messages.
- **No secrets or local paths:** never commit `.env`, API keys, passwords, database dumps (`.sqlite`/`.db`), model weights (`.gguf`), or user-specific home paths.
- **Clean commit messages:** keep commit messages descriptive without AI attribution trailers.
