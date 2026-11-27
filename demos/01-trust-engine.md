# Demo 01: Trust Engine End-to-End Trace

This walkthrough traces how Verdict executes a natural-language question against `examples/sales.csv`, verifies every candidate SQL query in isolated read-only processes, checks agreement and sanity invariants, and renders a structured verdict.

- **Engine modules:** [`verdict/engine/`](../verdict/engine/)
- **Trace CLI:** [`scripts/trace_ask.py`](../scripts/trace_ask.py)
- **Single-question CLI:** [`scripts/ask.py`](../scripts/ask.py)
- **Sample dataset:** [`examples/sales.csv`](../examples/sales.csv)

## 1. Pipeline Overview

```
User Question + examples/sales.csv
  |
  v
Step 0  ingest.py    Convert CSV to a read-only SQLite file (original CSV untouched)
  |
  v
Step 1  profiler.py  Extract schema DDL, row counts, NULL rates, bounds (privacy-safe)
  |
  v
Step 2  generate.py  Build prompt (allows CANNOT_ANSWER) and send n=8 requests via llm.py
  |
  v
Step 3  group.py     Run all SQL candidates in isolated mode=ro subprocesses; group equal results
  |
  v
Step 4  repair.py    Probe literal mismatches or errors and run bounded self-repair if needed
  |
  v
Step 5  sanity.py    Check non-empty, Cartesian join fan-out, numeric ranges, sensitivity
  |
  v
Step 6  trust.py     Assign trusted / review / reject using verdict/engine/thresholds.json
```

**Privacy guarantee:** SQL calculation always executes locally on the database. Cloud prompt paths omit raw cell rows and sampled distinct literals (`include_values=False`).

## 2. Running Locally

Execute from the repository root after activating the virtual environment:

```bash
# Step-by-step interactive trace (offline deterministic mode, no API key required)
.venv/bin/python scripts/trace_ask.py examples/sales.csv "What is the total sales in Pune?" --offline --pause

# Non-interactive run showing all candidate attempts
.venv/bin/python scripts/ask.py examples/sales.csv "What is the total sales in Pune?" --show-attempts
```

With a live model configured in `.env` (for example `GEMINI_API_KEY` or local Ollama `verdict-qwen`), omit `--offline` and pass `--model`:

```bash
.venv/bin/python scripts/trace_ask.py examples/sales.csv "What is the total sales in Pune?" --model gemini-2.5-flash --pause
```

## 3. Sample Dataset (`examples/sales.csv`)

| Order Date | Amount | City | Product |
|---|---|---|---|
| 2024-01-05 | 50000 | Pune | Laptop |
| 2024-01-09 | 20000 | Mumbai | Phone |
| 2024-02-11 | 60000 | Pune | Laptop |
| 2024-02-15 | 15000 | Delhi | Tablet |
| 2024-03-02 | 40000 | Pune | Phone |
| 2024-03-20 | 30000 | Mumbai | Laptop |

For `"What is the total sales in Pune?"`, valid SQL `SELECT SUM(amount) FROM sales WHERE city = 'Pune'` yields `150000` across the matching rows and achieves `trusted` once agreement satisfies `thresholds.json` and deterministic sanity checks pass.

## 4. Curated v1 Multi-Category Benchmark

To test direct queries, case-mismatch self-repair, unanswerable concept rejection, Cartesian/range/literal sanity traps, and multi-step SQL + Python investigations in one command:

```bash
.venv/bin/python scripts/eval_v1.py --mode offline --attempts 4 --out /tmp/v1_eval_report.json
```
