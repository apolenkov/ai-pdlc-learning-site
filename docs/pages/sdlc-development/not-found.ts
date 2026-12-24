// The one 404 page of the site: it speaks the language of the address and offers to resume the course.
import { continueHref, resolvePlace } from './route-strip/continue.ts';
import {
  loadProgress,
  safeStorage,
  type StorageArea,
} from './route-strip/progress/progress-store.ts';

export type NotFoundLanguage = 'en' | 'ru' | 'he';

/**
 * The language folder right after the site root. An address under the root without one is an old
 * bookmark, and those were Russian before the site had languages; anything else is the English root.
 */
export const languageOf = (pathname: string, base: string): NotFoundLanguage => {
  const [folder] = pathname.startsWith(base) ? pathname.slice(base.length).split('/') : [];
  if (folder === 'en' || folder === 'ru' || folder === 'he') return folder;
  return folder ? 'ru' : 'en';
};

/** The last open place of the course in this language; nothing for a first visit. */
export const resumeHref = (
  guides: string,
  store: StorageArea | null = safeStorage(),
): string | undefined => {
  const { place } = loadProgress(store).value;
  const resolved = resolvePlace(place, 'latest');
  return resolved ? continueHref(resolved.step, guides, place?.section) : undefined;
};

/** The one filled button is the next step: "Continue" for a returning reader, the map for a new one. */
const offer = (block: Element, href: string | undefined): void => {
  const resume = block.querySelector<HTMLAnchorElement>('[data-continue]');
  const map = block.querySelector('[data-map]');
  if (href && resume) {
    resume.setAttribute('href', href);
    resume.hidden = false;
  } else map?.classList.replace('btn--secondary', 'btn--primary');
};

/** Runs in the head: the language is set before the body is shown, the links once it is there. */
export const mountNotFound = (doc: Document, store?: StorageArea | null): void => {
  const root = doc.documentElement;
  const base = root.dataset.base ?? '/';
  const language = languageOf(doc.location.pathname, base);
  root.lang = language;
  root.dir = language === 'he' ? 'rtl' : 'ltr';
  root.dataset.language = language;
  const fill = (): void => {
    const block = doc.querySelector('main')?.querySelector(`[lang="${language}"]`);
    if (!block) return;
    const heading = block.querySelector('h1')?.textContent;
    const title = doc.querySelector('title');
    if (heading && title) title.textContent = `${heading} · AI PDLC Learning`;
    offer(block, resumeHref(`${base}${language}/guides/`, store));
  };
  // The first change of readiness comes when the document is parsed.
  doc.addEventListener('readystatechange', fill, { once: true });
};

if (typeof document !== 'undefined') mountNotFound(document);
