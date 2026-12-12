## Summary
Describe the changes in this pull request and link any related issue.

## Verification Checklist
- [ ] `make lint` (`ruff check verdict scripts tests` and `oxlint --deny-warnings`) passes with 0 errors and 0 warnings
- [ ] `make typecheck` (`mypy` and `tsc -b`) passes cleanly
- [ ] `make test` (`pytest -q`), `verdict.eval.benchmark`, and `verdict.eval.mutations` pass
- [ ] `python -m verdict.eval.regression_gate --split all --workers 4 --out /tmp/verdict_gate` passes
- [ ] `make test-web` and `make build` pass cleanly
- [ ] `clients/python` SDK tests, `ruff`, and `mypy` pass (if SDK touched)

## Security & Hygiene Checklist
- [ ] Synchronized `docs/API.md`, backend schemas/routes, `clients/python/`, and `frontend/src/lib/types.ts` (if API changed)
- [ ] Added or updated regression tests for fixes or new behavior
- [ ] Confirmed zero emojis, zero secrets/API keys, zero personal home paths, and no runtime database artifacts staged
