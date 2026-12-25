# ai-pdlc-learning-site

[![License: MIT](https://img.shields.io/github/license/apolenkov/ai-pdlc-learning-site)](LICENSE)
[![checks](https://github.com/apolenkov/ai-pdlc-learning-site/actions/workflows/checks.yml/badge.svg)](https://github.com/apolenkov/ai-pdlc-learning-site/actions/workflows/checks.yml)
[![pages](https://github.com/apolenkov/ai-pdlc-learning-site/actions/workflows/pages.yml/badge.svg)](https://github.com/apolenkov/ai-pdlc-learning-site/actions/workflows/pages.yml)

An open course on requirements analysis with AI agents. An analyst learns to turn a business request into
checkable requirements kept in Git, with Markdown, GitLab, spec-driven development (SDD) and OpenSpec.
One fictional product runs through the whole course: a credit calculator.

![Four frames: a vague customer request to add a Clear button; the analyst and AI ask short questions and get confirmed answers; one check anyone can run — 120,000 ₽ at 0% for 12 months gives 10,000 ₽; a free course with one worked example in English, Russian and Hebrew](docs/gif/overview.gif)

[Open the course: English · Русский · עברית](https://apolenkov.github.io/ai-pdlc-learning-site/) · [По-русски ↓](#по-русски)

## One worked example

|                         |                                                                                                                                                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request                 | After invalid input the customer still sees the old payment. Add a "Clear" button, explain errors, allow the term in years. Leave the formula unchanged.                                                               |
| What the analyst writes | An Intent: the problem, the outcome, the boundaries (formula, fees and other bank systems stay out) and the answers agreed with the initiator.                                                                         |
| How it is accepted      | 120,000 ₽ at 0% for 12 months gives 10,000 ₽. Changing the term to 1.5 months removes the old payment and shows a message by the field. Reset restores the initial values. Two years and 24 months give the same term. |

Read it in full: [request and answers](docs/pages/sdlc-development/guides/examples/credit-calculator-intents/request-and-answers.md) → [worked Intent](docs/pages/sdlc-development/guides/examples/credit-calculator-intents/intents/clear-calculation-result.md).
The calculator itself ships with the course, with unit tests and mutation testing.

## Try it

Needs Node.js from `.nvmrc` (26.12) and npm.

```sh
npm ci
npm run build:site    # writes dist/site
npm run preview       # http://127.0.0.1:4177/ai-pdlc-learning-site/
npm test              # needs Chrome or Chromium, ffmpeg, Python 3 and gitleaks: see CONTRIBUTING.md
```

## How it is built

```text
docs/pages/sdlc-development/     HTML, CSS and TypeScript of the course, written in English
        │
        │  npm run build:site    TypeScript run directly by Node, no site framework
        ▼
dist/site/                       English (root), /ru/ and /he/ pages; Russian and Hebrew come from
        │                        phrase dictionaries in data/i18n/; films are pinned by SHA-256
        │                        to the media-v1 release
        ▼
npm run check:full ──► pages.yml (manual, main only) ──► GitHub Pages
```

![From a customer request to checkable requirements in Git and OpenSpec](https://github.com/apolenkov/ai-pdlc-learning-site/releases/download/media-v1/10a590283fa6-demo.gif)

<sub>The demo shows the Russian pages. The course is also in English and Hebrew.</sub>

## Quality gates

Run the full check on your Mac with `npm run check:full` before sending a pull request. It runs the
named parts listed in `.full-parts.json` two at a time, each part under 10 minutes; one part alone
runs with `npm run check:full:<part>` (`tests`, `stages`, `site`). If a file
listed in `mutate` of any `stryker*.json`, its tests or the `stryker*.json` itself changed,
`npm run check:mutation` is required too ([CONTRIBUTING.md](CONTRIBUTING.md)). Nothing in GitHub
Actions starts by itself: every workflow
runs only by manual dispatch.

| Check                                                                                                                            | Local hooks                | `npm run check:full`       | `pages.yml` (manual)                     |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------------- | ---------------------------------------- |
| ESLint, Prettier, TypeScript (strict)                                                                                            | yes                        | —                          | —                                        |
| Module boundaries (dependency-cruiser)                                                                                           | yes                        | —                          | —                                        |
| OpenSpec specs (`npm run spec:check`)                                                                                            | yes                        | —                          | —                                        |
| 1,100+ tests (build, calculator, hooks, text and layout of the pages in headless Chrome); coverage floor 85% lines, 88% branches | fast tests only            | yes (`test:coverage`)      | publication checks                       |
| Secrets in history and tree (gitleaks), `npm audit` (high)                                                                       | yes                        | gitleaks on the built site | gitleaks on the built site               |
| Commit messages (commitlint, Conventional Commits)                                                                               | yes (commit-msg, pre-push) | —                          | — (`checks` workflow, explicit range)    |
| Mutation testing (Stryker): calculator, build output guard, course map                                                           | no                         | no (`check:mutation`)      | no                                       |
| Built site: no outside requests, no build marker or other owner route                                                            | source names only          | yes                        | yes (internal-name fingerprints skipped) |
| Films on the built pages match their manifests and captions                                                                      | no                         | no                         | yes                                      |

The [checks](.github/workflows/checks.yml) workflow is manual dispatch only (`workflow_dispatch`); it
does not start on a pull request, push or schedule. Its commit message step checks the explicit
`from`–`to` range given by the two required inputs; the script also skips the imported stage history
(`scripts/gates/repository/imported-history.json`). The heavy `mutation` job runs only when this workflow is
dispatched. The corp-guard stop list and the internal-name fingerprints are private and checked
only by the local hooks.

The `stages` and `codeql` workflows are disabled on GitHub: enable one before you run it, for example
`gh workflow enable stages.yml`.

The [pages](.github/workflows/pages.yml) workflow is manual dispatch only. Run it from the repository
Actions tab (workflow `pages`, Run workflow): on `main` it builds the site with films and publishes it;
on another branch it builds and checks without publishing. The merge does not require its `build`
status. The workflow downloads the films, builds the site and compares the published files
with their manifests and captions.

## How this project was made

Records marked as accepted by the owner of the repository include:
[all learning material is open](docs/decisions/open-learning-public-boundary.md),
[the course teaches when to call in an architect](docs/decisions/architect-review-by-signal.md),
[help pages are built here](docs/decisions/help-reference-in-course.md).
Coding agents write code and documents with the author: at `1515650`
(2026-12-08), 52 of 86 commits carry a Claude co-author trailer. A trailer shows
participation, not a share of the code.
All 46 pull requests merged since this GitHub repository was created on
2026-11-23, up to that commit, were merged from the author's account.
More: [how it was made](docs/how-it-was-made.md).

## What else is here

- `openspec/`: requirements for this repository, as accepted specs and change proposals. The course teaches this method, and the repository follows it. The change folders are working records, kept in `openspec/changes/archive/` when the work is done.
- `docs/decisions/`: architecture decision records, with an English index.
- Some files keep the name of the private team repository where the course lived before it was published; the reading-progress keys in localStorage use that prefix so learners keep their progress. The build has a second navigation mode for a course nested in another site's catalog (`COURSE_NAV=nested`).
- `AGENTS.md` and `skills/`: instructions and skills for the AI coding agents that the course shows at work.
- `standards/sdlc-analysis-standard/`: the analyst workspace standard and its checks.
- `stages/`: the starting kits of the practice steps, six folders that were repositories of their own. Their commits are kept unchanged, and each folder keeps its own checks ([stages workflow](.github/workflows/stages.yml), disabled on GitHub: enable it first with `gh workflow enable stages.yml`). To work in one kit as a repository, export it with `git subtree split`, as [stages/README.md](stages/README.md) describes; do not fork this whole repository for it.
- `video/`: sources of the course films, frozen with the published films; [video/README.md](video/README.md) lists every film folder, whether it is published and where its media live. Their briefs and notes are the agents' working files. The mp4 files and voice-over are in the [media-v1 release](https://github.com/apolenkov/ai-pdlc-learning-site/releases/tag/media-v1).

MIT [license](LICENSE). Third-party code keeps its own license: GSAP is named with its license text in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); the fonts and icons in `video/` have their license files beside them; see [docs/BOUNDARIES.md](docs/BOUNDARIES.md).
How to contribute: [CONTRIBUTING.md](CONTRIBUTING.md).

## По-русски

Курс «Учебный маршрут анализа»: путь аналитика от запроса бизнеса к проверяемым требованиям в Git.
Markdown, Git, GitLab, SDD и OpenSpec на одном учебном примере — кредитном калькуляторе.

![Четыре кадра: смутная просьба заказчика добавить кнопку «Очистить»; аналитик с ИИ задаёт короткие вопросы и получает подтверждённые ответы; одна проверка, доступная каждому: 120 000 ₽ под 0% на 12 месяцев дают 10 000 ₽; бесплатный курс с одним разобранным примером на английском, русском и иврите](docs/gif/overview.gif)

[Открыть курс](https://apolenkov.github.io/ai-pdlc-learning-site/) · [Исходники на GitHub](https://github.com/apolenkov/ai-pdlc-learning-site)

### Что здесь

```text
docs/pages/sdlc-development/     исходники сайта курса (HTML, CSS, TS), единственный источник
├─ guides/                       учебный маршрут: введение, С1–С4, практикум, гайд Git и Markdown
│  ├─ guide-stages.ts            тексты и шаги всех гайдов (данные)
│  ├─ renderer/                  отрисовка уроков: сборка записывает готовый текст в HTML
│  ├─ guide-data.ts              поведение страницы гайда в браузере: копирование, схемы, раскрытие блоков
│  ├─ assets/ examples/          снимки экрана и учебные примеры
│  └─ metarepository.md + metarepository/  техническое руководство по метарепозиторию (текст собирается из metarepository.md и всех частей каталога)
├─ examples/credit-calculator.*  исходная версия учебного калькулятора
├─ corporate-resources.html      системы и инструменты, нужные на этапах курса
├─ harness-levels.html           ступени harness и Dark Factory (от базы к фабрике)
└─ analytics-process-sdd.html    обзор SDD и OpenSpec в 7 слайдах
standards/sdlc-analysis-standard/  стандарт и шаблоны рабочей папки аналитика
stages/                          учебные комплекты шагов практики (прежде отдельные репозитории), у каждого свои проверки
skills/setup-analysis-workspace/   учебный навык подготовки рабочего места
skills/course-video/              правила производства роликов курса
video/                           исходники роликов: сцены, раскадровки, субтитры; озвучка и mp4 вне Git
data/i18n/                       переводы с английского: ru/ и he/, папка названа по странице, файл — номер части
scripts/                         сборка сайта, предпросмотр, проверки; тест лежит рядом с кодом
├─ site/                         build — сборка и предпросмотр, navigation — меню и карта курса,
│                                pages — отдельные страницы, layout — вёрстка
├─ guides/                       гайды: данные, правила текста, контракт шагов, оформление
├─ lessons/                      уроки этапов: архитектура, тестирование, выпуск, наблюдение
├─ help-reference/               роли и глоссарий
├─ maturity-content/             данные карт зрелости
├─ video/                        субтитры, ролики курса, плееры, загрузка из релиза, звук
├─ i18n/                         перевод страниц и переключатель языка
├─ gates/                        проверки перед коммитом и отправкой
├─ lib/                          общие помощники и поддержка тестов
└─ learner-guide-types.ts        типы гайдов; путь закреплён, не переносите
openspec/                        требования к самому репозиторию: принятые спецификации и изменения
docs/decisions/                  архитектурные решения (ADR)
docs/COURSE-RULES.md              правила оформления курса (проверки в npm test)
AGENTS.md                        правила для ИИ-агентов, которые правят репозиторий
dist/                            результат сборки (в Git не попадает)
```

Исходники и результат сборки разделены: сборка только читает исходники и пишет в `dist/site`.

![От запроса заказчика к проверяемым требованиям в Git и OpenSpec — запись страниц курса](https://github.com/apolenkov/ai-pdlc-learning-site/releases/download/media-v1/10a590283fa6-demo.gif)

<sub>Демонстрация показывает русские страницы. Курс также на английском и иврите.</sub>

### Быстрый старт

Нужен Node.js из `.nvmrc` и npm.

```sh
npm ci
npm run build:site    # собирает сайт в dist/site
npm run preview       # http://127.0.0.1:4177/ai-pdlc-learning-site/
npm test              # тесты сборки, гайдов, калькулятора и стандарта (что нужно, см. CONTRIBUTING.md)
npm run typecheck
```

### Видео

Готовые ролики лежат в [релизе media-v1](https://github.com/apolenkov/ai-pdlc-learning-site/releases/tag/media-v1).
Имя файла в релизе начинается с первых 12 символов SHA-256. Полная контрольная сумма и размер указаны в `video-manifest.json`.

```sh
npm run video:fetch
npm run build:site
```

Первая команда скачивает ролики без авторизации и проверяет размер и SHA-256. Без локального mp4 сборка скрывает плеер.
Для режима `nested` собирайте сайт командой `COURSE_NAV=nested npm run build:site`: перед ней `media:fetch` скачивает картинки из релиза `course-images-v1`, прямой запуск `scripts/site/build/build-learning-pages.ts` их не скачивает.
Ролик П2 (`block-0a`) в выпуск не вошел. Исходники — в `video/`, озвучка — в релизе (`npm run video:fetch-sources`); записей экрана в Git нет. Правила производства — в [руководстве по видео](skills/course-video/SKILL.md).

### Проверки и публикация

Полный прогон проверок идёт локально на своём Mac командой `npm run check:full`: покрытие и пороги
тестов, сборка сайта, проверки опубликованных файлов и сканирование артефакта. Прогон состоит из
именованных частей (`tests`, `stages`, `site` — перечень в `.full-parts.json`), каждая занимает не
дольше 10 минут, а команда запускает части по две одновременно; одну часть можно прогнать отдельно
`npm run check:full:<часть>`. Три мутационных прогона
Stryker идут отдельно командой `npm run check:mutation`; она обязательна, если менялся файл из `mutate`
любого `stryker*.json`, его тесты или сам `stryker*.json` (правило — в [CONTRIBUTING.md](CONTRIBUTING.md)).
Что нужно компьютеру — в [CONTRIBUTING.md](CONTRIBUTING.md).
Хук pre-push запускает быстрые проверки исходников, commit-msg проверяет сообщение коммита.
GitHub Actions запускаются только вручную (`workflow_dispatch`), на pull request ничего не стартует.
Workflow `stages` и `codeql` на GitHub отключены: перед запуском включите нужный, например
`gh workflow enable stages.yml`.

[Workflow checks](.github/workflows/checks.yml) запускается вручную и проверяет коммиты по явному
диапазону `from` → `to` из двух обязательных входов, пропуская историю импортированных этапов.
Тяжёлый job `mutation` запускается только вместе с этим workflow. Стоп-лист `corp-guard` и отпечатки
имён закрытые: их проверяют только локальные хуки.

[Workflow Pages](.github/workflows/pages.yml) запускается вручную: скачивает ролики, собирает сайт и
сверяет готовые файлы с манифестами и субтитрами. Статус его job `build` для слияния не обязателен.
Запуск: вкладка Actions → workflow `pages` → Run workflow. На `main` он публикует сайт на
[GitHub Pages](https://apolenkov.github.io/ai-pdlc-learning-site/), на другой ветке только собирает и
проверяет. В настройках репозитория для Pages выберите источник GitHub Actions.

### Как посмотреть свою правку

```sh
git switch <ветка вашей правки>
npm ci
npm run build:site
npm run preview       # http://127.0.0.1:4177/ai-pdlc-learning-site/
```

Остановить — `Ctrl+C`. Если правки не видно, обновите страницу без кэша (`Cmd+Shift+R` / `Ctrl+Shift+R`).

### Ревью курса

Для замечания откройте issue и укажите страницу и шаг. Исправления присылайте через pull request. Что проверять на каждой странице — [docs/review/CHECKLIST.md](docs/review/CHECKLIST.md).

### Как внести правку

1. Сделайте fork проекта на GitHub и ветку от `main`.
2. Правьте исходники в `docs/pages/sdlc-development/`: они на английском. Русский и иврит правьте в `data/i18n/` и в файлах `*.ru.*` и `*.he.*`; `dist/` не коммитьте.
3. Запустите `npm test` и `npm run typecheck`, соберите сайт и посмотрите изменённые страницы; перед сдачей выполните полный прогон `npm run check:full`, а если менялся файл из `mutate` любого `stryker*.json`, его тесты или сам `stryker*.json` — и `npm run check:mutation` (правило в [CONTRIBUTING.md](CONTRIBUTING.md)).
4. Сообщение коммита по Conventional Commits, например `docs(guides): уточнить шаг 3 в С1`.
5. Откройте pull request в `main`. Подробнее — в [CONTRIBUTING.md](CONTRIBUTING.md), правила для ИИ-агентов — в [AGENTS.md](AGENTS.md).

### Генерируемые страницы

Роли и глоссарий правьте в `scripts/help-reference/`. Соберите страницы командой `npm run help:build`,
затем обновите меню командой `npm run site-nav:update`. Карту намерений правьте прямо в
`docs/pages/sdlc-development/intent-maturity-map.html`.

### Что в курс не входит

Командные материалы, корпоративные навыки, внутренние данные и защищённые страницы остаются за [границами публикации](docs/BOUNDARIES.md).

### Как сделан проект

Среди записей, помеченных как принятые владельцем репозитория:
[весь учебный материал открыт](docs/decisions/open-learning-public-boundary.md),
[курс учит, когда звать архитектора](docs/decisions/architect-review-by-signal.md),
[справочные страницы собираются здесь](docs/decisions/help-reference-in-course.md).
Код и документы ИИ-агенты пишут вместе с автором: на `1515650` (2026-12-08)
трейлер соавтора Claude есть у 52 из 86 коммитов. Трейлер показывает участие, а
не долю кода.
Все 46 pull request, слитые с создания репозитория на GitHub 2026-11-23 до этого
коммита, слиты с аккаунта автора.
Подробнее: [как сделан проект](docs/how-it-was-made.md).
