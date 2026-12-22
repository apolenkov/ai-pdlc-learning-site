export const SUPPORTED_LOCALES = [
  {
    code: 'en',
    label: 'Language',
    nativeLabel: 'English',
    dir: 'ltr',
    ogLocale: 'en_US',
    videoLocale: 'en',
    redirectTitle: 'This section has moved',
    redirectHomeLabel: 'Open the English home page',
    redirectLabel: 'Open this page in English',
  },
  {
    code: 'ru',
    label: 'Язык',
    nativeLabel: 'Русский',
    dir: 'ltr',
    ogLocale: 'ru_RU',
    videoLocale: 'ru',
    redirectTitle: 'Страница на русском',
    redirectHomeLabel: 'Открыть русскую главную страницу',
    redirectLabel: 'Русская версия страницы',
  },
  {
    code: 'he',
    label: 'שפה',
    nativeLabel: 'עברית (HE)',
    dir: 'rtl',
    ogLocale: 'he_IL',
    redirectTitle: 'הדף עבר לכתובת חדשה',
    redirectHomeLabel: 'לדף הבית בעברית',
    redirectLabel: 'לדף בעברית',
  },
] as const;

/** Every language under its own name, whatever the page language is. */
export const LANGUAGE_NAMES = { ru: 'Русский', en: 'English', he: 'עברית' } as const;

export type SiteLocale = (typeof SUPPORTED_LOCALES)[number]['code'];
export type VideoLocale = 'en' | 'ru';
export const VIDEO_LOCALES: VideoLocale[] = SUPPORTED_LOCALES.flatMap((locale) =>
  'videoLocale' in locale && locale.videoLocale ? [locale.videoLocale] : [],
);

export const SITE_ORIGIN = 'https://apolenkov.github.io';

/** The repository name used by a local build; CI passes the name of the repository it builds. */
export const DEFAULT_SITE_NAME = 'ai-pdlc-learning-site';

/** GitHub Pages serves a project site under the repository name; reject anything that is not a name. */
export const basePathFor = (siteName: string): string => {
  const name = siteName.trim().replace(/^\/+|\/+$/gu, '');
  if (!/^[a-z0-9][a-z0-9-]*$/u.test(name))
    throw new Error(`PAGES_SITE_NAME must be a repository name, not ${JSON.stringify(siteName)}`);
  return `/${name}/`;
};

export const PUBLIC_BASE_PATH = basePathFor(process.env.PAGES_SITE_NAME ?? DEFAULT_SITE_NAME);
export const SITE_URL = `${SITE_ORIGIN}${PUBLIC_BASE_PATH}`;
/** The language of the page sources and of the site root. */
export const PRIMARY_LOCALE = 'en' satisfies SiteLocale;
/** Addresses without a language folder were Russian before the site had languages: they still lead there. */
export const LEGACY_LOCALE = 'ru' satisfies SiteLocale;
