# AirAware — working rules

## Git commits
- Commit as the repository owner. Use the repo's git config for author identity.
- Never pass `--author`, and never override `user.name` / `user.email` (no `-c user.name=...`, no `git config` changes, no env-var overrides).
- Keep `Co-Authored-By:` trailers in commit messages.

## Browser use
- Use the browser only for localhost and the owner's own deployed sites (to screenshot and verify our own work).
- Don't browse elsewhere or act in any logged-in session without asking first.

## Project
- `backend/` — Python analytical engine + FastAPI (`backend/airaware`). Data pipeline: `python -m airaware.pipeline.build`.
- `frontend/` — Next.js (App Router, TypeScript, Tailwind, MapLibre GL).
- Analytical logic lives in the backend only; the frontend renders API results.

## Scientific integrity (non-negotiable)
- Never fabricate observations, costs, health outcomes, or uncertainty intervals.
- Missing data is never treated as zero; it is shown explicitly.
- Every displayed number carries an evidence class: observed, derived, modeled, hypothetical.
- Resolution is country-level unless a dataset states otherwise; never imply finer precision.
- Software tests passing ≠ scientific validation. Say so.
