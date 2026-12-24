/** Approved page captions pinned independently from the renderer map. */
const expectedCaptionEntries: readonly (readonly [string, string])[] = [
  [
    'examples/credit-calculator-intents/README.md',
    'Материалы учебного кредитного калькулятора: обращение, шаблоны и образцы.',
  ],
  [
    'examples/credit-calculator-intents/intent-2-credit-limit.md',
    'Замысел 2: вход шага 5 «Контекст продукта» курса анализа.',
  ],
  [
    'examples/credit-calculator-intents/intent-template.md',
    'Короткий шаблон замысла для курса анализа: подготовка «Зачем меняем процесс», шаг «Составьте замысел изменения».',
  ],
  [
    'examples/credit-calculator-intents/intents/clear-calculation-result.md',
    'Разобранный замысел курса анализа: шаги 1–3 уточняют его по частям.',
  ],
  [
    'examples/credit-calculator-intents/request-and-answers.md',
    'Учебное обращение и ответы инициатора: исходный материал курса «Намерение и план» и курса анализа.',
  ],
  [
    'examples/intent-markdown/intent.md',
    'Пример файла intent.md к подготовке «Markdown, Git, GitLab».',
  ],
  ['examples/intent-plan/intent-template.md', 'Шаблон записи намерения курса «Намерение и план».'],
  [
    'examples/intent-plan/strong-intent.md',
    'Сильный образец записи намерения курса «Намерение и план».',
  ],
  [
    'examples/intent-plan/weak-complete-intent.md',
    'Слабый полный пример к шагу 4 «Проверка и одобрение» курса «Намерение и план»: так не пишем.',
  ],
  ['examples/intent-plan/weak-intent.md', 'Слабый образец записи намерения: так не пишем.'],
  [
    'examples/legacy-calculator/observed-2026.md',
    'Наблюдения аналитика к шагу 6б «Описываем действующий продукт» курса анализа.',
  ],
  [
    'examples/legacy-calculator/baseline-current-state.md',
    'Готовый разбор шести расхождений и предпросмотр главной спецификации к шагу 6б «Описываем действующий продукт» курса анализа.',
  ],
];

export const expectedCaptions: Readonly<Record<string, string>> =
  Object.fromEntries(expectedCaptionEntries);
