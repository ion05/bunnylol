# Review instructions

BunnyLol is a Chrome MV3 extension that rewrites address-bar searches into shortcut destinations.
Failure here means a user's search goes somewhere wrong or nowhere: a redirect loop, a command
that swallows an ordinary search with no escape, rules left half-registered, a lost or corrupted
profile on import, or user text reaching the DOM as HTML. Those are always Important.

- Read the numbered invariants in `AGENTS.md` first. A change that touches one needs its guard
  test still passing unchanged; a diff that edits or deletes one of those tests is Important on
  its own, whatever the reason given.
- A claim about behaviour needs a file and a line as evidence.
- If a bug is part of a pattern (every handler, every registry row), say so, so every case gets
  fixed.
- `src/lib/resolve.ts` and `src/lib/suggest.ts` stay pure: no `chrome.*`, no DOM. The rest of
  `src/lib` and `src/options/model` must still import under Node: no `document` and no
  `chrome.*` at module scope.
- DNR changes (`src/lib/dnr/**`): check priorities stay redirect < escape < allow, the regex
  still consumes the whole URL tail, and a refused rule still fails closed.
- New permissions belong in `optional_permissions`, never `permissions` (Chrome disables the
  extension for existing users until they accept).
- New runtime dependencies are not allowed; new dev dependencies need a stated reason.
- UI sheets take colours and sizes from `design/tokens.css`; never `color: var(--accent)`.
- Every change to what ships bumps the version in `package.json`, `public/manifest.json` and
  `CHANGELOG.md` (feature = minor, fix = patch).
- Skip `pnpm-lock.yaml`, `dist/`, `public/icons/*.png`, `design/canvas/`, and what
  `scripts/check.sh` already checks (lint, types, tests, build, icons, invariants 11 and 14,
  version agreement).
- Style and naming are a Nit. Report five of those at most.
