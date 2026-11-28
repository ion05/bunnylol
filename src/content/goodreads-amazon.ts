/**
 * Goodreads book pages: a button under the title that opens the same book on
 * Amazon, or an Amazon book search when Goodreads lists no ISBN or ASIN.
 * Isolated world, shadow DOM, textContent only (invariant 11). The page's
 * JSON is read as text and parsed with JSON.parse, never as HTML.
 */

import {
  amazonUrlForBook,
  bookFromJsonLd,
  bookFromNextData,
  goodreadsBookId,
} from '../lib/goodreads-book';
import type { GoodreadsBook } from '../lib/goodreads-book';
import { mountBookButton, unmountBookButton, watchPage } from './book-button';

const HOST_ID = 'bunnylol-amazon';

let mountedFor: string | null = null;
let lastHref = location.href;

function refresh(): void {
  if (location.href !== lastHref) {
    lastHref = location.href;
    unmountBookButton(HOST_ID);
    mountedFor = null;
  }

  const bookId = goodreadsBookId(location.pathname);
  if (!bookId) {
    unmountBookButton(HOST_ID);
    mountedFor = null;
    return;
  }

  if (mountedFor && document.getElementById(HOST_ID)) return;

  const book = readBook(bookId);
  const url = book ? amazonUrlForBook(book) : null;
  if (!url) {
    unmountBookButton(HOST_ID);
    mountedFor = null;
    return;
  }

  const direct = url.includes('/dp/');
  unmountBookButton(HOST_ID);
  mountBookButton({
    hostId: HOST_ID,
    label: direct ? 'View on Amazon' : 'Search on Amazon',
    ariaLabel: direct
      ? 'View this book on Amazon (BunnyLol)'
      : 'Search Amazon for this book (BunnyLol)',
    title: direct ? 'Open the Amazon page for this edition' : 'Search Amazon Books for this title',
    url,
    anchor: mountPoint(),
  });
  mountedFor = url;
}

/**
 * The current page's book: `__NEXT_DATA__` when it is about this book id, then
 * JSON-LD when it names the title on screen, then the on-screen title and
 * author alone, which still make a search.
 */
function readBook(bookId: string): GoodreadsBook | null {
  const next = document.getElementById('__NEXT_DATA__')?.textContent;
  const fromNext = next ? bookFromNextData(next, bookId) : null;
  if (fromNext) return fromNext;

  const title = text('h1[data-testid="bookTitle"]') ?? text('#bookTitle');
  if (!title) return null;

  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    const fromLd = script.textContent ? bookFromJsonLd(script.textContent, title) : null;
    if (fromLd) return fromLd;
  }

  return {
    title,
    author: text('.ContributorLink__name') ?? text('.authorName'),
    isbn13: null,
    isbn10: null,
    asin: null,
  };
}

function text(selector: string): string | null {
  const value = document.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  return value || null;
}

function mountPoint(): Element | null {
  return (
    document.querySelector('.BookPageTitleSection') ??
    document.querySelector('h1[data-testid="bookTitle"]') ??
    document.querySelector('#bookTitle')
  );
}

watchPage(refresh);
