#!/bin/bash
# Everything that must pass before a PR, in one command. Runs from a fresh clone on Ubuntu or
# macOS, by hand, in cloud sessions and in the Claude Stop hook. About 15 seconds warm.
# Usage: bash scripts/check.sh
set -u
cd "$(dirname "$0")/.." || exit 1

failed=()
log=$(mktemp)
trap 'rm -f "$log"' EXIT
# Run one check quietly; print its output only when it fails.
run() {
  local name="$1"; shift
  echo "==> $name"
  if "$@" >"$log" 2>&1; then
    echo "    ok"
  else
    tail -n 40 "$log" | sed 's/^/    /'
    echo "    FAILED: $name"
    failed+=("$name")
  fi
}

# Install only when node_modules is missing or older than the lockfile. Never `npm install`:
# it writes a second lockfile.
if [ ! -f node_modules/.modules.yaml ] || [ pnpm-lock.yaml -nt node_modules/.modules.yaml ]; then
  echo "==> pnpm install"
  pnpm install --frozen-lockfile --reporter=silent || { echo "pnpm install failed"; exit 1; }
fi

# The same gate CI runs. `pnpm build` already runs `tsc --noEmit`, so typecheck is not repeated.
run "lint (eslint + prettier)" pnpm -s lint
run "test" pnpm -s test
run "build (icons + typecheck + vite)" pnpm -s build

# The build repaints the icons from design/tokens.css; committed PNGs must match.
run "icons match the generator" git diff --quiet --exit-code -- public/icons

# Invariant 14 has no test: a crossorigin or modulepreload tag in a built page breaks preloading
# on chrome-extension:// pages.
no_crossorigin() {
  local hits
  hits=$(grep -lE 'crossorigin|modulepreload' dist/*.html)
  [ -z "$hits" ] || { echo "    crossorigin/modulepreload in: $hits (see vite.config.ts)"; return 1; }
}
run "no crossorigin in built pages (invariant 14)" no_crossorigin

# Invariant 11 has no test: user text reaches the DOM only through textContent/createElement.
# Reading innerHTML is fine; writing HTML strings is not.
no_html_writes() {
  local hits
  hits=$(grep -rnE '\.(inner|outer)HTML[[:space:]]*\+?=[^=]|insertAdjacentHTML|document\.write' src)
  [ -z "$hits" ] || { echo "$hits" | sed 's/^/    /'; echo "    use textContent / el() instead"; return 1; }
}
run "no HTML string writes (invariant 11)" no_html_writes

# One version everywhere: package.json, the manifest Chrome reads, and a CHANGELOG release.
versions_agree() {
  local pkg man
  pkg=$(node -p "require('./package.json').version")
  man=$(node -p "require('./public/manifest.json').version")
  [ "$pkg" = "$man" ] || { echo "    package.json $pkg but public/manifest.json $man"; return 1; }
  grep -q "^## \[$pkg\]" CHANGELOG.md || { echo "    CHANGELOG.md has no '## [$pkg]' heading"; return 1; }
  grep -q "^\[$pkg\]: " CHANGELOG.md || { echo "    CHANGELOG.md has no [$pkg] compare link"; return 1; }
}
run "versions agree" versions_agree

# Every change to what ships bumps the version (semver): the working tree against where it left
# master. Skipped when origin/master is unknown (a shallow or offline clone).
base=$(git merge-base HEAD origin/master 2>/dev/null)
version_bumped() {
  local shipped old new
  shipped=$(git diff --name-only "$base" -- src public '*.html' vite.config.ts | head -5)
  [ -n "$shipped" ] || return 0
  old=$(git show "$base:package.json" | node -p "JSON.parse(require('fs').readFileSync(0)).version")
  new=$(node -p "require('./package.json').version")
  [ "$old" != "$new" ] || { echo "    shipped files changed since master but the version is still $new:"; echo "$shipped" | sed 's/^/      /'; return 1; }
}
if [ -n "$base" ]; then
  run "version bumped for a shipped change" version_bumped
fi

echo
if [ ${#failed[@]} -eq 0 ]; then
  echo "All checks passed."
else
  echo "Failed: ${failed[*]}"
  exit 1
fi
