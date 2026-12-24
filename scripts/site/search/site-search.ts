import { readdir, readFile } from 'node:fs/promises';
import { join, posix } from 'node:path';

import { close, createIndex, type PagefindIndex } from 'pagefind';

import { type SiteLocale, SUPPORTED_LOCALES } from '../../i18n/bilingual/bilingual-locales.ts';

/** `count` replaces the line of Pagefind where its wording does not agree with the number. */
interface Labels {
  open: string;
  close: string;
  failed: string;
  count?: string;
}

const LABELS: Record<SiteLocale, Labels> = {
  en: {
    open: 'Search',
    close: 'Close',
    failed: 'Search did not load. Check the connection and try again.',
  },
  ru: {
    open: 'Поиск',
    close: 'Закрыть',
    failed: 'Поиск не загрузился. Проверьте сеть и попробуйте ещё раз.',
    count: 'Найдено по запросу «[SEARCH_TERM]»: [COUNT]',
  },
  he: {
    open: '\u05D7\u05D9\u05E4\u05D5\u05E9',
    close: '\u05E1\u05D2\u05D9\u05E8\u05D4',
    failed:
      '\u05D4\u05D7\u05D9\u05E4\u05D5\u05E9 \u05DC\u05D0 \u05E0\u05D8\u05E2\u05DF. \u05D1\u05D3\u05E7\u05D5 \u05D0\u05EA \u05D4\u05D7\u05D9\u05D1\u05D5\u05E8 \u05D5\u05E0\u05E1\u05D5 \u05E9\u05D5\u05D1.',
  },
};

const MAGNIFIER =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"></circle><path d="m21 21-4.3-4.3"></path></svg>';

