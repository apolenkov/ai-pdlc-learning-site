import { findTranslation, normalizeTranslationText, type TranslationDictionary } from './core.ts';

const COMMON_PAGE_TITLES = new Map(
  [
    ['Шаг 1 · Требования в Git', 'Step 1 · Requirements in Git'],
    ['Шаг 2 · Проверяем и согласуем требования', 'Step 2 · Review and agree on requirements'],
    ['Шаг 3 · Оформляем изменение в OpenSpec', 'Step 3 · Prepare a change in OpenSpec'],
    ['Шаг 4 · Как работает команда продукта', 'Step 4 · How the product team works'],
    ['Шаг 5 · Требования в контексте продукта', 'Step 5 · Requirements in the product context'],
    [
      'Шаг 6а · Начинаем требования для нового продукта',
      'Step 6a · Starting requirements for a new product',
    ],
    ['Шаг 6б · Описываем действующий продукт', 'Step 6b · Documenting an existing product'],
    [
      'Шаг 7 · Практика разработки по согласованным требованиям',
      'Step 7 · Implementing agreed requirements',
    ],
    [
      'Намерение и план · Шаг 1 · Проблема и эффект',
      'Intent and plan · Step 1 · Problem and outcome',
    ],
    [
      'Намерение и план · Шаг 2 · Границы и вопросы',
      'Intent and plan · Step 2 · Boundaries and questions',
    ],
    ['Намерение и план · Шаг 3 · План изменений', 'Intent and plan · Step 3 · Change plan'],
    [
      'Намерение и план · Шаг 4 · Проверка и одобрение',
      'Intent and plan · Step 4 · Review and approval',
    ],
  ].map(([source, target]) => [normalizeTranslationText(source!), target!]),
);

/**
 * English text assembled around a translated part: copy labels, page titles and reading time.
 * The build and the browser share it, so a label reads the same in the HTML and after a script changes it.
 */
export const englishDynamicText = (
  value: string,
  dictionary: TranslationDictionary,
): string | undefined => {
  const copyCommand = /^Скопировать: ([\s\S]*)$/u.exec(value);
  if (copyCommand) {
    const copyLabel = findTranslation('Скопировать', dictionary);
    const translatedLabel = findTranslation(copyCommand[1]!, dictionary);
    if (copyLabel === undefined) return undefined;
    return `${copyLabel}: ${translatedLabel ?? copyCommand[1]}`;
  }
  const pageTitle = /^(.*?)( · AI PDLC Learning)$/u.exec(value.trim());
  if (pageTitle) {
    const normalizedTitle = normalizeTranslationText(pageTitle[1]!);
    const translatedTitle =
      findTranslation(pageTitle[1]!, dictionary) ?? COMMON_PAGE_TITLES.get(normalizedTitle);
    if (translatedTitle !== undefined) return translatedTitle + pageTitle[2];
  }
  const match =
    /^На этом шаге вы провели (.+?), на всём маршруте — (.+?)\. Время хранится только в этом браузере и никуда не отправляется; считается, пока вкладка на экране\.$/u.exec(
      value.trim(),
    );
  if (!match) return undefined;
  const duration = (text: string): string =>
    text
      .replace(/меньше минуты/giu, 'under a minute')
      .replace(/≈\s*(\d+)\s*мин/giu, 'about $1 min');
  return `On this step, you spent ${duration(match[1]!)}; on the full route, ${duration(match[2]!)}. Time stays in this browser and is not sent anywhere; it counts while the tab is visible.`;
};
