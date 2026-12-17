import courseNames from '../../course-names.json' with { type: 'json' };
import type { LearnerGuide } from '../../../../../scripts/learner-guide-types.ts';

const designExample = `# Design: limit-credit-amount

## Context
Калькулятор считает локально. Границы 10 000–100 000 000 ₽ берём из системы банка, не из кода: это внешняя зависимость (см. proposal.md).

## Goals / Non-Goals
Goals: границы из системы банка, прежняя формула и локальный расчёт, ключи банка не в браузере.
Non-Goals: менять формулу, хранить введённые значения и решать за владельца продукта поведение при сбое банка.

## Decisions
Вариант А. Браузер запрашивает лимиты у системы банка напрямую: проще, но адрес и доступ к банку видны в браузере.
Вариант Б. Сервис-посредник (выбран): ключи и адрес банка на сервере, браузер знает только сервис калькулятора, введённые значения не уходят. Минус: сервис нужно сопровождать.
Критерии: безопасность, локальность данных, сложность сопровождения, проверяемость. Решение: Б.

### ADR
Status: proposed
Context: see Context and proposal.md.
Decision: лимиты получает сервис-посредник и отдаёт странице; формула остаётся в браузере.
Consequences: нужны контракт, мониторинг и проверка сервиса; без системы банка границы из кода не подставляем.

## Risks / Trade-offs
- [Система банка недоступна] → показать согласованную ошибку после ответа владельца продукта.

## Migration Plan
1. Добавить сервис-посредник и контракт. 2. Переключить страницу. 3. Проверить сценарии и откат.

## Open Questions
Что показывать при сбое системы банка? Решает владелец продукта; поведение не придумываем.`;

const designTemplate = `# Design: limit-credit-amount

## Context
<состояние и ограничения; ссылка на proposal.md>

## Goals / Non-Goals
Goals: <...> Non-Goals: <...>

## Decisions
Вариант А. <название>: плюсы <...>, минусы <...>.
Вариант Б. <название>: плюсы <...>, минусы <...>.
Критерии: <...> Решение: <А или Б>.

### ADR
Status: proposed
Context: <...>
Decision: <...>
Consequences: <...>

## Risks / Trade-offs
- [<риск>] → <что делаем>

## Migration Plan
1. <шаг>

## Open Questions
<вопрос или «нет»>`;

