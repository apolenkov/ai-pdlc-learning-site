# course-home Specification

## Purpose

Требования к страницам обучения: подготовка, «Намерение и план» и «Анализ требований» — у каждой один вход и один список своих уроков, прежние якоря живы; честное сравнение процессов ведения требований (Confluence и Markdown/Git) в подготовке 1.

## Requirements

### Requirement: Each page lists only its own lessons

Обучение SHALL иметь три страницы со списком уроков: `guides/preparation.html` — П1, П2, П3, П4; `guides/intent.html` — шаги 1–4 этапа «Намерение и план»; `guides/index.html` — шаги 1–5, 6а и 6б этапа «Анализ требований». Списки SHALL собираться из `course-names.json`. Каждый урок SHALL стоять на своей странице один раз, уроков другой страницы в списке SHALL NOT быть.

#### Scenario: Read the steps of a stage

- **WHEN** читатель проходит список на странице этапа сверху вниз
- **THEN** он видит только шаги этого этапа по порядку, а у анализа после шага 5 — ветви 6а и 6б с одной строкой о выборе

#### Scenario: Read on desktop and phone

- **WHEN** страница со списком открыта на ширинах 1440 и 390
- **THEN** номер, название, результат, «Нужно», состояние и ссылка читаются без обрезки, наложения и горизонтальной прокрутки

#### Scenario: Find a step once

- **WHEN** читатель ищет ссылку на урок в списке
- **THEN** она одна, а другого перечня уроков на странице нет

### Requirement: Honest comparison of requirement workflows

Сравнение SHALL стоять в раскрывающемся блоке первого шага подготовки 1, а не на страницах со списком уроков. Раздел SHALL различать человеческое согласование ФС, историю изменений, ревью конкретных правок, связь требований с кодом и тестами, CI и работу агентов. Он SHALL признавать историю и сравнение версий Confluence, возможные интеграции/API и необходимость настройки GitLab/CI и связей; не обещать качество требований от формата или наличия подписи.

#### Scenario: Choose a process for an approved FS

- **WHEN** читатель сравнивает Confluence с цепочкой согласования и Markdown/Git
- **THEN** видно, что согласование подтверждает решение людей, а связь с реализацией требует отдельных доказательств и настройки в любом инструменте

### Requirement: CE approvals do not enforce the course acceptance rule

Раздел SHALL указывать, что в GitLab CE одобрения MR необязательны и не блокируют слияние. Правило одобрения SHALL быть ограничено сценарием курса и ручной проверкой техлида, а не представлено гарантией платформы или универсальным правилом.

#### Scenario: Separate CE approval from a merge gate

- **WHEN** читатель сопоставляет кнопку Approve в GitLab CE со строгой цепочкой согласования ФС
- **THEN** видно, что одобрение само не блокирует слияние, одобрение последней версии в сценарии курса сверяет техлид вручную, а наличие блокирующей цепочки Confluence нужно подтвердить для конкретной установки

### Requirement: Commit identity does not prove review

Раздел SHALL различать точную версию по ссылке на коммит и доказательство проверки именно этой версии людьми.

#### Scenario: Check approval after new commits

- **WHEN** после одобрения в GitLab CE добавлены новые правки
- **THEN** читатель понимает, что техлид вручную сверяет одобрение последней версии перед слиянием

### Requirement: Confluence approval controls depend on the installation

Возможность обязательной цепочки согласования Confluence SHALL быть условной и зависеть от проверенных настроек, редакции и расширений конкретной установки.

#### Scenario: Assess a blocking approval workflow

- **WHEN** сравнивается строгая цепочка Confluence с необязательными одобрениями GitLab CE
- **THEN** раздел не обещает наличие такой цепочки в непроверенной установке Confluence

### Requirement: Fourth preparation guide

The course SHALL publish preparation guide four from the tracked metarepository Markdown, with a shared route, accessible distinct icon, and names from the course registry.

#### Scenario: Read the fourth preparation guide

- **WHEN** a learner follows preparation after SDD and OpenSpec
- **THEN** the preparation page and guides 1–3 link to `p4-metarepository.html`, its route selects the fourth preparation node, and its next step is the page of the first stage, `intent.html`
- **AND** the old `metarepository.html` address preserves anchors when forwarding to the new guide
- **AND** no video is required for the new guide

