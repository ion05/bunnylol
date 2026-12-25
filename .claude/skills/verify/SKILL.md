---
name: verify
description: Check a change to the BunnyLol extension by building it, loading dist/ into a headless Chromium and driving it like a user (address-bar redirects, options page, popup). Use before committing or opening a PR.
---

# Verify a change to BunnyLol

Works from a fresh clone, in a cloud session or on a Mac, with no secrets and no network.
It never touches the browser Aayan uses: everything runs in a throwaway Chromium profile.

1. **Checks.** `bash scripts/check.sh`. It installs dependencies if needed, then runs lint,
   tests and the build (which typechecks), and checks the icons, invariants 11 and 14 (which
   have no test), and that the version agrees everywhere and was bumped if anything that ships
   changed. Fix anything it reports first.

2. **Drive the built extension.**
   `node .claude/skills/verify/drive.mjs /tmp/bunnylol-verify [query | 'query=>host' ...]`
   It loads `dist/` unpacked into Playwright's Chromium, waits for the install path to register
   the DNR rules, screenshots the welcome screen, Shortcuts, Settings and the popup, then types
   real Chrome address-bar searches (`google.com/search?q=…&sourceid=chrome&ie=UTF-8`) through
   the real rules and prints where each lands. Web requests get a stub page, so it is offline.
   It always checks `gh facebook/react` → github.com and the `\` escape → a plain search. Add the
   queries your change affects, with `=>host` to assert where they must land.
   Open the screenshots of the screens you touched and check the change is there and nothing
   around it moved.

3. **Try something that should fail**, so you know the check can fail: pass a wrong host
   (`'npm vite=>github.com'`) and confirm it prints FAIL and exits 1.

4. **Content scripts** (Amazon, Goodreads, X, ChatGPT, Google Calendar). Those sites are not
   reachable from the cloud. Save the real page HTML (Firecrawl `rawHtml`), add a
   `ctx.route` for that URL in a copy of `drive.mjs` that serves it, open the URL, and screenshot
   the button. Calendar needs a signed-in account, so its last check is by hand on the Mac.

5. **Report** the check output, the landing URLs, the screenshot paths of the screens you
   touched, and the failing case's result.

No localhost server is needed: the extension's own pages load from `chrome-extension://`. If a
change ever does need one, start it through portless (Aayan's rule for every localhost server).

Loading the build into Aayan's real browser (`~/Desktop/coding/bunnylol/dist` on the Mac, with a
private add-on in it that a plain `pnpm build` wipes) is a separate step this skill does not do.
