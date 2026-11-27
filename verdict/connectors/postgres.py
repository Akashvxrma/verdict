"""Optional read-only Postgres connector using SET TRANSACTION READ ONLY."""

from __future__ import annotations

import importlib
import os
import time

import sqlglot

from verdict.verifier.execute import MAX_ROWS
from verdict.verifier.safety import looks_dangerous
from verdict.verifier.types import ExecutionResult


def postgres_available() -> bool:
    try:
        importlib.import_module("psycopg")
        return True
    except Exception:
        return False


def _transpile_to_postgres(sql: str) -> str:
    try:
        return sqlglot.transpile(sql, read="sqlite", write="postgres")[0]
    except Exception:
        return sql


class PostgresConnector:
    """Read-only PostgreSQL analytical connector when psycopg and DSN are configured."""

    engine = "postgres"

    def __init__(self, dsn: str | None = None):
        self.dsn = dsn or os.environ.get("VERDICT_POSTGRES_DSN", "")

    def execute(self, sql: str, timeout_s: float = 5.0) -> ExecutionResult:
        start = time.perf_counter()

        def ms() -> float:
            return round((time.perf_counter() - start) * 1000, 2)

        if looks_dangerous(sql):
            return ExecutionResult(status="blocked", error="rejected by read-only AST filter", elapsed_ms=ms())
        if not self.dsn:
            return ExecutionResult(status="error", error="Postgres DSN is not configured.", elapsed_ms=ms())

        try:
            psycopg_mod = importlib.import_module("psycopg")
        except Exception:
            return ExecutionResult(
                status="error",
                error="psycopg is not installed; install psycopg to query PostgreSQL.",
                elapsed_ms=ms(),
            )

        pg_sql = _transpile_to_postgres(sql)
        timeout_ms = max(250, int(timeout_s * 1000))
        try:
            with psycopg_mod.connect(self.dsn) as con:
                with con.cursor() as cur:
                    cur.execute("SET TRANSACTION READ ONLY")
                    cur.execute(f"SET LOCAL statement_timeout = {timeout_ms}")
                    cur.execute(pg_sql)
                    if cur.description is None:
                        return ExecutionResult(status="error", error="no result set", elapsed_ms=ms())
                    cols = tuple(d[0] for d in cur.description)
                    rows = tuple(tuple(r) for r in cur.fetchmany(MAX_ROWS))
                    truncated = len(rows) == MAX_ROWS and cur.fetchone() is not None
                con.rollback()
            return ExecutionResult(status="ok", columns=cols, rows=rows, truncated=truncated, elapsed_ms=ms())
        except Exception as e:
            msg = str(e)
            denied = "read-only" in msg.lower() or "permission denied" in msg.lower()
            timed = "statement timeout" in msg.lower() or "canceling statement" in msg.lower()
            status = "blocked" if denied else ("timeout" if timed else "error")
            return ExecutionResult(status=status, error=f"{type(e).__name__}: {msg}", elapsed_ms=ms())

    def describe_schema(self, sample_rows: int = 0) -> str:
        res = self.execute(
            "SELECT table_name, column_name, data_type FROM information_schema.columns "
            "WHERE table_schema = 'public' ORDER BY table_name, ordinal_position"
        )
        if not res.ok:
            return ""
        grouped: dict[str, list[str]] = {}
        for tbl, col, dt in res.rows:
            grouped.setdefault(str(tbl), []).append(f"{col} {str(dt).upper()}")
        return "\n".join(f"{t}({', '.join(cols)})" for t, cols in grouped.items())

    def profile(self) -> dict:
        res = self.execute(
            "SELECT table_name, column_name, data_type FROM information_schema.columns "
            "WHERE table_schema = 'public' ORDER BY table_name, ordinal_position"
        )
        tables: dict[str, list[dict]] = {}
        if res.ok:
            for tbl, col, dt in res.rows:
                tables.setdefault(str(tbl), []).append({
                    "name": str(col), "type": str(dt), "null_pct": 0.0,
                    "distinct_count": 0, "min": None, "max": None, "top_values": [],
                })
        return {
            "database_id": "postgres",
            "hash": "",
            "tables": [{"name": t, "row_count": 0, "columns": cols} for t, cols in tables.items()],
            "relationships": [],
        }
