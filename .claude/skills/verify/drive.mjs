// Loads dist/ unpacked into Playwright's Chromium and drives it the way a user would.
// Usage: node .claude/skills/verify/drive.mjs [outDir] [query | 'query=>expected.host' ...]
// Exits 1 on any failed step or console error on an extension page.
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const dist = resolve('dist');
const out = resolve(process.argv[2] ?? '/tmp/bunnylol-verify');
const extra = process.argv.slice(3);
mkdirSync(out, { recursive: true });

// Typed query -> host the user should land on. The second is the escape hatch (invariant 1/2).
const cases = [
  ['gh facebook/react', 'github.com'],
  ['\\gh facebook/react', 'www.google.com'],
  // Extra args: 'query' just reports where it lands; 'query=>host' also asserts the host.
  ...extra.map((a) => [a.split('=>')[0], a.split('=>')[1] ?? null]),
];

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'bl-')), {
  // The default headless shell cannot load extensions; the full Chromium in new headless can.
  channel: 'chromium',
  headless: true,
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
});
let failed = 0;
const fail = (msg) => {
  failed++;
  console.log(`FAIL ${msg}`);
};
const errors = [];
const ours = (u) => u.startsWith('chrome-extension://');
ctx.on('console', (m) => {
  if (m.type() === 'error' && ours(m.location().url))
    errors.push(`${m.location().url}: ${m.text()}`);
});
ctx.on('weberror', (e) => ours(e.page()?.url() ?? '') && errors.push(String(e.error())));
// No real network: every web request is answered with a stub, so a run is offline, fast and
// never trips a search engine's bot check. What matters is the URL the rules sent us to.
await ctx.route(/^https?:/, (route) =>
  route.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }),
);

let [worker] = ctx.serviceWorkers();
worker ??= await ctx.waitForEvent('serviceworker', { timeout: 10_000 });
const id = new URL(worker.url()).host;
console.log(`extension ${id} loaded`);

// The install opens the welcome tab; let the starter pick and rule sync finish.
await new Promise((r) => setTimeout(r, 1500));
// eslint-disable-next-line no-undef -- runs inside the extension service worker
const rules = await worker.evaluate(() => chrome.declarativeNetRequest.getDynamicRules());
console.log(`${rules.length} dynamic rules registered`);
if (rules.length === 0) fail('no DNR rules registered');

const page = await ctx.newPage();
for (const [view, w, h] of [
  ['options.html#welcome', 1280, 900],
  ['options.html', 1280, 900],
  ['options.html#settings', 1280, 900],
  ['popup.html', 380, 400],
]) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(`chrome-extension://${id}/${view}`);
  await page.waitForTimeout(400);
  const file = join(out, `${view.replace(/[^a-z]+/g, '-')}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log(`screenshot ${file}`);
}

// Address-bar path: Chrome's own search URL, the real DNR rules, no network needed.
for (const [query, host] of cases) {
  const url = `https://www.google.com/search?q=${encodeURIComponent(query)}&sourceid=chrome&ie=UTF-8`;
  const landed = await new Promise((done) => {
    const seen = [];
    const onReq = (r) =>
      r.isNavigationRequest() && r.frame() === page.mainFrame() && seen.push(r.url());
    page.on('request', onReq);
    page.goto(url, { timeout: 8000 }).catch(() => {});
    setTimeout(() => {
      page.off('request', onReq);
      done(seen.at(-1) ?? url);
    }, 1000);
  });
  const got = new URL(landed).host;
  console.log(`${JSON.stringify(query)} -> ${landed}`);
  if (host && got !== host) fail(`${JSON.stringify(query)} landed on ${got}, expected ${host}`);
}

for (const e of errors) fail(`console error: ${e}`);
await ctx.close();
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
