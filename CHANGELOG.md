# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.7.3] - 2026-12-29

### Fixed

- The **Ask Claude** and **Ask ChatGPT** buttons are back on X. X rebuilt its web app and the
  buttons no longer found any posts. They now read both X's new page and its old one.

## [1.7.2] - 2026-12-25

### Changed

- Development setup only, no change to the extension: one pre-PR check script
  (`scripts/check.sh`), a `verify` skill that drives the built extension in a headless Chromium,
  a Claude Code Stop hook, tighter Claude Code permissions, and `REVIEW.md`.

## [1.7.1] - 2026-12-25

### Changed

- The **Ask Claude** and **Ask ChatGPT** buttons cost X about a quarter of the main-thread time
  they did. Telling a reply from a main post walked every post's text once per div; it now walks
  it once.

## [1.7.0] - 2026-12-21

### Added

- **Blur event details** on Google Calendar: a button that blurs event titles, locations and
  guests but keeps their times, for sharing a screenshot of your availability.

## [1.6.2] - 2026-12-19

### Changed

- The **Ask Claude** and **Ask ChatGPT** buttons now sit on main posts only. On a post's own page
  just the open post has them, not the replies under it or the thread above it; on the timeline,
  profiles and search, posts X marks "Replying to" go without.

## [1.6.1] - 2026-12-19

### Fixed

- **Ask ChatGPT** opened the first post you asked about every time after that. ChatGPT fills its
  box from the link only while its new-chat draft is empty, and the first link becomes that
  draft. A small script on chatgpt.com (`chatgpt-prefill.js`) now puts the right prompt in the box
  itself. It acts only on links the ChatGPT button opened, and stops as soon as you type or click.

## [1.6.0] - 2026-12-19

### Added

- **Ask ChatGPT** on X posts: a ChatGPT button (the OpenAI logo, in the page's text colour) right
  after the Claude one, sized and spaced like X's own icons. It offers the same menu (**Fact check
  this**, **Give me more context**, **Explain this simply**, **Show me the other side**, or your own
  question) and opens a new chatgpt.com chat in a new tab with the post's link, author and text
  filled in, ready to send.

### Changed

- The X content script is now `x-ask.js` (was `x-claude.js`), since it draws both buttons.

## [1.5.1] - 2026-12-18

### Fixed

- **Ask Claude** on X now uses the real Claude logo, and lines up with X's own Grok, Bookmark and
  Share icons: same icon size, same vertical centre, same spacing.

## [1.5.0] - 2026-12-18

### Added

- **Ask Claude** on X posts: a Claude button beside Grok's (or at the end of the reply, repost and
  like row when there is no Grok button). It opens a menu with **Fact check this**, **Give me more
  context**, **Explain this simply** and **Show me the other side**, plus a box for your own
  question, and starts a new claude.ai chat in a new tab with the post's link, author and text.
  The text goes along because Claude usually cannot open an x.com link itself.

## [1.3.0] - 2026-11-28

### Added

- **View on Amazon** on Goodreads book pages, the reverse of View on Goodreads. It opens the
  edition from its ISBN or ASIN, and becomes **Search on Amazon** (title + author, Books) when
  Goodreads lists neither.

## [1.2.0] - 2026-11-06

### Fixed

- **View on Goodreads** now shows up on Audible and Kindle pages that list no
  ISBN. BunnyLol hands Goodreads the Amazon ASIN instead, which it resolves to
  the same edition. The ISBN reader also keeps looking past the first
  "ISBN-13" it finds on the page, and checks the check digit, so a label with
  no number next to it no longer hides the button.

### Added

- On Amazon.com book pages, a **View on Goodreads** button next to the title.
  BunnyLol reads the ISBN off the product details (locally) and opens
  `goodreads.com/book/isbn/…` for that same book. Pages without an ISBN are
  left alone.
- **Suggest shortcuts**, on the Shortcuts page and the welcome screen. With
  your permission, BunnyLol reads the last 90 days of your history locally
  and offers a keyword for the sites you keep going back to that no shortcut
  reaches yet. Add opens the New shortcut form already filled in, × dismisses
  a site for good, and the toolbar popup lists up to three while its box is
  empty. `history` is an optional permission, asked for only when you click
  the button, so updating does not prompt or disable anything. The visits
  are never stored or sent; only the dismissed sites are kept, and exported.

## [1.1.0] - 2026-09-02

### Added

- `gr` (also `goodreads`): search books and reviews on Goodreads, filed under
  Search.
- `track <number>` (also `pkg`): one keyword for any parcel. BunnyLol reads
  the carrier (UPS, USPS, FedEx or DHL) off the shape of the number and opens
  that carrier's own tracking page. A number nobody recognises is searched
  for instead. A `dhl` shortcut joins `ups`, `fedex` and `usps`.
- **Start over**, in Settings → Data. It erases every shortcut, edit,
  section and setting, then runs the first-install setup again and opens the
  welcome screen, so the profile ends up exactly as a fresh install leaves it.
  Two clicks, the second one confirming.
- A first-run picker. Installing now opens a welcome screen that asks which
  packs of shipped shortcuts you want, and each pack unfolds to list the
  shortcuts a tick turns on. Search, Developer and AI are ticked. Every other
  pack is offered unticked, and its shortcuts start switched off: Google,
  Microsoft, Social, Productivity, and Purdue under "Optional packs". The
  screen states the first-word rule and the escape prefixes before any
  shortcut can surprise you, and closing the tab keeps the ticked set. A
  **Shortcut packs** screen in Settings asks the same question again later.
- One edit form for every shortcut. Shipped shortcuts and your own now have
  the same actions, an Edit icon and a Delete icon then the on/off switch,
  and the same form. Reset refills that form from the shipped definition, or,
  for your own shortcuts, from what you last saved.
