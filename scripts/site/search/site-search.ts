import { join } from 'node:path';

import { close, createIndex } from 'pagefind';

import type { SiteLocale } from '../../i18n/bilingual-locales.ts';

const LABELS: Record<SiteLocale, { open: string; close: string }> = {
  en: { open: 'Search', close: 'Close' },
  ru: { open: 'Поиск', close: 'Закрыть' },
  he: { open: '\u05D7\u05D9\u05E4\u05D5\u05E9', close: '\u05E1\u05D2\u05D9\u05E8\u05D4' },
};

const MAGNIFIER =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"></circle><path d="m21 21-4.3-4.3"></path></svg>';

/** The button of the header; without scripts it stays hidden, as there is nothing it could open. */
export const searchButton = (locale: SiteLocale): string => {
  const { open, close: shut } = LABELS[locale];
  return `<button type="button" class="site-search" aria-haspopup="dialog" data-close-label="${shut}" hidden>${MAGNIFIER}<span class="site-search__label">${open}</span></button>`;
};

export const SEARCH_CSS = `
@layer shell {
.site-search {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  align-self: center;
  justify-content: center;
  gap: var(--course-space-2);
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--course-radius-sm);
  background: none;
  color: var(--course-ink-muted);
  font-family: var(--course-font-body);
  font-size: var(--course-text-small);
  font-weight: 600;
  line-height: 1.4286;
  cursor: pointer;
}
.site-search[hidden] { display: none; }
.site-search:hover { color: var(--course-green-deep); }
.site-search:focus-visible { outline: 3px solid var(--course-blue); outline-offset: -3px; }
.site-topbar:not(.deck-topbar) .site-search { margin-inline-start: auto; }
.site-topbar:not(.deck-topbar) .site-search + .language-switch { margin-inline-start: var(--course-space-3); }
.deck-topbar .site-search { margin-inline-end: var(--course-space-2); }
.site-search-dialog {
  box-sizing: border-box;
  width: min(720px, calc(100vw - 2 * var(--course-page-gutter)));
  max-height: calc(100dvh - 2 * var(--course-space-4));
  margin: var(--course-space-4) auto;
  padding: var(--course-space-4);
  overflow: auto;
  border: 0;
  border-radius: var(--course-radius-md);
  background: var(--course-paper-1);
  color: var(--course-ink-strong);
  font-family: var(--course-font-body);
  box-shadow: var(--course-shadow-pop);
  --pagefind-ui-primary: var(--course-green);
  --pagefind-ui-text: var(--course-ink-strong);
  --pagefind-ui-background: var(--course-paper-1);
  --pagefind-ui-border: var(--course-line-control);
  --pagefind-ui-font: var(--course-font-body);
  --pagefind-ui-scale: 0.8;
}
.site-search-dialog::backdrop { background: rgb(31 42 36 / 45%); }
.site-search-dialog__close {
  display: block;
  min-height: 44px;
  margin-inline-start: auto;
  padding-inline: var(--course-space-2);
  border: 0;
  background: none;
  color: var(--course-ink-muted);
  font: inherit;
  font-size: var(--course-text-small);
  font-weight: 600;
  cursor: pointer;
}
@media (width < 760px) {
  .site-search__label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
}
}
`;

/** The index and its interface load on the first opening, not with the page. */
export const searchScript = `
(() => {
  // Each edition has a copy of this script; the index is one for the site and lies beside the editions.
  const home = new URL('.', document.currentScript.src).href.replace(/\\/(?:en|ru|he)\\/$/, '/');
  let dialog;

  const load = () =>
    new Promise((done, fail) => {
      const style = document.createElement('link');
      style.rel = 'stylesheet';
      style.href = home + 'pagefind/pagefind-ui.css';
      const script = document.createElement('script');
      script.src = home + 'pagefind/pagefind-ui.js';
      script.addEventListener('load', done);
      script.addEventListener('error', fail);
      document.head.prepend(style);
      document.head.append(script);
    });

  const create = async (button) => {
    await load();
    const element = document.createElement('dialog');
    element.className = 'site-search-dialog';
    element.setAttribute('aria-label', button.textContent.trim());
    const shut = document.createElement('button');
    shut.type = 'button';
    shut.className = 'site-search-dialog__close';
    shut.textContent = button.dataset.closeLabel;
    shut.addEventListener('click', () => element.close());
    const field = document.createElement('div');
    element.append(shut, field);
    element.addEventListener('click', (event) => {
      if (event.target === element) element.close();
    });
    document.body.append(element);
    new window.PagefindUI({
      element: field,
      bundlePath: home + 'pagefind/',
      showImages: false,
      showSubResults: false,
      resetStyles: false,
    });
    return element;
  };

  const install = () => {
    document.querySelectorAll('.site-search').forEach((button) => {
      button.hidden = false;
      button.addEventListener('click', async () => {
        dialog ??= create(button);
        const element = await dialog;
        element.showModal();
        element.querySelector('input')?.focus();
      });
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install, { once: true });
  } else {
    install();
  }
})();
`;

/** Index the text of the main area of every built language page; Pagefind keeps one index for each language. */
export const indexSite = async (outputDir: string): Promise<void> => {
  const { index, errors } = await createIndex({ rootSelector: 'main' });
  if (!index) throw new Error(`Search index: ${errors.join('; ')}`);
  try {
    const added = await index.addDirectory({ path: outputDir, glob: '{en,ru,he}/**/*.html' });
    const written = await index.writeFiles({ outputPath: join(outputDir, 'pagefind') });
    const problems = [...added.errors, ...written.errors];
    if (problems.length > 0) throw new Error(`Search index: ${problems.join('; ')}`);
  } finally {
    await close();
  }
};
