/**
 * Amazon book pages: a button next to the title that opens the same book on
 * Goodreads. Isolated world, shadow DOM, textContent only. The page is never
 * parsed as HTML we did not write (invariant 11).
 */

import { goodreadsUrlForPage, isAmazonProductPath } from '../lib/amazon-book';
import { mountBookButton, unmountBookButton, watchPage } from './book-button';

const HOST_ID = 'bunnylol-goodreads';

let mountedFor: string | null = null;
let lastHref = location.href;

function refresh(): void {
  if (location.href !== lastHref) {
    lastHref = location.href;
    unmountBookButton(HOST_ID);
    mountedFor = null;
  }

  if (!isAmazonProductPath(location.pathname)) {
    unmountBookButton(HOST_ID);
    mountedFor = null;
    return;
  }

  if (mountedFor && document.getElementById(HOST_ID)) return;

  const url = goodreadsUrlForPage(location.pathname, document.documentElement.innerHTML);
  if (!url) {
    unmountBookButton(HOST_ID);
    mountedFor = null;
    return;
  }

  unmountBookButton(HOST_ID);
  mountBookButton({
    hostId: HOST_ID,
    label: 'View on Goodreads',
    ariaLabel: 'View this book on Goodreads (BunnyLol)',
    title: 'Open the Goodreads page for this book',
    url,
    anchor: mountPoint(),
  });
  mountedFor = url;
}

function mountPoint(): Element | null {
  return (
    document.querySelector('#productTitle') ??
    document.querySelector('#title') ??
    document.querySelector('#titleSection')
  );
}

watchPage(refresh);