- Deleting a shipped shortcut. It leaves the list and the address bar, and
  your edits to it are kept, so **Reset to defaults**, **Start over** or
  importing an older export with **Replace everything** brings back the
  shortcut you had. There is no per-shortcut restore. Switching a shortcut
  off, rather than deleting it, is the reversible one.
- Sections. Any shortcut can go in any section, shipped sections can be
  renamed, and you can create and delete your own from Settings or from the
  form's section menu. Deleting a section moves its members to My shortcuts
  rather than deleting them.
- Collapsible groups in the shortcut list, with Collapse all and Expand all.
  Each profile remembers its own state, and filtering expands the groups
  until you clear the filter. Switched-off shortcuts are not listed in their
  section: they are all in one **Hidden shortcuts** group at the foot of the
  page, folded by default, and switching one back on returns it to its
  section. In that group they are gathered under the section they came from,
  and each of those runs has one button that switches all of it back on:
  **Turn on all of Developer** when none of the section is on, **Turn on the
  rest of Developer** when part of it already is. **Turn them all on** empties
  the group when more than one section is in it.
- Export format 2, which carries edits, deletions and sections. Files written
  by the previous format still import.
- `pnpm package`: a deterministic, zero-dependency release zip with
  `manifest.json` at its root and no sourcemaps.
- GitHub Actions CI running typecheck, tests, build and the release packer,
  plus an icon-drift check. Also the MIT License and a PRIVACY file.

### Changed

- A complete visual refresh onto one token set (`design/tokens.css`), shared
  by the options page, the popup and the extension icon: flat surfaces, a
  single warm-sand accent, and system light and dark with no toggle. Inter
  now ships with the extension as a bundled font file rather than being
  requested from the network.
- Per-shortcut key rebinding (`keyOverrides`) is folded into the new edit
  layer, so you edit keys in the same form as everything else. Existing
  stored state and exports are migrated on read.
- The `media` category is gone. A shortcut's category is now an open section
  id rather than a closed union.
- Shipped shortcuts are now grouped into packs that the first run asks about,
  so a fresh install has only Search, Developer and AI switched on. Google,
  Microsoft, Social, Productivity and Purdue are all opt-in. The Brightspace
  and Gradescope handlers now read their host off the shortcut's own URL too,
  so rebinding one to another institution works.
- **Confirm before opening a shortcut** now stops the dispatch page and waits.
  It names the keyword that fired and the shortcut it matched, prints the URL
  it is about to open, and offers an Open button, which holds the focus, and
  the escape search. The 1.2 second toast it replaces navigated on its own,
  which is a delay rather than a confirmation.
- `web_accessible_resources` is narrowed to `go.html`. `go.js` and `assets/*`
  are same-origin subresources of an extension page and never needed an
  entry. Listing them exposed them, and the shipped sourcemaps, to the search
  engines.

### Removed
- The always-on rule-status pill. It now appears only when there is something
  to act on: partial coverage, a failed sync, or interception switched off. A
  healthy profile shows nothing, and neither does one whose only shortfall is a
  keyword you exempted yourself. When it does appear it says **Some keywords
  not intercepted** rather than counting keywords, since the count moved every
  time a shortcut was switched on or off and nobody acted on it. The numbers
  that do matter, what you exempted and what Chrome refused, are on the line
  under it and on the Settings coverage line.
- The `?` shortcut and the **Default AI** setting it read (`settings.defaultAi`).
  Pick the assistant with its own keyword instead: `c`, `gpt`, `gem` or `cc`.
- The **AI prompt templates** card. `settings.aiTemplates` still overrides a
  provider's prefill URL; it is edited in an exported JSON file and imported
  back with **Replace everything**.
- The separate inline keyword-rebind editor, replaced by the unified form.
- `extras/removed-commands.ts`, now `extras/packs/removed-commands.json`. It
  is an importable pack rather than uncompiled code in the repo.

### Fixed

- Concurrent rule syncs colliding on rule ids. A burst of saves, which is
  exactly what the onboarding write produces, could have two rebuilds read
  the same rule ids and both add them. Chrome refused the second, and the
  fail-closed path answered a refusal by tearing the whole dynamic rule table
  down, leaving no address-bar interception at all. Syncs are now serialized
  with one trailing coalesced slot.

## [1.0.0] - 2026-09-01

Never published anywhere. Recorded as the baseline the 1.1.0 entries are
written against, which is why it has no link below.

### Added

- First release: keyword shortcuts for the address bar via
  `declarativeNetRequest`, a shortcut manager (options page), a toolbar
  popup, and an omnibox keyword (`bl`).

[Unreleased]: https://github.com/ion05/bunnylol/compare/v1.7.3...HEAD
[1.7.3]: https://github.com/ion05/bunnylol/compare/v1.7.2...v1.7.3
[1.7.2]: https://github.com/ion05/bunnylol/compare/v1.7.1...v1.7.2
[1.7.1]: https://github.com/ion05/bunnylol/compare/v1.7.0...v1.7.1
[1.7.0]: https://github.com/ion05/bunnylol/compare/v1.6.2...v1.7.0
[1.6.2]: https://github.com/ion05/bunnylol/compare/v1.6.1...v1.6.2
[1.6.1]: https://github.com/ion05/bunnylol/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/ion05/bunnylol/compare/v1.5.1...v1.6.0
[1.5.1]: https://github.com/ion05/bunnylol/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/ion05/bunnylol/compare/v1.3.0...v1.5.0
[1.3.0]: https://github.com/ion05/bunnylol/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/ion05/bunnylol/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/ion05/bunnylol/releases/tag/v1.1.0
