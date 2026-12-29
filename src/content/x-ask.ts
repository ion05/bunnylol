/**
 * X posts: a Claude button and a ChatGPT button beside Grok's on every post.
 * Each opens the same small menu (Fact check this, Give me more context, …, or
 * a question you type) and starts a new chat, on claude.ai or chatgpt.com, with
 * the post's link, author and text in it.
 * Isolated world, shadow DOM, textContent only (invariant 11).
 */

import {
  ASK_ACTIONS,
  buildAskPrompt,
  chatgptUrl,
  claudeUrl,
  isMainPost,
  postUrlFromHref,
} from '../lib/x-post';
import type { XPost } from '../lib/x-post';

const MENU_ID = 'bunnylol-ask-menu';
/** X's action icons are 18.75px. Both logos fill their box edge to edge, so they are drawn a touch smaller to match their weight. */
const ICON_PX = 18.75;
const LOGO_PX = 17;

/* ------------------------------------------------------------------ reading */

function readPost(article: Element): XPost | null {
  const url = permalink(article);
  if (!url) return null;
  const own = ownedBy(article);

  // The post's text, then a quoted post's. Before December 2026 both were
  // [data-testid="tweetText"] in the same article; since, a quoted post is a
  // nested <article> and texts are plain div[lang].
  const texts = [...article.querySelectorAll('[data-testid="tweetText"], div[lang]')];
  const ownEl = texts.find(own) ?? null;
  const quotedEl = texts.find((el) => el !== ownEl) ?? null;

  const scope = article.querySelector('[data-testid="User-Name"]') ?? article;
  let handle: string | null = null;
  for (const span of scope.querySelectorAll('span')) {
    const value = span.textContent?.trim() ?? '';
    if (own(span) && /^@[A-Za-z0-9_]{1,15}$/.test(value)) {
      handle = value;
      break;
    }
  }
  // The display name is the first non-empty link to the author's profile (the avatar's is empty).
  let name: string | null = null;
  if (handle) {
    for (const link of scope.querySelectorAll(`a[href="/${handle.slice(1)}"]`)) {
      const value = link.textContent?.trim() ?? '';
      if (own(link) && value && value !== handle) {
        name = value;
        break;
      }
    }
  }

  return {
    url,
    handle,
    name,
    // A long post's own text sits in a span beside X's "Show more" button.
    text: innerText(ownEl?.querySelector('[id$="-text"]') ?? ownEl),
    quoted: quotedEl ? innerText(quotedEl) : null,
  };
}

/** True for elements of this post itself, not of a post it quotes (a nested article). */
function ownedBy(article: Element): (el: Element) => boolean {
  return (el) => el.closest('article') === article;
}

