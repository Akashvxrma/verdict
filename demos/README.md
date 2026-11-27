# Demos

Walkthroughs showing how Verdict runs SQL verification, self-repair, multi-step investigations, and evaluation pipelines locally from the repository root.

| # | Topic | Guide | Status |
|---|---|---|---|
| 01 | Trust engine trace (`examples/sales.csv` -> 8 attempts -> `trusted` / `review` / `reject`) | [01-trust-engine.md](01-trust-engine.md) | Available |
| 02 | Curated 24-case v1 offline evaluation (`scripts/eval_v1.py --mode offline`) | Run `.venv/bin/python scripts/eval_v1.py --mode offline --attempts 4 --out /tmp/v1_eval_report.json` | Available |
| 03 | Full-stack FastAPI + React SPA smoke check (`scripts/e2e_browser_check.py`) | Run `.venv/bin/python scripts/e2e_browser_check.py` after `cd frontend && npm run build` | Available |

Run all commands from the repository root (`./`).
