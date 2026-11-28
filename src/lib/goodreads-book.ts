/**
 * Turn a Goodreads book page into an Amazon destination: the reverse of
 * `amazon-book.ts`.
 *
 * Pure: page data in, a URL or null out. The content script hands over the
 * text of the page's own JSON (`__NEXT_DATA__` and JSON-LD) and the visible
 * title and author; nothing here touches the DOM.
 *
 * Goodreads is a Next.js app, so `__NEXT_DATA__` describes the page the tab
 * first loaded, not the one it navigated to client-side. A book is only read
 * from it when its `legacyId` matches the id in the current URL, and JSON-LD
 * only counts when its name is the title on screen. Anything stale falls
 * through to a title + author search, which is never the wrong book.
 */

import { isValidIsbn10, isValidIsbn13 } from './amazon-book';

export interface GoodreadsBook {
  title: string | null;
  author: string | null;
  isbn13: string | null;
  isbn10: string | null;
  asin: string | null;
}

/** `/book/show/40121378-atomic-habits` and `/book/show/40121378.Atomic_Habits`. */
const BOOK_PATH_RE = /^\/(?:[a-z]{2}\/)?book\/show\/(\d+)(?=[-._/?#]|$)/;

const ASIN_RE = /^[A-Z0-9]{10}$/;

export function goodreadsBookId(pathname: string): string | null {
  return pathname.match(BOOK_PATH_RE)?.[1] ?? null;
}

/** The book in `__NEXT_DATA__` whose legacy id is `bookId`, or null. */
export function bookFromNextData(json: string, bookId: string): GoodreadsBook | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  const state = dig(data, 'props', 'pageProps', 'apolloState');
  if (!isRecord(state)) return null;

  for (const entry of Object.values(state)) {
    if (!isRecord(entry) || entry.__typename !== 'Book') continue;
    if (String(entry.legacyId) !== bookId) continue;
    const details = isRecord(entry.details) ? entry.details : {};
    const ref = dig(entry, 'primaryContributorEdge', 'node', '__ref');
    const contributor = typeof ref === 'string' ? state[ref] : null;
    return {
      title: str(entry.title),
      author: isRecord(contributor) ? str(contributor.name) : null,
      isbn13: str(details.isbn13),
      isbn10: str(details.isbn),
      asin: str(details.asin),
    };
  }
  return null;
}

/** ISBN and author off a schema.org Book, when it names `title`. */
export function bookFromJsonLd(json: string, title: string): GoodreadsBook | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(data) || data['@type'] !== 'Book') return null;
  const name = str(data.name);
  if (!name || normalise(decodeEntities(name)) !== normalise(title)) return null;
  const isbn =
    str(data.isbn)
      ?.replace(/[^0-9Xx]/g, '')
      .toUpperCase() ?? null;
  const author = Array.isArray(data.author) ? data.author[0] : data.author;
  return {
    title: decodeEntities(name),
    author: isRecord(author) ? str(author.name) : null,
    isbn13: isbn?.length === 13 ? isbn : null,
    isbn10: isbn?.length === 10 ? isbn : null,
    asin: null,
  };
}

/**
 * The Amazon page for this edition, or a book search when Goodreads names no
 * identifier Amazon can open directly. Null only when there is nothing to
 * search for either.
 */
export function amazonUrlForBook(book: GoodreadsBook): string | null {
  const isbn10 = book.isbn10?.toUpperCase();
  if (isbn10 && isValidIsbn10(isbn10)) return dp(isbn10);

  const isbn13 = book.isbn13?.replace(/\D/g, '');
  if (isbn13 && isValidIsbn13(isbn13)) {
    // A 979 ISBN has no ISBN-10, so no ASIN to open: search the number.
    const converted = isbn13ToIsbn10(isbn13);
    return converted ? dp(converted) : search(isbn13);
  }

  const asin = book.asin?.toUpperCase();
  if (asin && ASIN_RE.test(asin)) return dp(asin);

  const title = book.title ? shortTitle(book.title) : '';
  if (!title) return null;
  return search([title, book.author ?? ''].join(' ').trim());
}

/** 978 ISBN-13 to the ISBN-10 Amazon uses as a print book's ASIN. */
export function isbn13ToIsbn10(isbn13: string): string | null {
  if (!isbn13.startsWith('978') || !isValidIsbn13(isbn13)) return null;
  const body = isbn13.slice(3, 12);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(body[i]) * (10 - i);
  const check = (11 - (sum % 11)) % 11;
  return body + (check === 10 ? 'X' : String(check));
}

/**
 * "Atomic Habits: An Easy & Proven Way…" searches better as "Atomic Habits".
 * Long subtitles drown the author in Amazon's ranking.
 */
function shortTitle(title: string): string {
  const head = title.split(/:\s/)[0]?.trim() ?? '';
  return head || title.trim();
}

function dp(asin: string): string {
  return `https://www.amazon.com/dp/${asin}`;
}

function search(query: string): string {
  return `https://www.amazon.com/s?k=${encodeURIComponent(query).replace(/%20/g, '+')}&i=stripbooks`;
}

function dig(value: unknown, ...keys: string[]): unknown {
  let at = value;
  for (const key of keys) {
    if (!isRecord(at) || !Object.hasOwn(at, key)) return undefined;
    at = at[key];
  }
  return at;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** JSON-LD on Goodreads escapes `&` as `&amp;` inside the JSON string. */
function decodeEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function normalise(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}
