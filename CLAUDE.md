# CLAUDE.md

See **[AGENTS.md](AGENTS.md)**. This project keeps its agent context in one file, so every tool
(Claude Code, Codex, Cursor, Aider, Zed) reads the same thing and the two cannot drift.

Read it before changing anything, especially the "Invariants that were violated during development"
section. It lists bugs that already shipped once. They all look like reasonable code, which is why
they came back.

Claude Code specifics:

- `bash scripts/check.sh` is the whole pre-PR gate (about 10 s). In cloud sessions a Stop hook
  runs it and sends you back until it passes.
- The `verify` skill loads the built extension into a headless Chromium and checks it the way a
  user would. Use it before opening a PR.
- Bump the version on every change that ships: `package.json`, `public/manifest.json` and a
  `CHANGELOG.md` release with its compare link. `check.sh` fails if you forget.
- `REVIEW.md` says what a code review should look for here.

## Design decisions

While implementing something, keep a running list of the taste and design decisions you run into that weren't in my prompt. Output them for me at the end, along with the other options you considered for each one.
