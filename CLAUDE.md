@AGENTS.md

## Requirements maintenance (TASKS.md)

- `TASKS.md` in the project root is the single list of Jiragami requirements, with IDs, checkboxes, sources and
  acceptance criteria. Keep it current.
- Update `TASKS.md` in the same turn whenever requirements change, a feature is requested, or existing behavior is
  modified. Add a new requirement under its feature prefix with the next free ID. Never reuse an ID.
- A removed or replaced requirement moves to the SUP or REJ section and keeps its ID. Later decisions override earlier
  ones.
- Mark an item `Inferred` until the user confirms it. Document known bugs under BUG and open questions under OPN.
- Check a box only when the work is implemented and the automated checks pass. Live Jira checks stay open under VER
  until they are run.
- Plain English only in `TASKS.md`, with no em dashes or en dashes.

## Project reference

- `ARCHITECTURE.md` describes module boundaries, title prefix data flow, dev profile isolation and invariants.
- `REFACTORING.md` records the audit baseline, quality gates and remaining refactoring candidates.
- `pnpm check` runs format check, lint, types, tests and the production build.