export const stage: LearnerGuide = {
  title: courseNames.guides.architecture.title,
  summary:
    'Цель урока — записать одно архитектурное решение для limit-credit-amount в design.md OpenSpec по формату ADR (Architecture Decision Record — короткая запись решения). В файле два настоящих варианта, критерии выбора, решение, последствия и способ проверки — этого достаточно архитектору до кода.',
  output:
    'Файл openspec/changes/limit-credit-amount/design.md: одно архитектурное решение с двумя вариантами, критериями, последствиями и проверкой; статус «предложено» до утверждения архитектором.',
  check: [
    'В design.md два настоящих варианта и критерии выбора с оценкой каждого?',
    'Решение не противоречит требованиям: границы 10 000 и 100 000 000 ₽ включительно, вне диапазона ошибка и «—», формула и локальный расчёт не меняются?',
    'Названы последствия и конкретные проверки после реализации?',
    'Указаны статус, ссылки на требование и изменение, условия пересмотра?',
    'Сохранены разделы design.md OpenSpec: контекст, цели / вне цели, решения, риски и компромиссы, план миграции, открытые вопросы?',
  ],
  checkAnswer:
    '<p><strong>Разобранный ответ.</strong> В примере выбран вариант Б — сервис-посредник: ключи и адрес банка не попадают в браузер, введённые значения не отправляются. Вариант А проще, но открывает системе банка прямой доступ из браузера. Последствия: сервис нужно сопровождать; формула и расчёт остаются в браузере. Проверка: 10 000 и 100 000 000 ₽ считаются, 9 999 и 100 000 001 ₽ дают ошибку и «—»; в браузере нет ключей и запроса к банку. Поведение при сбое банка — открытый вопрос владельцу продукта.</p>',
  next: 'delivery',
  tools: ['VS Code', 'OpenSpec CLI', 'Markdown'],
  roles: [
    'Архитектор проверяет решение и утверждает ADR; владелец продукта подтверждает смысл требований; модель готовит черновик по запросу.',
  ],
  corporate: 'Храните design.md в папке изменения OpenSpec в Git рядом с требованиями.',
  workaround:
    'Если система банка ещё не выдаёт границы, запишите открытый вопрос и не подставляйте вымышленные значения.',
  steps: [
    {
      title: 'Одно решение в design.md',
      links: [
        ['ADR: шаблон Найгарда (adr.github.io)', 'https://adr.github.io/adr-templates/'],
        [
          'OpenSpec: схема spec-driven и design.md',
          'https://openspec.dev/docs/schemas/spec-driven',
        ],
      ],
      actions: [
        'Откройте в своей папке требований файл <code>openspec/changes/limit-credit-amount/design.md</code>. Скопируйте в него готовый шаблон из блока «Шаблон · design.md» целиком; остальные файлы изменения и код не меняйте. Факты и требования — в <a href="examples/credit-calculator-intents/README.html">учебных запросах кредитного калькулятора</a> (<a href="examples/credit-calculator-intents/README.md" download>Скачать .md</a>). Шаблон OpenSpec можно получить и одной командой. В терминале:<pre><code>npm exec openspec -- instructions design --change limit-credit-amount</code></pre>',
        'Решите сами: сравните два варианта по критериям из примера — безопасность (где остаются ключи и адрес банка), локальность (введённые значения не уходят), сложность сопровождения и проверяемость. Выберите вариант и запишите решение, последствия и проверку в <code>design.md</code>. Модель (ИИ) по вашему запросу готовит только черновик по вашим фактам и шаблону: не выбирает вариант за вас, не придумывает требования и не меняет файлы без вашей команды.',
        'Проверьте файл по самопроверке на этой странице. Статус «предложено» ставит автор; архитектор утверждает ADR, владелец продукта подтверждает, что решение не меняет смысл требований. Требования, формулу и код на этом уроке не меняйте.',
      ],
      example: {
        label: 'Пример · design.md для limit-credit-amount (учебный)',
        i18nPre: 'template',
        content: designExample,
      },
      examples: [
        {
          label: 'Шаблон · design.md (скопируйте в файл)',
          i18nPre: 'template',
          content: designTemplate,
        },
      ],
      result:
        'В <code>openspec/changes/limit-credit-amount/design.md</code> лежит одно архитектурное решение: два варианта, критерии, решение, последствия и проверка; остальные файлы изменения и код не тронуты.',
      trouble:
        'Если в файле нет двух вариантов, критериев или проверки, дополните его. Если решение противоречит требованиям, вернитесь к требованиям и согласуйте новое решение с архитектором и владельцем продукта.',
      advanced: null,
      figure: {
        html: '<figure class="course-figure course-figure--wide"><div class="course-figure__viewport" role="group" tabindex="0" aria-label="Схема с прокруткой при узком окне"><svg viewBox="0 0 1200 190" role="img" aria-labelledby="arch-fig-t arch-fig-d"><title id="arch-fig-t">От контекста к решению и проверке</title><desc id="arch-fig-d">Контекст: лимиты из системы банка. Два варианта: браузер напрямую или сервис-посредник. Критерии: безопасность, локальность, сложность, проверка. Решение: сервис-посредник, статус предложено. Проверка: границы 10 000 и 100 000 000 ₽ включительно, вне диапазона ошибка и «—».</desc><defs><marker id="arch-fig-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="10" markerHeight="10" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#216650"/></marker></defs><g><rect x="20" y="24" width="208" height="140" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="32" y="54">Контекст</text><text class="course-figure__small" x="32" y="84">лимиты из системы</text><text class="course-figure__small" x="32" y="106">банка; внешняя</text><text class="course-figure__small" x="32" y="128">зависимость</text></g><path d="M228 94H260" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#arch-fig-arrow)"/><g><rect x="262" y="24" width="208" height="140" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="274" y="54">Два варианта</text><text class="course-figure__small" x="274" y="84">А: браузер</text><text class="course-figure__small" x="274" y="106">напрямую</text><text class="course-figure__small" x="274" y="128">Б: сервис-посредник</text></g><path d="M470 94H502" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#arch-fig-arrow)"/><g><rect x="504" y="24" width="208" height="140" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="516" y="54">Критерии</text><text class="course-figure__small" x="516" y="84">безопасность,</text><text class="course-figure__small" x="516" y="106">локальность,</text><text class="course-figure__small" x="516" y="128">сложность, проверка</text></g><path d="M712 94H744" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#arch-fig-arrow)"/><g><rect x="746" y="24" width="208" height="140" rx="12" fill="#e3f0ea" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="758" y="54">Решение</text><text class="course-figure__small" x="758" y="84">Б: сервис-посредник</text><text class="course-figure__small" x="758" y="106">статус: предложено</text></g><path d="M954 94H986" fill="none" stroke="#216650" stroke-width="2.5" marker-end="url(#arch-fig-arrow)"/><g><rect x="988" y="24" width="196" height="140" rx="12" fill="#fffdf8" stroke="#216650" stroke-width="1.5"/><text class="course-figure__title" x="1000" y="54">Проверка</text><text class="course-figure__small" x="1000" y="84">границы 10 000 и</text><text class="course-figure__small" x="1000" y="106">100 000 000 ₽;</text><text class="course-figure__small" x="1000" y="128">вне — ошибка и «—»</text></g></svg></div><figcaption>От контекста к решению и проверке: один выбор и его последствия.</figcaption></figure>',
      },
      nextUse: { href: 'd1-delivery.html', label: 'Практикум разработки' },
    },
  ],
};
