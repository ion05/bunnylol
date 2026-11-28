/**
 * The Goodreads → Amazon button is only as good as the book it reads. Reading
 * a stale `__NEXT_DATA__` after a client-side navigation opens the wrong book,
 * and a page with no ISBN must still get a search rather than no button.
 */

import { describe, expect, it } from 'vitest';
import {
  amazonUrlForBook,
  bookFromJsonLd,
  bookFromNextData,
  goodreadsBookId,
} from '../src/lib/goodreads-book';

/** The shape of a live book page's `__NEXT_DATA__`, cut down to what is read. */
function nextData(legacyId: number, details: Record<string, unknown>): string {
  return JSON.stringify({
    props: {
      pageProps: {
        apolloState: {
          'Book:kca://book/other': { __typename: 'Book', id: 'kca://book/other' },
          'Book:kca://book/this': {
            __typename: 'Book',
            legacyId,
            title: 'Atomic Habits: An Easy & Proven Way to Build Good Habits & Break Bad Ones',
            primaryContributorEdge: {
              node: { __ref: 'Contributor:kca://author/1' },
              role: 'Author',
            },
            details: {
              __typename: 'BookDetails',
              isbn: null,
              isbn13: null,
              asin: null,
              ...details,
            },
          },
          'Contributor:kca://author/1': { __typename: 'Contributor', name: 'James Clear' },
        },
      },
    },
  });
}

describe('goodreadsBookId', () => {
  it('reads the id from both slug styles and ignores other pages', () => {
    expect(goodreadsBookId('/book/show/40121378-atomic-habits')).toBe('40121378');
    expect(goodreadsBookId('/book/show/40121378.Atomic_Habits')).toBe('40121378');
    expect(goodreadsBookId('/author/show/7327369.James_Clear')).toBeNull();
  });
});

describe('Goodreads book → Amazon URL', () => {
  it('opens a Kindle edition by its ASIN', () => {
    const book = bookFromNextData(nextData(40121378, { asin: 'B07D23CFGR' }), '40121378');
    expect(book && amazonUrlForBook(book)).toBe('https://www.amazon.com/dp/B07D23CFGR');
  });

  it('opens a print edition by its ISBN-10, and derives one from a 978 ISBN-13', () => {
    const both = bookFromNextData(
      nextData(18176747, { isbn: '0062273205', isbn13: '9780062273208', asin: '0062273205' }),
      '18176747',
    );
    expect(both && amazonUrlForBook(both)).toBe('https://www.amazon.com/dp/0062273205');
    const only13 = bookFromNextData(nextData(18176747, { isbn13: '9780062273208' }), '18176747');
    expect(only13 && amazonUrlForBook(only13)).toBe('https://www.amazon.com/dp/0062273205');
  });

  it('searches a 979 ISBN, which has no ISBN-10 to open', () => {
    const book = bookFromNextData(nextData(1, { isbn13: '9791032305690' }), '1');
    expect(book && amazonUrlForBook(book)).toBe(
      'https://www.amazon.com/s?k=9791032305690&i=stripbooks',
    );
  });

  it('searches the short title and author when Goodreads lists no identifier', () => {
    const book = bookFromNextData(nextData(40121378, {}), '40121378');
    expect(book && amazonUrlForBook(book)).toBe(
      'https://www.amazon.com/s?k=Atomic+Habits+James+Clear&i=stripbooks',
    );
  });

  it('ignores __NEXT_DATA__ left over from the page the tab first loaded', () => {
    // Goodreads navigates client-side; the script tag still describes book 1.
    expect(bookFromNextData(nextData(1, { asin: 'B07D23CFGR' }), '18176747')).toBeNull();
  });

  it('reads JSON-LD only when it names the title on screen', () => {
    const ld = JSON.stringify({
      '@type': 'Book',
      name: 'The Hard Thing About Hard Things',
      isbn: '9780062273208',
      author: [{ '@type': 'Person', name: 'Ben Horowitz' }],
    });
    const book = bookFromJsonLd(ld, 'The Hard Thing About Hard Things');
    expect(book && amazonUrlForBook(book)).toBe('https://www.amazon.com/dp/0062273205');
    expect(bookFromJsonLd(ld, 'Atomic Habits')).toBeNull();
  });
});