/** The button of the header; without scripts it stays hidden, as there is nothing it could open. */
export const searchButton = (locale: SiteLocale): string => {
  const { open, close: shut, failed, count } = LABELS[locale];
  const counted = count ? ` data-count-label="${count}"` : '';
  return `<button type="button" class="site-search" aria-haspopup="dialog" data-close-label="${shut}" data-failed-label="${failed}"${counted} hidden>${MAGNIFIER}<span class="site-search__label">${open}</span></button>`;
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
/* The button keeps its place until the script shows it: the header must not move after the first paint. */
.site-search[hidden] { visibility: hidden; }
.site-search:hover { color: var(--course-green-deep); }
.site-search:focus-visible { outline: 3px solid var(--course-blue); outline-offset: -3px; }
.site-topbar:not(.deck-topbar) .site-search { margin-inline-start: auto; }
.site-topbar:not(.deck-topbar) .site-search + .language-switch { margin-inline-start: var(--course-space-3); }
.deck-topbar .site-search { margin-inline-end: var(--course-space-2); }
/* The header of the presentation on a phone holds its slide buttons in one row: no room for more. */
@media (width < 760px) {
  .deck-topbar .site-search { display: none; }
}
.site-search-dialog {
  box-sizing: border-box;
  width: min(720px, calc(100vw - 2 * var(--course-page-gutter)));
  max-height: calc(100dvh - 2 * var(--course-space-4));
  margin: var(--course-space-4) auto;
  padding: 0;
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
/* The padding is inside: a click that reaches the dialog itself is a click on the backdrop. */
.site-search-dialog__body { padding: var(--course-space-4); }
.site-search-dialog__close:focus-visible { outline: 3px solid var(--course-blue); outline-offset: -3px; }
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
/* The styles of Pagefind arrive in a sublayer of this one, so the rules here win over them. */
.site-search-dialog .pagefind-ui ol {
  margin: 0;
  padding: 0;
  list-style: none;
}
.site-search-dialog .pagefind-ui mark {
  border-radius: var(--course-radius-xs);
  background: var(--course-green-soft);
  color: var(--course-ink-strong);
  font-weight: 700;
}
.site-search-dialog .pagefind-ui .pagefind-ui__search-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  padding: 0;
  border: 0;
  border-radius: var(--course-radius-sm);
  background: none;
  color: var(--course-ink-muted);
  font-size: 0;
  cursor: pointer;
}
.site-search-dialog .pagefind-ui .pagefind-ui__search-clear::after {
  content: "\\00d7" / "";
  font-size: 1.5rem;
  line-height: 1;
}
.site-search-dialog .pagefind-ui .pagefind-ui__search-clear:focus-visible {
  outline: 3px solid var(--course-blue);
  outline-offset: -3px;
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
  let field;
  let ready;

  const load = () =>
    new Promise((done, fail) => {
      // Imported into a sublayer: every rule of the site stays in the one list of layers.
      const style = document.createElement('style');
      style.textContent = '@import url("' + home + 'pagefind/pagefind-ui.css") layer(shell.pagefind);';
      const script = document.createElement('script');
      script.src = home + 'pagefind/pagefind-ui.js';
      script.addEventListener('load', done);
      script.addEventListener('error', () => {
        style.remove();
        script.remove();
        fail(new Error('search'));
      });
      // After the sheets of the page: a sheet put first would declare its layer below all of theirs.
      document.head.append(style);
      document.head.append(script);
    });

  const create = (button) => {
    const element = document.createElement('dialog');
    element.className = 'site-search-dialog';
    element.setAttribute('aria-label', button.textContent.trim());
    const shut = document.createElement('button');
    shut.type = 'button';
    shut.className = 'site-search-dialog__close';
    shut.textContent = button.dataset.closeLabel;
    shut.addEventListener('click', () => element.close());
    field = document.createElement('div');
    const body = document.createElement('div');
    body.className = 'site-search-dialog__body';
    body.append(shut, field);
    element.append(body);
    element.addEventListener('click', (event) => {
      if (event.target === element) element.close();
    });
    // Pagefind takes Escape to empty its field: in an empty field it closes the window at once.
    element.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || element.querySelector('input')?.value) return;
        event.preventDefault();
        event.stopPropagation();
        element.close();
      },
      true,
    );
    document.body.append(element);
    return element;
  };

  const mount = async (button) => {
    await load();
    const { countLabel } = button.dataset;
    field.textContent = '';
    field.removeAttribute('role');
    new window.PagefindUI({
      ...(countLabel && { translations: { one_result: countLabel, many_results: countLabel } }),
      element: field,
      bundlePath: home + 'pagefind/',
      showImages: false,
      showSubResults: false,
      resetStyles: false,
    });
  };

  const open = async (button) => {
    dialog ??= create(button);
    if (!dialog.open) dialog.showModal();
    ready ??= mount(button);
    try {
      await ready;
      dialog.querySelector('input')?.focus();
    } catch {
      // The next opening loads again.
      ready = undefined;
      field.setAttribute('role', 'alert');
      field.textContent = button.dataset.failedLabel;
    }
  };

  const install = () => {
    document.querySelectorAll('.site-search').forEach((button) => {
      button.hidden = false;
      button.addEventListener('click', () => void open(button));
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install, { once: true });
  } else {
    install();
  }
})();
`;

/** Lesson and reference pages only: the downloadable examples are templates, not text to find. */
const INDEXED_FOLDERS = ['', 'guides'];

const indexedPages = async (outputDir: string): Promise<string[]> => {
  // A build for a single edition has no folders of the other languages.
  const present = new Set(await readdir(outputDir));
  const folders = SUPPORTED_LOCALES.filter(({ code }) => present.has(code)).flatMap(({ code }) =>
    INDEXED_FOLDERS.map((folder) => posix.join(code, folder)),
  );
  const found = await Promise.all(
    folders.map(async (folder) =>
      (await readdir(join(outputDir, folder)))
        .filter((name) => name.endsWith('.html'))
        .map((name) => posix.join(folder, name)),
    ),
  );
  return found.flat().sort();
};

/** The text of one page for the index, or nothing for a page that only sends the reader on. */
const pageText = async (outputDir: string, path: string): Promise<string | undefined> => {
  const html = await readFile(join(outputDir, path), 'utf8');
  // A soft hyphen only says where a long word may break: the title is shown and found without it.
  return /http-equiv="refresh"/iu.test(html)
    ? undefined
    : html.replaceAll('<span>\u00AD</span>', '');
};

const addPages = async (index: PagefindIndex, outputDir: string): Promise<string[]> => {
  const problems: string[] = [];
  const paths = await indexedPages(outputDir);
  const texts = await Promise.all(paths.map((path) => pageText(outputDir, path)));
  const pages = paths.flatMap((sourcePath, at) => {
    const content = texts[at];
    return content === undefined ? [] : [{ sourcePath, content }];
  });
  for (const page of pages) problems.push(...(await index.addHTMLFile(page)).errors);
  return problems;
};

/** Index the text of every built language page; Pagefind keeps one index for each language. */
export const indexSite = async (outputDir: string): Promise<void> => {
  const { index, errors } = await createIndex({
    // The title of a page stands above its main area, so the whole body is read without the menus,
    // drawings (their names would pass for titles) and templates full of placeholders.
    rootSelector: 'body',
    excludeSelectors: [
      'nav',
      'footer',
      'button',
      // Links drawn as buttons: their labels ran into the next heading of an excerpt.
      '.btn',
      'svg',
      'pre',
      'textarea',
      '[aria-hidden="true"]',
      '.skip-link',
    ],
  });
  if (!index) throw new Error(`Search index: ${errors.join('; ')}`);
  try {
    const problems = await addPages(index, outputDir);
    const written = await index.writeFiles({ outputPath: join(outputDir, 'pagefind') });
    problems.push(...written.errors);
    if (problems.length > 0) throw new Error(`Search index: ${problems.join('; ')}`);
  } finally {
    await close();
  }
};
