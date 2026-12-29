// Live check: loads the built extension into Chromium and opens the REAL sites it adds buttons to,
// signed out, to see that the buttons still appear and still work. The unit tests run the scripts
// over saved copies of these pages, so they cannot notice a site changing its markup; this can.
// Written after X's December 2026 redesign silently removed the Ask Claude / Ask ChatGPT buttons.
//
// Usage: pnpm build && node scripts/live-check.mjs [--dist dist] [--out /tmp/bunnylol-live]
//
// Each check ends as one of:
//   PASS          the page loaded properly and the button is there and works
//   FAIL          the page loaded properly and the button is missing or broken  -> exit 1
//   COULDN'T CHECK the page did not load properly (bot check, login wall, error, half-loaded).
//                 Never counted as a pass. An X check that couldn't run          -> exit 2
// On FAIL the page's HTML and a screenshot are saved to --out: material for a new test fixture.
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const dist = resolve(arg('--dist', 'dist'));
const out = resolve(arg('--out', '/tmp/bunnylol-live'));
mkdirSync(out, { recursive: true });

// Stable public pages that are visible signed out. A post that is deleted or goes private turns
// its check into COULDN'T CHECK (the expected text is missing), not a false FAIL.
const X_POST = { url: 'https://x.com/jack/status/20', text: 'just setting up my twttr' };
const X_PROFILE = 'https://x.com/NASA';
const GOODREADS_BOOK = 'https://www.goodreads.com/book/show/23692271'; // Sapiens
const AMAZON_BOOK = 'https://www.amazon.com/dp/0062316095'; // Sapiens, hardcover
const CHATGPT_PREFILL = 'https://chatgpt.com/?q=bunnylol%20live%20check#bunnylol';

// A real desktop Chrome UA: X answers HeadlessChrome with an empty error response.
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';

const results = [];
class CouldNotCheck extends Error {}
class Broken extends Error {}
const cannot = (why) => {
  throw new CouldNotCheck(why);
};
const broken = (why) => {
  throw new Broken(why);
};

async function withPage(fn) {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'bl-live-')), {
    // The default headless shell cannot load extensions; the full Chromium in new headless can.
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
    viewport: { width: 1280, height: 1000 },
    userAgent: UA,
    ...(proxy ? { proxy: { server: proxy } } : {}),
  });
  try {
    const page = await ctx.newPage();
    return await fn(page, ctx);
  } finally {
    await ctx.close();
  }
}

async function open(page, url) {
  let resp;
  try {
    resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  } catch (e) {
    cannot(`could not load ${url}: ${String(e.message).split('\n')[0]}`);
  }
  if (!resp || resp.status() >= 400) cannot(`${url} answered ${resp?.status() ?? 'nothing'}`);
}

async function snapshot(page, name) {
  try {
    writeFileSync(join(out, `${name}.html`), await page.content());
    await page.screenshot({ path: join(out, `${name}.png`) });
  } catch {
    /* best effort */
  }
}

async function check(name, site, fn) {
  const started = Date.now();
  let status = 'PASS';
  let detail;
  try {
    detail = (await withPage(fn)) ?? '';
  } catch (e) {
    status = e instanceof Broken ? 'FAIL' : "COULDN'T CHECK";
    detail = e instanceof Broken || e instanceof CouldNotCheck ? e.message : `error: ${e.message}`;
  }
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  results.push({ name, site, status, detail, secs });
  console.log(`${status.padEnd(15)} ${name} (${secs}s)${detail ? `: ${detail}` : ''}`);
}

/** X shows a login wall or an error page instead of the post: nothing to check. */
async function xLoaded(page) {
  if (/\/(login|i\/flow)/.test(page.url())) cannot(`X sent us to ${page.url()}`);
  try {
    await page.waitForSelector('article', { timeout: 30_000 });
  } catch {
    cannot('X showed no posts within 30 s (blocked, rate-limited or half-loaded)');
  }
}

/** Clicks the provider's button, picks the first menu action and returns the URL it opens. */
async function askUrl(page, ctx, attr) {
  await page.locator(`[${attr}] button`).first().click();
  const item = page.locator('#bunnylol-ask-menu [role="menuitem"]').first();
  try {
    await item.waitFor({ timeout: 5_000 });
  } catch {
    broken(`clicking the ${attr} button opened no menu`);
  }
  const popup = ctx.waitForEvent('page', { timeout: 10_000 }).catch(() => null);
  await item.click();
  const tab = await popup;
  if (!tab) broken(`the ${attr} menu opened no new tab`);
  return tab.url();
}

const decodeQ = (url) => {
  try {
    return new URL(url).searchParams.get('q') ?? '';
  } catch {
    return '';
  }
};