#### Scenario: Read on a phone

- **WHEN** a learner reads the guide or the preparation page at 390 pixels wide, at rest or after scrolling
- **THEN** content and navigation remain readable without page overflow or overlap

### Requirement: Unified lifecycle names

The course SHALL name the model PDLC and its seven stages Намерение и план, Анализ требований, Архитектура и дизайн, Реализация, Тестирование, Выпуск, Наблюдение from the course registry.

#### Scenario: Explain the lifecycle

- **WHEN** the learner reads the course introduction
- **THEN** its lifecycle names match the registry and are distinct from the numbered practice steps

#### Scenario: Open a stage from the map

- **WHEN** the learner presses the number or the name of a stage on the map of the first page
- **THEN** the lessons of this stage open, the same page as its Learning link, while the future stage stays plain text

### Requirement: Facts of a step row

У урока в списке SHALL быть номер, название со ссылкой, что получит ученик, «Нужно» и состояние: «Пройден» или «Вы остановились здесь». Длительность ролика SHALL стоять в самом уроке, а не в списке.

#### Scenario: Choose the next step

- **WHEN** ученик смотрит на строку урока
- **THEN** он видит результат, что нужно и пройден ли урок, а «Для кого», «Перед этим» и длительности ролика в строке нет

### Requirement: One look and one entry of a learning page

Страницы «Намерение и план» и «Анализ требований» SHALL иметь одинаковый состав: название, результат, одна главная кнопка, строка «Впервые здесь? Сначала подготовка: 4 урока», список своих шагов и прогресс. Страница подготовки SHALL иметь название, результат, кнопку, список четырёх уроков и ссылку на первый этап. Роликов, уровней зрелости и правила приёмки на этих страницах SHALL NOT быть. Страница этапа SHALL занимать не больше полутора экранов при 1440 × 900.

#### Scenario: Start from the beginning

- **WHEN** новый ученик открывает страницу этапа
- **THEN** на первом экране видно, чему он научится; главная кнопка «Начать» ведёт в первый шаг этого этапа, а строка под ней — на страницу подготовки

#### Scenario: Continue on the page of a stage

- **WHEN** читатель прошёл часть уроков и возвращается на страницу этапа
- **THEN** кнопка называется «Продолжить» и ведёт в урок этого этапа, даже если последним открыт урок другой части курса

#### Scenario: Continue on the landing

- **WHEN** читатель возвращается на главную сайта
- **THEN** кнопка «Продолжить» ведёт в последний открытый урок всего курса

#### Scenario: Count the progress

- **WHEN** читатель смотрит на прогресс
- **THEN** счёт идёт по шагам этой страницы: «0 из 4» у намерения и «0 из 6» у анализа, шаги 6а и 6б считаются одним, а меню показывает то же число шагов

### Requirement: The acceptance rule has one place

Правило приёмки анализа и его схема SHALL стоять один раз — в уроке «Проверяем и согласуем требования» с якорем `acceptance-rule`. Все ссылки уроков на правило SHALL вести туда.

#### Scenario: Open the rule from a lesson

- **WHEN** читатель выбирает «правило приёмки» в любом уроке
- **THEN** открывается `s2-review.html#acceptance-rule` с текстом правила и свёрнутой схемой

### Requirement: Former anchors of the learning pages stay alive

Якорь, который был на странице обучения или на карте зрелости намерения, SHALL оставаться на странице или открывать место, куда перенесён его смысл. Таблица адресов — `guides/moved-anchors.ts`; каждый адрес в ней SHALL вести на существующее место. Отметки пройденных уроков SHALL сохраняться.

#### Scenario: Follow an old link to a moved section

- **WHEN** читатель открывает страницу анализа по прежней ссылке `#acceptance-rule`, `#maturity-levels` или `#map-П1`
- **THEN** открывается правило приёмки в уроке 2, карта зрелости анализа или страница подготовки

#### Scenario: Follow an old link to a step

- **WHEN** читатель открывает страницу анализа по прежней ссылке `#star-route-title`
- **THEN** страница открывается у шага 5
