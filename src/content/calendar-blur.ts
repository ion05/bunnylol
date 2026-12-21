/**
 * Google Calendar: a toggle that blurs what each event is (title, location,
 * guests) and leaves when it is readable, so a screenshot of the week shows
 * availability and nothing else. The grid, the chips' colours and their
 * heights stay as they are.
 *
 * Isolated world, textContent only (invariant 11). The page's own text is
 * never re-parsed: a hidden text node is at most moved into a span we create.
 * Off on every load, so a calendar never opens blurred without a click.
 */

import { isTimeText } from '../lib/calendar-time';
import { SHADOW_CSS } from './book-button';

const HOST_ID = 'bunnylol-calendar-blur';
const ON_ATTR = 'data-bunnylol-calendar-blur';
const MARK = 'data-bunnylol-blur';
/** Week, day, month, schedule and all-day chips all carry an event id. */
const CHIP = '[data-eventid], [data-eventchip]';

const PAGE_CSS = `
html[${ON_ATTR}] [${MARK}] {
  filter: blur(6px) !important;
  user-select: none !important;
}
`;

const BUTTON_CSS = `${SHADOW_CSS}
.wrap { margin: 0; }
button { box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25); }
button[aria-pressed='true'] { background: #1a1a1a; color: #fff; }
button[aria-pressed='true']:hover { background: #333; }
`;

let blurred = false;
let button: HTMLButtonElement | null = null;
let label: HTMLSpanElement | null = null;

function mark(chip: Element): void {
  const walker = document.createTreeWalker(chip, NodeFilter.SHOW_TEXT);
  const hidden: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text;
    if (!text.data.trim()) continue;
    if (text.parentElement?.closest(`[${MARK}]`)) continue;
    if (!isTimeText(text.data)) hidden.push(text);
  }
  for (const text of hidden) {
    const parent = text.parentElement;
    if (!parent) continue;
    if (onlyHiddenText(parent)) {
      parent.setAttribute(MARK, '');
      continue;
    }
    // The parent also holds a time, so blurring it would blur the time too.
    const span = document.createElement('span');
    span.setAttribute(MARK, '');
    text.replaceWith(span);
    span.append(text);
  }
}

function onlyHiddenText(element: Element): boolean {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const data = (node as Text).data;
    if (data.trim() && isTimeText(data)) return false;
  }
  return true;
}

function markAll(): void {
  for (const chip of document.querySelectorAll(CHIP)) mark(chip);
}

function setBlurred(next: boolean): void {
  blurred = next;
  if (next) markAll();
  document.documentElement.toggleAttribute(ON_ATTR, next);
  button?.setAttribute('aria-pressed', String(next));
  if (label) label.textContent = next ? 'Show event details' : 'Blur event details';
}

function mountButton(): void {
  if (document.getElementById(HOST_ID)) return;

  const host = document.createElement('div');
  host.id = HOST_ID;
  host.style.position = 'fixed';
  host.style.left = '16px';
  host.style.bottom = '16px';
  host.style.zIndex = '2147483646';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = BUTTON_CSS;

  const wrap = document.createElement('div');
  wrap.className = 'wrap';

  button = document.createElement('button');
  button.type = 'button';
  button.title = 'Blur event titles and locations, keep the times (BunnyLol)';
  label = document.createElement('span');
  button.append(eyeIcon(), label);
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    setBlurred(!blurred);
  });

  wrap.append(button);
  shadow.append(style, wrap);
  document.documentElement.append(host);
  setBlurred(blurred);
}

function boot(): void {
  const style = document.createElement('style');
  style.textContent = PAGE_CSS;
  document.head.append(style);
  mountButton();

  // Synchronous rather than debounced: the observer runs before the next
  // paint, so a week Calendar swaps in never shows a frame of unblurred
  // titles. Our own wrapping fires it once more and finds nothing to do.
  new MutationObserver(() => {
    if (!document.getElementById(HOST_ID)) mountButton();
    if (blurred) markAll();
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
}

function eyeIcon(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute(
    'd',
    'M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  );
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.5');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
