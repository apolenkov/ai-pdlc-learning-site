import { fileURLToPath } from 'node:url';

import { readGuideScript } from '../guides/guide-content.ts';
import { lessonIdOf, lessonRouteBlock } from '../guides/lesson-page.ts';
import { bundleBrowserScript } from '../lib/bundle-browser-script.ts';
import { normalizeTranslationText, type TranslationDictionary } from './core.ts';
import { translateHtml, type HtmlTranslationOptions } from './html.ts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const SCRIPTS_OF_A_LESSON = ['course-motion.ts', 'guides/assets/video/guide-video.ts'];

const readScripts = async (): Promise<string> => {
  const sources = await Promise.all([
    readGuideScript(),
    ...SCRIPTS_OF_A_LESSON.map((name) =>
      bundleBrowserScript(ROOT, `${ROOT}docs/pages/sdlc-development/${name}`),
    ),
  ]);
  return normalizeTranslationText(sources.join('\n').replaceAll(/\\xa0|\\u00a0/giu, ' '));
};

let scripts: Promise<string> | undefined;
/** Source text of the scripts a lesson page runs: what they may still write into the page. */
const lessonScriptText = (): Promise<string> => (scripts ??= readScripts());

export type TranslatedPage = {
  html: string;
  /** What the browser translator of the page needs. */
  dictionary: TranslationDictionary;
};

/**
 * Translate a page and pick the dictionary its browser translator gets.
 * A lesson is translated here as a whole, so its page keeps only the entries that a script can still
 * ask for: those the HTML did not use and those that a script or the route strip writes again.
 */
export const translatePage = async (
  source: string,
  locale: 'en' | 'he',
  dictionary: TranslationDictionary,
  dynamicText: NonNullable<HtmlTranslationOptions['dynamicText']>,
): Promise<TranslatedPage> => {
  const used = new Set<string>();
  const translate = (html: string): string =>
    translateHtml(html, locale, dictionary, { dynamicText, used });
  // The English catalogs also reword their own first version, so an English page takes two passes.
  const html = locale === 'en' ? translate(translate(source)) : translate(source);
  if (!lessonIdOf(source)) return { html, dictionary };
  const rewritten = (await lessonScriptText()) + normalizeTranslationText(lessonRouteBlock(source));
  return {
    html,
    dictionary: Object.fromEntries(
      Object.entries(dictionary).filter(([key]) => {
        const text = normalizeTranslationText(key);
        return !used.has(text) || rewritten.includes(text);
      }),
    ),
  };
};