await check('X post page: Ask Claude + Ask ChatGPT on the post', 'x', async (page, ctx) => {
  // The chats the buttons open are not loaded: only their URLs matter here.
  await ctx.route(/^https:\/\/(claude\.ai|chatgpt\.com)\//, (r) =>
    r.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }),
  );
  await open(page, X_POST.url);
  await xLoaded(page);
  try {
    await page.getByText(X_POST.text).first().waitFor({ timeout: 15_000 });
  } catch {
    cannot(`the post's text "${X_POST.text}" never appeared (deleted, or page half-loaded)`);
  }
  try {
    await page.waitForSelector('[data-bunnylol-claude], [data-bunnylol-chatgpt]', {
      timeout: 15_000,
    });
  } catch {
    await snapshot(page, 'x-post');
    broken('the post loaded but neither button appeared (X probably changed its markup)');
  }
  for (const attr of ['data-bunnylol-claude', 'data-bunnylol-chatgpt']) {
    const n = await page.locator(`[${attr}]`).count();
    if (n !== 1) {
      await snapshot(page, 'x-post');
      broken(`expected one [${attr}] on the post page, found ${n}`);
    }
  }
  const claude = await askUrl(page, ctx, 'data-bunnylol-claude');
  await page.bringToFront();
  const chatgpt = await askUrl(page, ctx, 'data-bunnylol-chatgpt');
  for (const [url, host] of [
    [claude, 'claude.ai'],
    [chatgpt, 'chatgpt.com'],
  ]) {
    const q = decodeQ(url);
    if (!url.includes(host)) broken(`button opened ${url}, expected ${host}`);
    if (!q.includes(X_POST.url)) broken(`${host} prompt lacks the post link: ${q.slice(0, 200)}`);
    if (!q.includes(X_POST.text)) {
      await snapshot(page, 'x-post');
      broken(`${host} prompt lacks the post's text (reading the post broke): ${q.slice(0, 200)}`);
    }
  }
  return 'both buttons present; both prompts carry the link and text';
});

await check('X profile timeline: buttons on posts', 'x', async (page) => {
  await open(page, X_PROFILE);
  await xLoaded(page);
  await page.waitForTimeout(5_000);
  const articles = await page.locator('article').count();
  const claude = await page.locator('[data-bunnylol-claude]').count();
  const chatgpt = await page.locator('[data-bunnylol-chatgpt]').count();
  if (articles < 2) cannot(`only ${articles} post(s) rendered`);
  if (claude === 0 || chatgpt === 0) {
    await snapshot(page, 'x-profile');
    broken(`${articles} posts rendered, Claude buttons ${claude}, ChatGPT buttons ${chatgpt}`);
  }
  return `${articles} posts, ${claude} Claude and ${chatgpt} ChatGPT buttons`;
});

await check('Goodreads book page: Amazon button', 'goodreads', async (page) => {
  await open(page, GOODREADS_BOOK);
  if (!/goodreads\.com\/book\/show/.test(page.url())) cannot(`redirected to ${page.url()}`);
  try {
    await page.waitForSelector('h1', { timeout: 20_000 });
  } catch {
    cannot('no book title on the page');
  }
  try {
    await page.waitForSelector('#bunnylol-amazon', { timeout: 15_000 });
  } catch {
    await snapshot(page, 'goodreads');
    broken('the book page loaded but the Amazon button did not appear');
  }
  return 'button present';
});

await check('Amazon book page: Goodreads button', 'amazon', async (page) => {
  await open(page, AMAZON_BOOK);
  if (/checkpoint|captcha|validateCaptcha/i.test(page.url())) cannot('Amazon showed a bot check');
  if (!(await page.locator('#productTitle').count())) {
    try {
      await page.waitForSelector('#productTitle', { timeout: 15_000 });
    } catch {
      cannot('no product title (bot check or a different page)');
    }
  }
  try {
    await page.waitForSelector('#bunnylol-goodreads', { timeout: 15_000 });
  } catch {
    await snapshot(page, 'amazon');
    broken('the product page loaded but the Goodreads button did not appear');
  }
  return 'button present';
});

await check('ChatGPT: question prefilled from an Ask ChatGPT link', 'chatgpt', async (page) => {
  await open(page, CHATGPT_PREFILL);
  const composer = page.locator('#prompt-textarea, [contenteditable="true"]').first();
  try {
    await composer.waitFor({ timeout: 20_000 });
  } catch {
    cannot('no chat composer (ChatGPT shows a sign-in wall to a signed-out browser)');
  }
  await page.waitForTimeout(3_000);
  const text =
    (await composer.innerText().catch(() => '')) || (await composer.inputValue().catch(() => ''));
  if (!text.includes('bunnylol live check')) broken(`composer holds "${text.slice(0, 80)}"`);
  return 'composer prefilled';
});

// Google Calendar's blur button needs a signed-in account: not checked here, by design.
console.log('NOT COVERED    Google Calendar blur button (needs a signed-in Google account)');

writeFileSync(join(out, 'results.json'), JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.status === 'FAIL');
const xBlind = results.filter((r) => r.site === 'x' && r.status !== 'PASS');
console.log(
  `\n${failed.length ? `BROKEN: ${failed.map((r) => r.name).join('; ')}` : 'No broken buttons found.'}` +
    `${xBlind.length && !failed.length ? ' But X could not be checked, so this run proves nothing about X.' : ''}` +
    `\nDetails in ${out}`,
);
process.exit(failed.length ? 1 : xBlind.length ? 2 : 0);
