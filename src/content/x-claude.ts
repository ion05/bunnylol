/**
 * X posts: a Claude button beside Grok's on every post. It opens a small menu
 * (Fact check this, Give me more context, …, or a question you type) and
 * starts a new claude.ai chat with the post's link, author and text in it.
 * Isolated world, shadow DOM, textContent only (invariant 11).
 */

import { CLAUDE_ACTIONS, buildClaudePrompt, claudeUrl, postUrlFromHref } from '../lib/x-post';
import type { XPost } from '../lib/x-post';

const BUTTON_ATTR = 'data-bunnylol-claude';
const MENU_ID = 'bunnylol-claude-menu';
const CLAUDE_ORANGE = '#d97757';

/* ------------------------------------------------------------------ reading */

function readPost(article: Element): XPost | null {
  const url = permalink(article);
  if (!url) return null;

  const texts = article.querySelectorAll('[data-testid="tweetText"]');
  const own = texts[0] ?? null;
  // A quoted post renders its own tweetText inside a nested link card.
  const quotedEl = texts.length > 1 ? texts[1] : null;

  const userName = article.querySelector('[data-testid="User-Name"]');
  let name: string | null = null;
  let handle: string | null = null;
  if (userName) {
    for (const span of userName.querySelectorAll('span')) {
      const value = span.textContent?.trim() ?? '';
      if (!handle && /^@[A-Za-z0-9_]{1,15}$/.test(value)) handle = value;
    }
    name = userName.querySelector('a span')?.textContent?.trim() || null;
  }

  return {
    url,
    handle,
    name,
    text: innerText(own),
    quoted: quotedEl ? innerText(quotedEl) : null,
  };
}

/** The post's own permalink: the link around its timestamp. */
function permalink(article: Element): string | null {
  for (const time of article.querySelectorAll('time')) {
    const link = time.closest('a');
    const url = link ? postUrlFromHref(link.getAttribute('href') ?? '') : null;
    if (url) return url;
  }
  // The open post on a /status/ page has no linked timestamp in some layouts.
  return postUrlFromHref(location.href);
}

function innerText(el: Element | null): string {
  if (!el) return '';
  // innerText keeps line breaks and emoji alt text the way the post shows them.
  return (el as HTMLElement).innerText ?? el.textContent ?? '';
}

/* ------------------------------------------------------------------- theme */

interface Theme {
  dark: boolean;
  bg: string;
  fg: string;
  muted: string;
  border: string;
  hover: string;
}

function theme(): Theme {
  const bg = getComputedStyle(document.body).backgroundColor;
  const rgb = bg.match(/\d+/g)?.map(Number) ?? [255, 255, 255];
  const luminance =
    (0.299 * (rgb[0] ?? 255) + 0.587 * (rgb[1] ?? 255) + 0.114 * (rgb[2] ?? 255)) / 255;
  const dark = luminance < 0.5;
  return dark
    ? { dark, bg: '#16181c', fg: '#e7e9ea', muted: '#8b98a5', border: '#2f3336', hover: '#1d1f23' }
    : { dark, bg: '#ffffff', fg: '#0f1419', muted: '#536471', border: '#eff3f4', hover: '#f7f9f9' };
}

/* ------------------------------------------------------------------ button */

const BUTTON_CSS = `
:host { all: initial; display: inline-flex; align-items: center; }
button {
  all: unset;
  box-sizing: border-box;
  width: 34px; height: 34px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 9999px;
  cursor: pointer;
  color: var(--muted);
}
button:hover { background: rgba(217, 119, 87, 0.12); color: ${CLAUDE_ORANGE}; }
button:focus-visible { outline: 2px solid ${CLAUDE_ORANGE}; }
svg { width: 18px; height: 18px; }
`;

function makeButton(article: Element): HTMLElement {
  const host = document.createElement('div');
  host.setAttribute(BUTTON_ATTR, '');
  host.style.display = 'inline-flex';
  host.style.alignItems = 'center';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = BUTTON_CSS;

  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Ask Claude about this post (BunnyLol)');
  button.setAttribute('aria-haspopup', 'menu');
  button.title = 'Ask Claude';
  button.style.setProperty('--muted', theme().muted);
  button.append(claudeIcon());

  // The post itself is one big link: keep our clicks from opening it.
  for (const type of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) {
    host.addEventListener(type, (event) => event.stopPropagation());
  }
  button.addEventListener('click', (event) => {
    event.preventDefault();
    const post = readPost(article);
    if (!post) return;
    toggleMenu(button, post);
  });

  shadow.append(style, button);
  return host;
}

/** Claude's spark: twelve rays of uneven length around a centre. */
function claudeIcon(): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const lengths = [10, 7.5, 9, 6.5, 10, 8, 9.5, 7, 10, 7.5, 8.5, 6.5];
  lengths.forEach((len, i) => {
    const angle = (i * 30 - 90) * (Math.PI / 180);
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('x1', String(12 + Math.cos(angle) * 1.5));
    line.setAttribute('y1', String(12 + Math.sin(angle) * 1.5));
    line.setAttribute('x2', String(12 + Math.cos(angle) * len));
    line.setAttribute('y2', String(12 + Math.sin(angle) * len));
    line.setAttribute('stroke', CLAUDE_ORANGE);
    line.setAttribute('stroke-width', '2.2');
    line.setAttribute('stroke-linecap', 'round');
    svg.append(line);
  });
  return svg;
}

/* -------------------------------------------------------------------- menu */

