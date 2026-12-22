import { findTranslation } from '../i18n/core.ts';
import { minutes, groupWord, routeLabel, type RouteStep } from './model.ts';

declare global {
  interface Window {
    courseEnglishDictionary?: Readonly<Record<string, string>>;
  }
}

export type RouteTextLocale = 'ru' | 'en';
type RouteLanguage = Readonly<{
  locale: RouteTextLocale;
  dictionary: Readonly<Record<string, string>>;
}>;

/** Set only while the build renders the route for one page; in the browser the page itself names its language. */
let buildLanguage: RouteLanguage | null = null;

const routeLanguage = (): RouteLanguage =>
  buildLanguage ?? {
    locale: typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'ru',
    dictionary: typeof window === 'undefined' ? {} : (window.courseEnglishDictionary ?? {}),
  };

/** Render route markup outside the browser in the given language, with the same code as in the page. */
export const withRouteLanguage = <Result>(
  language: RouteLanguage,
  render: () => Result,
): Result => {
  buildLanguage = language;
  try {
    return render();
  } finally {
    buildLanguage = null;
  }
};

export const englishRoute = (): boolean => routeLanguage().locale === 'en';

const builtIn = new Map([
  ['Подготовка', 'Preparation'],
  ['Практика', 'Practice'],
  ['Разработка', 'Development'],
  ['Проверка и выпуск', 'Testing and release'],
  ['Курс анализа', 'Analysis course'],
  ['Намерение и план', 'Intent and plan'],
  ['Подготовка ·', 'Preparation ·'],
  ['пройден', 'passed'],
  ['вы смотрите', 'you are here'],
  ['самопроверка пройдена', 'self-check complete'],
  ['Маршрут курса', 'Course route'],
  ['Путь по сайту', 'Breadcrumbs'],
  ['Назад', 'Back'],
  ['Вперёд', 'Next'],
  ['Продолжить:', 'Continue:'],
  ['Начните:', 'Start:'],
  ['весь маршрут', 'the full route'],
  ['роликов', 'videos'],
  ['осталось', 'remaining'],
  ['пройдено', 'completed'],
  ['Зачем меняем процесс', 'Why we are changing the process'],
  ['Markdown, Git, GitLab', 'Markdown, Git, GitLab'],
  ['SDD и OpenSpec', 'SDD and OpenSpec'],
  ['Мета‑репозиторий', 'Product metarepository'],
  ['Требования в Git', 'Requirements in Git'],
  ['Проверяем и согласуем', 'Review and agree on requirements'],
  ['Изменение в OpenSpec', 'Change with OpenSpec'],
  ['Команда продукта', 'Product team'],
  ['Контекст продукта', 'Product context'],
  ['Практикум разработки', 'Development workshop'],
  ['Архитектура и дизайн', 'Architecture and design'],
  ['Тестирование и доказательства', 'Testing and evidence'],
  ['Решение о выпуске', 'Release decision'],
  ['Наблюдение за результатом', 'Observing the outcome'],
  ['Начинаем требования для нового продукта', 'Starting requirements for a new product'],
  ['Описываем действующий продукт', 'Documenting an existing product'],
  ['Проблема и эффект', 'Problem and outcome'],
  ['Границы и вопросы', 'Boundaries and questions'],
  ['План изменений', 'Change plan'],
  ['Проверка и одобрение', 'Review and approval'],
]);

/** Translate route chrome text for an explicit locale, so build-time callers can share it too. */
export const routeTextFor = (
  value: string,
  locale: RouteTextLocale,
  dictionary: Readonly<Record<string, string>> = {},
): string => {
  if (locale === 'ru') return value;
  return findTranslation(value, dictionary) ?? builtIn.get(value) ?? value;
};

export const routeText = (value: string): string => {
  const { locale, dictionary } = routeLanguage();
  return routeTextFor(value, locale, dictionary);
};

export const routeGroup = (value: string): string => routeText(value);
const routeNumberFor = (value: string, locale: RouteTextLocale): string =>
  locale === 'en' ? value.replaceAll('а', 'a').replaceAll('б', 'b') : value;
export const routeNumber = (value: string): string => routeNumberFor(value, routeLanguage().locale);

/** One route step as a reader sees it in the chosen language. */
export const routeStepLabelFor = (
  step: { number: string; title: string; course?: string; group?: string },
  locale: RouteTextLocale,
  short = false,
  dictionary: Readonly<Record<string, string>> = {},
): string => {
  if (locale === 'ru') return routeLabel(step, short);
  const title = routeTextFor(step.title, locale, dictionary);
  if (step.course === 'intent' && step.number)
    return `Intent and plan · Step ${routeNumberFor(step.number, locale)} · ${title}`;
  const fallback = routeTextFor(groupWord(step.group), locale, dictionary);
  return `${step.number ? `${short ? '' : 'Step '}${routeNumberFor(step.number, locale)}` : fallback} · ${title}`;
};

export const routeStepLabel = (
  step: { number: string; title: string; course?: string; group?: string },
  short = false,
): string =>
  englishRoute() ? routeStepLabelFor(step, 'en', short, routeLanguage().dictionary) : '';

export const routeLabelFor = (step: RouteStep, short = false): string =>
  englishRoute() ? routeStepLabel(step, short) : routeLabel(step, short);
export const routeCheckedLabel = (): string => routeText('самопроверка пройдена');
export const routeSpokenLabel = (state: 'passed' | 'current' | 'ahead'): string =>
  englishRoute()
    ? ({ passed: 'passed', current: 'you are here', ahead: '' } as const)[state]
    : ({ passed: 'пройден', current: 'вы смотрите', ahead: '' } as const)[state];
export const routeMinutes = (seconds: number): string =>
  englishRoute() ? `≈ ${Math.ceil(seconds / 60)} min` : minutes(seconds);
