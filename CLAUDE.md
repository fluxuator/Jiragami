@AGENTS.md

## Requirements maintenance (.dev/TASKS.md)

- `.dev/TASKS.md` is the single list of Jiragami requirements, with IDs, checkboxes, sources and
  acceptance criteria. Keep it current.
- Update `.dev/TASKS.md` in the same turn whenever requirements change, a feature is requested, or existing behavior is
  modified. Add a new requirement under its feature prefix with the next free ID. Never reuse an ID.
- A removed or replaced requirement moves to the SUP or REJ section and keeps its ID. Later decisions override earlier
  ones.
- Mark an item `Inferred` until the user confirms it. Document known bugs under BUG and open questions under OPN.
- Check a box only when the work is implemented and the automated checks pass. Live Jira checks stay open under VER
  until they are run.
- Plain English only in `.dev/TASKS.md`, with no em dashes or en dashes.

- `.dev/` is gitignored. Requirements and audits go there, never into the repository. Superpowers files stay in their
  default folders (`docs/superpowers/`, `.superpowers/`) and are not committed.

## Project reference

- `.dev/ARCHITECTURE.md` describes module boundaries, title prefix data flow, dev profile isolation and invariants.
- `.dev/REFACTORING.md` records the audit baseline, quality gates and remaining refactoring candidates.