function menuCss(t: Theme): string {
  return `
:host { all: initial; }
.menu {
  position: fixed;
  z-index: 2147483646;
  width: 280px;
  box-sizing: border-box;
  padding: 6px 0;
  background: ${t.bg};
  color: ${t.fg};
  border-radius: 14px;
  box-shadow: ${
    t.dark
      ? '0 0 15px rgba(255,255,255,0.18), 0 0 3px 1px rgba(255,255,255,0.12)'
      : '0 0 15px rgba(101,119,134,0.2), 0 0 3px 1px rgba(101,119,134,0.15)'
  };
  font: 15px/20px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, system-ui, sans-serif;
}
.head {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 16px 10px;
  font-weight: 700;
  border-bottom: 1px solid ${t.border};
  margin-bottom: 4px;
}
.head svg { width: 18px; height: 18px; }
.item {
  all: unset;
  box-sizing: border-box;
  display: block; width: 100%;
  padding: 10px 16px;
  cursor: pointer;
  font-weight: 600;
}
.item:hover, .item:focus-visible { background: ${t.hover}; }
form { padding: 6px 12px 8px; border-top: 1px solid ${t.border}; margin-top: 4px; }
input {
  box-sizing: border-box;
  width: 100%;
  padding: 9px 12px;
  border-radius: 9999px;
  border: 1px solid ${t.border};
  background: transparent;
  color: ${t.fg};
  font: inherit;
  outline: none;
}
input::placeholder { color: ${t.muted}; }
input:focus { border-color: ${CLAUDE_ORANGE}; }
.hint { padding: 6px 4px 0; font-size: 12px; color: ${t.muted}; }
`;
}

let openFor: HTMLElement | null = null;

function closeMenu(): void {
  document.getElementById(MENU_ID)?.remove();
  openFor = null;
  document.removeEventListener('pointerdown', onOutside, true);
  document.removeEventListener('keydown', onKey, true);
  window.removeEventListener('scroll', closeMenu, true);
}

function onOutside(event: Event): void {
  const menu = document.getElementById(MENU_ID);
  if (menu && event.composedPath().includes(menu)) return;
  if (openFor && event.composedPath().includes(openFor)) return;
  closeMenu();
}

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') closeMenu();
}

function toggleMenu(button: HTMLElement, post: XPost): void {
  if (openFor === button) {
    closeMenu();
    return;
  }
  closeMenu();

  const t = theme();
  const host = document.createElement('div');
  host.id = MENU_ID;
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = menuCss(t);

  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.setAttribute('role', 'menu');

  const head = document.createElement('div');
  head.className = 'head';
  head.append(claudeIcon(), document.createTextNode('Ask Claude'));
  menu.append(head);

  for (const action of CLAUDE_ACTIONS) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'item';
    item.setAttribute('role', 'menuitem');
    item.textContent = action.label;
    item.addEventListener('click', () => ask(post, action.ask));
    menu.append(item);
  }

  const form = document.createElement('form');
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Ask your own question…';
  input.setAttribute('aria-label', 'Ask Claude your own question about this post');
  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.textContent = 'Enter to open in a new Claude chat';
  form.append(input, hint);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (question) ask(post, question);
  });
  // X binds single-key shortcuts (j, k, l, r…) on the document; typing here must not fire them.
  for (const type of ['keydown', 'keyup', 'keypress']) {
    input.addEventListener(type, (event) => {
      event.stopPropagation();
      if (type === 'keydown' && (event as KeyboardEvent).key === 'Escape') closeMenu();
    });
  }
  menu.append(form);

  shadow.append(style, menu);
  document.documentElement.append(host);
  openFor = button;

  // Below the button, right-aligned to it, flipped above when it would fall off screen.
  const rect = button.getBoundingClientRect();
  const width = 280;
  const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
  menu.style.left = `${left}px`;
  const height = menu.getBoundingClientRect().height;
  const below = rect.bottom + 6;
  menu.style.top = `${below + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 6) : below}px`;

  document.addEventListener('pointerdown', onOutside, true);
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('scroll', closeMenu, { capture: true, passive: true });
}

function ask(post: XPost, question: string): void {
  closeMenu();
  window.open(claudeUrl(buildClaudePrompt(post, question)), '_blank', 'noopener');
}

/* ------------------------------------------------------------------- mount */

/**
 * Beside Grok's button in the post header when X shows one, else at the end
 * of the reply / repost / like row, which every post has.
 */
function mount(article: Element): void {
  if (article.querySelector(`[${BUTTON_ATTR}]`)) return;
  if (!permalink(article)) return;
  const host = makeButton(article);

  const grok = article.querySelector('button[aria-label*="Grok" i]');
  const caret = article.querySelector('[data-testid="caret"]');
  if (grok && caret) {
    const slot = siblingUnderCommonParent(grok, caret);
    if (slot) {
      slot.insertAdjacentElement('beforebegin', host);
      return;
    }
  }

  const groups = article.querySelectorAll('[role="group"]');
  const bar = groups[groups.length - 1];
  if (bar && bar.closest('article') === article) {
    bar.append(host);
  }
}

/** The ancestor of `a` that sits beside an ancestor of `b`, under one parent. */
function siblingUnderCommonParent(a: Element, b: Element): Element | null {
  let node: Element | null = a;
  while (node?.parentElement) {
    if (node.parentElement.contains(b) && !node.contains(b)) return node;
    node = node.parentElement;
  }
  return null;
}

function scan(): void {
  for (const article of document.querySelectorAll('article[data-testid="tweet"]')) {
    mount(article);
  }
}

function boot(): void {
  scan();
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  }).observe(document.body, { childList: true, subtree: true });
}

if (document.body) boot();
else document.addEventListener('DOMContentLoaded', boot, { once: true });
