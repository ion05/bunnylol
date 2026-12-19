/**
 * chatgpt.com: puts the prompt from an Ask ChatGPT link (`src/content/x-ask.ts`)
 * into the composer.
 *
 * ChatGPT fills its composer from `?q=` only while the new-chat draft is empty,
 * and the first `q` it fills becomes that draft. So the first Ask ChatGPT click
 * worked, and every later one opened the FIRST post again. This script reads
 * the prompt before the app strips the URL, waits for the composer, and
 * replaces whatever the app restored with it.
 *
 * It acts only on links marked with `CHATGPT_HANDOFF_HASH`, and stops the
 * moment the user types or clicks, so it never fights them for the box. It
 * reads nothing else on the page and sends nothing anywhere.
 */

import { chatgptHandoff } from '../lib/x-post';

const COMPOSER = '.ProseMirror[contenteditable="true"]';
/** Give up if the composer never shows (signed out, an error page). */
const GIVE_UP_MS = 20_000;
/** Once the box holds the prompt this long untouched, the app has stopped restoring drafts. */
const SETTLED_MS = 2_500;
/** The app restores its draft once; a few refills cover that without ever looping. */
const MAX_FILLS = 4;
const TICK_MS = 150;

/** Comparison ignores whitespace: ProseMirror renders each line as its own paragraph. */
function squash(text: string): string {
  return text.replace(/\s+/g, '');
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fill(editor: HTMLElement, prompt: string): Promise<void> {
  editor.focus();
  const range = document.createRange();
  range.selectNodeContents(editor);
  const selection = getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  // ProseMirror picks the DOM selection up on the next selectionchange.
  await sleep(50);
  document.execCommand('delete');
  await sleep(50);
  // insertText goes through ProseMirror's own input handling, so the app's
  // state matches the box. A synthetic paste would also work, but ChatGPT
  // turns a long paste into an attached file.
  document.execCommand('insertText', false, prompt);
}

async function prefill(prompt: string): Promise<void> {
  let userActed = false;
  const onUser = (event: Event) => {
    if (event.isTrusted) userActed = true;
  };
  const events = ['keydown', 'pointerdown', 'paste', 'drop'];
  for (const type of events) document.addEventListener(type, onUser, true);

  const target = squash(prompt);
  const deadline = Date.now() + GIVE_UP_MS;
  let fills = 0;
  let settledAt: number | null = null;
  try {
    while (!userActed && Date.now() < deadline) {
      const editor = document.querySelector<HTMLElement>(COMPOSER);
      if (editor) {
        if (squash(editor.innerText) === target) {
          settledAt ??= Date.now();
          if (Date.now() - settledAt >= SETTLED_MS) return;
        } else {
          if (fills >= MAX_FILLS) return;
          fills += 1;
          settledAt = null;
          await fill(editor, prompt);
        }
      }
      await sleep(TICK_MS);
    }
  } finally {
    for (const type of events) document.removeEventListener(type, onUser, true);
  }
}

// document_start: read the link before the app rewrites the address to `/`.
const prompt = chatgptHandoff(location.href);
if (prompt) void prefill(prompt);