/** The post's own permalink: the link around its timestamp. */
function permalink(article: Element): string | null {
  // <time> inside the link before December 2026; a link whose id ends in -time since.
  for (const el of article.querySelectorAll('time, a[id$="-time"]')) {
    const link = el.closest('a');
    if (!link || !ownedBy(article)(link)) continue;
    const url = postUrlFromHref(link.getAttribute('href') ?? '');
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

/* --------------------------------------------------------------- providers */

interface Provider {
  /** Marks a post's button, so a rescan does not add a second one. */
  attr: string;
  name: string;
  /** Where the chat opens, for the hint under the question box. */
  where: string;
  url: (prompt: string) => string;
  /** The logo's colour, and the accent of its hover circle and focus ring. */
  colour: (t: Theme) => string;
  hover: (t: Theme) => string;
  path: string;
}

/** The Claude logo (simple-icons "claude", CC0), in Claude's orange. */
const CLAUDE_PATH =
  'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z';

/**
 * The OpenAI blossom that ChatGPT uses as its logo (simple-icons 13 "openai",
 * CC0; later releases dropped it). OpenAI's mark is monochrome, so it is drawn
 * in the page's text colour: black on X's light theme, white on its dark ones.
 */
const CHATGPT_PATH =
  'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z';

const CLAUDE: Provider = {
  attr: 'data-bunnylol-claude',
  name: 'Claude',
  where: 'a new Claude chat',
  url: claudeUrl,
  colour: () => '#d97757',
  hover: () => 'rgba(217, 119, 87, 0.1)',
  path: CLAUDE_PATH,
};

const CHATGPT: Provider = {
  attr: 'data-bunnylol-chatgpt',
  name: 'ChatGPT',
  where: 'a new ChatGPT chat',
  url: chatgptUrl,
  colour: (t) => t.fg,
  hover: (t) => (t.dark ? 'rgba(231, 233, 234, 0.1)' : 'rgba(15, 20, 25, 0.1)'),
  path: CHATGPT_PATH,
};

/** In the order they sit on the action bar, after X's own icons. */
const PROVIDERS: readonly Provider[] = [CLAUDE, CHATGPT];

function logo(provider: Provider, t: Theme): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', provider.path);
  path.setAttribute('fill', provider.colour(t));
  svg.append(path);
  return svg;
}

/* ------------------------------------------------------------------ button */

function buttonCss(provider: Provider, t: Theme): string {
  return `
:host { all: initial; }
/* Laid out like X's own Bookmark and Share items: an icon-wide slot, with the
   34px hover circle overflowing it on both sides. */
.slot { position: relative; width: ${ICON_PX}px; height: 100%; display: flex; align-items: center; justify-content: center; }
button {
  all: unset;
  box-sizing: border-box;
  position: absolute;
  left: 50%; top: 50%;
  width: 34px; height: 34px;
  margin: -17px 0 0 -17px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 9999px;
  cursor: pointer;
}
button:hover { background: ${provider.hover(t)}; }
button:focus-visible { outline: 2px solid ${provider.colour(t)}; }
svg { width: ${LOGO_PX}px; height: ${LOGO_PX}px; display: block; }
`;
}

function makeButton(article: Element, provider: Provider): HTMLElement {
  const t = theme();
  const host = document.createElement('div');
  host.setAttribute(provider.attr, '');
  host.style.display = 'flex';
  host.style.alignSelf = 'stretch';
  // X spaces Grok, Bookmark and Share 12px apart; 4px of that comes from the row's space-between.
  host.style.marginLeft = '8px';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = buttonCss(provider, t);

  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', `Ask ${provider.name} about this post (BunnyLol)`);
  button.setAttribute('aria-haspopup', 'menu');
  button.title = `Ask ${provider.name}`;
  button.append(logo(provider, t));
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.append(button);

  // The post itself is one big link: keep our clicks from opening it.
  for (const type of ['click', 'mousedown', 'mouseup', 'pointerdown', 'pointerup']) {
    host.addEventListener(type, (event) => event.stopPropagation());
  }
  button.addEventListener('click', (event) => {
    event.preventDefault();
    const post = readPost(article);
    if (!post) return;
    toggleMenu(button, post, provider);
  });

  shadow.append(style, slot);
  return host;
}

/* -------------------------------------------------------------------- menu */

function menuCss(t: Theme, accent: string): string {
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
input:focus { border-color: ${accent}; }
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

function toggleMenu(button: HTMLElement, post: XPost, provider: Provider): void {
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
  style.textContent = menuCss(t, provider.colour(t));

  const menu = document.createElement('div');
  menu.className = 'menu';
  menu.setAttribute('role', 'menu');

  const head = document.createElement('div');
  head.className = 'head';
  head.append(logo(provider, t), document.createTextNode(`Ask ${provider.name}`));
  menu.append(head);

  for (const action of ASK_ACTIONS) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'item';
    item.setAttribute('role', 'menuitem');
    item.textContent = action.label;
    item.addEventListener('click', () => ask(provider, post, action.ask));
    menu.append(item);
  }

  const form = document.createElement('form');
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Ask your own question…';
  input.setAttribute('aria-label', `Ask ${provider.name} your own question about this post`);
  const hint = document.createElement('div');
  hint.className = 'hint';
  hint.textContent = `Enter to open in ${provider.where}`;
  form.append(input, hint);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (question) ask(provider, post, question);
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

function ask(provider: Provider, post: XPost, question: string): void {
  closeMenu();
  window.open(provider.url(buildAskPrompt(post, question)), '_blank', 'noopener');
}

/* ------------------------------------------------------------------- mount */

/**
 * At the end of the reply / repost / like / Grok / bookmark / share row, which
 * every post has.
 */
function mount(article: Element): void {
  const url = permalink(article);
  if (!url || !isMainPost(url, location.href, () => markedReply(article))) {
    // X is a single-page app: a post that was main on the timeline can become a
    // reply under another post without its node being rebuilt.
    for (const p of PROVIDERS) article.querySelector(`[${p.attr}]`)?.remove();
    return;
  }
  const missing = PROVIDERS.filter((p) => !article.querySelector(`[${p.attr}]`));
  if (!missing.length) return;
  // The last group of the post's own: a video player can be a group too, above it.
  const groups = [...article.querySelectorAll('[role="group"]')].filter(ownedBy(article));
  const bar = groups[groups.length - 1];
  if (!bar) return;
  for (const provider of missing) bar.append(makeButton(article, provider));
}

const REPLYING_RE = /^Replying to\b/;

/** X's "Replying to @handle" line, shown on replies in search and on profiles. */
function markedReply(article: Element): boolean {
  // This runs for every post on every frame X mutates, so it walks the text
  // nodes once rather than reading `textContent` off every div: that read
  // copies the div's whole subtree, which made the scan quadratic in nesting.
  // A div's text starts with "Replying to" only if a text node inside it does
  // (X renders the phrase as one string), so only the divs above such a node
  // are asked.
  const walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!REPLYING_RE.test((node as Text).data)) continue;
    for (
      let div = node.parentElement?.closest('div');
      div;
      div = div.parentElement?.closest('div')
    ) {
      if (!article.contains(div)) break;
      if (div.childElementCount < 6 && REPLYING_RE.test(div.textContent ?? '')) return true;
    }
  }
  return false;
}

function scan(): void {
  // Every post is an <article>; a quoted post is one nested inside it (since December 2026),
  // and gets no buttons of its own.
  for (const article of document.querySelectorAll('article')) {
    if (!article.parentElement?.closest('article')) mount(article);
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
