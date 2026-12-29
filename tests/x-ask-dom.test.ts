// @vitest-environment happy-dom
// @vitest-environment-options {"url": "https://x.com/home"}
/**
 * The Claude and ChatGPT buttons on X, run against saved copies of X's real post
 * markup. X rebuilt its web app in December 2026 (no more data-testid, no <time>),
 * the content script found no posts, and both buttons vanished with every unit
 * test still green, because nothing here ever looked at X's actual page.
 *
 * When X changes its markup again: save a post from the live page into
 * tests/fixtures (names, handles and text replaced, as these are), add a case
 * below, and watch it fail before fixing x-ask.ts.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = (name: string) => readFileSync(join(__dirname, 'fixtures', name), 'utf8');

interface Case {
  name: string;
  file: string;
  page: string;
  url: string;
  author: string;
}

const CASES: Case[] = [
  {
    name: 'timeline post, December 2026 layout',
    file: 'x-2026-12-timeline-post.html',
    page: 'https://x.com/home',
    url: 'https://x.com/user1/status/2137477161531671011',
    author: 'Name 1 @user1',
  },
  {
    name: 'open post on its /status/ page, December 2026 layout',
    file: 'x-2026-12-status-main-post.html',
    page: 'https://x.com/user1/status/2137477161531671011',
    url: 'https://x.com/user1/status/2137477161531671011',
    author: 'Name 1 @user1',
  },
  {
    name: 'timeline post, layout before December 2026',
    file: 'x-2025-timeline-post-old-layout.html',
    page: 'https://x.com/home',
    url: 'https://x.com/user1/status/1900000000000000001',
    author: 'Name 1 @user1',
  },
];

let opened: string[] = [];

beforeEach(() => {
  vi.resetModules();
  opened = [];
  vi.spyOn(window, 'open').mockImplementation((url) => {
    opened.push(String(url));
    return null;
  });
});

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

async function load(c: Case): Promise<Element> {
  history.replaceState(null, '', c.page);
  document.body.innerHTML = fixture(c.file);
  await import('../src/content/x-ask');
  return document.querySelector('article')!;
}

describe.each(CASES)('$name', (c) => {
  it('puts one Claude and one ChatGPT button on the post’s action bar', async () => {
    const post = await load(c);
    const claude = post.querySelectorAll('[data-bunnylol-claude]');
    const chatgpt = post.querySelectorAll('[data-bunnylol-chatgpt]');
    expect(claude).toHaveLength(1);
    expect(chatgpt).toHaveLength(1);
    // Beside X's own reply / repost / like buttons, not on the quoted post.
    expect(
      claude[0]!.closest('[role="group"]')?.querySelector('[aria-label*="Like"]'),
    ).toBeTruthy();
  });

  it('sends the post’s link, author and own text, with the quoted post apart', async () => {
    const post = await load(c);
    const host = post.querySelector('[data-bunnylol-claude]')!;
    const button = (host.shadowRoot?.querySelector('button') ?? host) as HTMLElement;
    button.click();
    const menu = document.getElementById('bunnylol-ask-menu')?.shadowRoot;
    const first = menu?.querySelector('button') as HTMLElement | null;
    expect(first).toBeTruthy();
    first!.click();
    expect(opened).toHaveLength(1);
    const prompt = new URL(opened[0]!).searchParams.get('q') ?? '';
    expect(prompt).toContain(`Post: ${c.url}`);
    expect(prompt).toContain(`Author: ${c.author}`);
    expect(prompt).toMatch(/Text:\n> Sample post text 1\./);
  });
});
