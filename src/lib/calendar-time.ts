/**
 * Whether a piece of text on a Google Calendar event chip is only a time, so
 * the blur can leave it readable and hide everything else. Pure, so the one
 * question a leak hangs on is tested with plain strings.
 *
 * It errs toward blurring: a chip's title is the thing being hidden, so text
 * passes only when every word is time-shaped AND at least one carries a colon
 * or am/pm. A bare "2026" or "10" is a title as far as this is concerned. Text
 * with no words at all (", " or " – ") is separator punctuation and passes.
 */

const CLOCK = /^\d{1,2}(?::\d{2})?(?:[ap]\.?m\.?)?$/;
const MERIDIEM = /^[ap]\.?m\.?$/;
const CONNECTIVES = new Set(['to', 'until']);
const NAMED = new Set(['noon', 'midnight']);

export function isTimeText(text: string): boolean {
  const words = text
    .toLowerCase()
    .split(/[\s,–—−-]+/)
    .filter(Boolean);
  let marked = words.length === 0;
  for (const word of words) {
    if (CONNECTIVES.has(word)) continue;
    if (NAMED.has(word) || MERIDIEM.test(word)) {
      marked = true;
      continue;
    }
    if (!CLOCK.test(word)) return false;
    if (word.includes(':') || /[ap]\.?m\.?$/.test(word)) marked = true;
  }
  return marked;
}
