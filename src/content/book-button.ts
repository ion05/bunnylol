/**
 * The shadow-DOM button both book content scripts mount: "View on Goodreads"
 * on Amazon, "View on Amazon" on Goodreads. Isolated world, textContent only.
 * The page is never parsed as HTML we did not write (invariant 11).
 */

/**
 * Copied by hand from design/tokens.css, the same way go.html does. This sheet
 * lives in a shadow root on someone else's site, so the extension's tokens.css
 * is not on the page, and Inter is not loaded there either. The sand fill and
 * dark label are the brand pair that already meets contrast on a white page.
 */
export const SHADOW_CSS = `
:host { all: initial; }
.wrap { display: block; margin: 8px 0 12px; }
button {
  font: 600 13px/1.3 -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, system-ui, sans-serif;
  background: #e1ab76;
  color: #1a1a1a;
  border: 0;
  border-radius: 6px;
  padding: 6px 12px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
button:hover { background: #d69b5d; }
button:focus-visible { outline: 2px solid #895420; outline-offset: 2px; }
svg { width: 14px; height: 14px; flex: none; }
`;

export interface BookButton {
  hostId: string;
  label: string;
  ariaLabel: string;
  title: string;
  url: string;
  /** Where the button goes: right after this element, or pinned top-right. */
  anchor: Element | null;
}

export function mountBookButton(spec: BookButton): void {
  const host = document.createElement('div');
  host.id = spec.hostId;
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = SHADOW_CSS;

  const wrap = document.createElement('div');
  wrap.className = 'wrap';

  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', spec.ariaLabel);
  button.title = spec.title;
  button.append(bookIcon(), document.createTextNode(spec.label));
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    location.assign(spec.url);
  });

  wrap.append(button);
  shadow.append(style, wrap);

  if (spec.anchor) {
    spec.anchor.insertAdjacentElement('afterend', host);
    return;
  }
  host.style.position = 'fixed';
  host.style.top = '72px';
  host.style.right = '16px';
  host.style.zIndex = '2147483646';
  document.documentElement.append(host);
}

export function unmountBookButton(hostId: string): void {
  document.getElementById(hostId)?.remove();
}

/**
 * Run `refresh` now and again (debounced) whenever the page changes. Both
 * sites swap content client-side, and both re-render over the button.
 */
export function watchPage(refresh: () => void): void {
  let debounce = 0;
  const boot = (): void => {
    refresh();
    const observer = new MutationObserver(() => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(refresh, 120);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}

function bookIcon(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M3 2.5h6.5A2.5 2.5 0 0 1 12 5v8.5H5.5A2.5 2.5 0 0 0 3 11V2.5zm0 0V11');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}
