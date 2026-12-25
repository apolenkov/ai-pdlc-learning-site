[English](README.md)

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
GitHub Actions запускаются вручную (`workflow_dispatch`), на pull request ничего не стартует;
раз в неделю сам запускается только поиск ошибок и уязвимостей (`codeql.yml`). Workflow `stages`
на GitHub отключён: перед запуском включите его, например `gh workflow enable stages.yml`.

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
