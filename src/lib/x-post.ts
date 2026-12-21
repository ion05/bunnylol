/**
 * Ask Claude or ChatGPT about an X post: the prompt, and the claude.ai and
 * chatgpt.com URLs behind the two buttons `src/content/x-ask.ts` puts on every
 * post. Both buttons offer the same questions and send the same prompt.
 *
 * Pure: post data in, a string out. The content script reads the post off the
 * page; nothing here touches the DOM.
 *
 * Neither assistant can usually open an x.com link (X answers fetchers with a
 * login wall), so the prompt carries the post's own words and author as well
 * as the link. The link is there so the assistant can cite it and search
 * around it.
 */

export interface XPost {
  /** The canonical `https://x.com/<handle>/status/<id>` link. */
  url: string;
  /** `@handle`, when the page shows one. */
  handle: string | null;
  /** The display name next to the handle. */
  name: string | null;
  /** The post's text, as shown. Empty for a media-only post. */
  text: string;
  /** The text of a quoted post, when there is one. */
  quoted: string | null;
}

export interface AskAction {
  id: string;
  label: string;
  /** What is asked of the assistant, ahead of the post itself. */
  ask: string;
}

export const ASK_ACTIONS: readonly AskAction[] = [
  {
    id: 'fact-check',
    label: 'Fact check this',
    ask: 'Fact check this post. Search the web for primary sources, say which claims hold up, which are wrong or misleading, and which cannot be verified, and cite your sources.',
  },
  {
    id: 'context',
    label: 'Give me more context',
    ask: 'Give me more context on this post: who is posting it, what it is responding to, the background I need, and anything important it leaves out. Search the web where it helps.',
  },
  {
    id: 'explain',
    label: 'Explain this simply',
    ask: 'Explain this post simply. Define any jargon, references or in-jokes, and tell me why people care about it.',
  },
  {
    id: 'other-side',
    label: 'Show me the other side',
    ask: 'Give me the strongest case against what this post says, then tell me which side you think the evidence favours and why.',
  },
];

/**
 * claude.ai/new and chatgpt.com both take the prompt from `q`. The whole prompt
 * rides in the URL, so a very long post is cut rather than risking a URL the
 * server refuses.
 */
const MAX_POST_CHARS = 4000;

const STATUS_PATH_RE = /^\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/;

/**
 * A post permalink from any href X uses for one (`/user/status/123`,
 * `/user/status/123/photo/1`, absolute or relative, twitter.com or x.com),
 * normalised to `https://x.com/user/status/123`. Null for anything else.
 */
export function postUrlFromHref(href: string): string | null {
  let path: string;
  try {
    const url = new URL(href, 'https://x.com');
    if (!/^(?:www\.|mobile\.)?(?:x|twitter)\.com$/.test(url.hostname)) return null;
    path = url.pathname;
  } catch {
    return null;
  }
  const match = STATUS_PATH_RE.exec(path);
  if (!match) return null;
  return `https://x.com/${match[1]}/status/${match[2]}`;
}

/** The numeric id at the end of a post link, or null. */
function statusId(url: string | null): string | null {
  return url ? (STATUS_PATH_RE.exec(new URL(url).pathname)?.[2] ?? null) : null;
}

/**
 * Whether a post gets the Ask buttons. Only main posts do, never replies:
 * on a post's own page that is the open post alone, so the replies under it and
 * the thread above it go without; anywhere else (home, a profile, search) it is
 * every post X does not mark as a reply.
 *
 * @param postUrl  the post's own permalink, from `postUrlFromHref`
 * @param pageHref the page address
 * @param markedReply whether X labels the post "Replying to @…"; asked only
 *   off a post page, since reading it walks the post's DOM
 */
export function isMainPost(postUrl: string, pageHref: string, markedReply: () => boolean): boolean {
  const pageId = statusId(postUrlFromHref(pageHref));
  if (pageId) return statusId(postUrl) === pageId;
  return !markedReply();
}

function clip(text: string): string {
  const clean = text.trim();
  return clean.length > MAX_POST_CHARS ? `${clean.slice(0, MAX_POST_CHARS)}…` : clean;
}

/** The prompt for one action, or for a question the user typed. */
export function buildAskPrompt(post: XPost, ask: string): string {
  const author = [post.name, post.handle].filter(Boolean).join(' ');
  const lines = [ask.trim(), '', `Post: ${post.url}`];
  if (author) lines.push(`Author: ${author}`);
  lines.push('', 'Text:', post.text.trim() ? quote(clip(post.text)) : '> (no text, media only)');
  if (post.quoted?.trim()) {
    lines.push('', 'Quoting:', quote(clip(post.quoted)));
  }
  return lines.join('\n');
}

function quote(text: string): string {
  return text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');
}

/** The claude.ai URL that opens a new chat with `prompt` in it. */
export function claudeUrl(prompt: string): string {
  return `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
}

/**
 * Marks a chatgpt.com link as one BunnyLol opened, for `src/content/chatgpt-prefill.ts`.
 *
 * ChatGPT fills the composer from `q` only while its new-chat draft is empty.
 * The first `q` becomes that draft, so every later link opened the FIRST post
 * again. The prefill script puts the prompt in the box itself, and only for
 * links carrying this marker, so ChatGPT's own `q` links behave as before.
 */
export const CHATGPT_HANDOFF_HASH = '#bunnylol';

/** The chatgpt.com URL that opens a new chat with `prompt` in it. */
export function chatgptUrl(prompt: string): string {
  return `https://chatgpt.com/?q=${encodeURIComponent(prompt)}${CHATGPT_HANDOFF_HASH}`;
}

/**
 * The prompt a BunnyLol chatgpt.com link carries, or null for any other page,
 * including a `q` link that BunnyLol did not open.
 */
export function chatgptHandoff(href: string): string | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.hostname !== 'chatgpt.com' || url.hash !== CHATGPT_HANDOFF_HASH) return null;
  const prompt = url.searchParams.get('q');
  return prompt?.trim() ? prompt : null;
}
