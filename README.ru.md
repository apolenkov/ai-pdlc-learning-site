[English](README.md)

# Учебный маршрут анализа

Курс «Учебный маршрут анализа»: путь аналитика от запроса бизнеса к проверяемым требованиям в Git.
Markdown, Git, GitLab, SDD и OpenSpec на одном учебном примере — кредитном калькуляторе.

![Заказчик просит добавить кнопку «Очистить». Аналитик вместе с ИИ уточняет требования. По условию задачи при сумме 120 000 ₽ под 0% на 12 месяцев платёж равен 10 000 ₽. Если ввести срок 1,5 месяца, у поля срока должна появиться ошибка, а вместо платежа — прочерк. Этот пример разбирается в бесплатном курсе на английском, русском и иврите.](docs/gif/overview.gif)

[Открыть курс](https://apolenkov.github.io/ai-pdlc-learning-site/) · [Исходники на GitHub](https://github.com/apolenkov/ai-pdlc-learning-site)

## Что здесь

Краткая карта папок — в [руководстве по репозиторию](docs/REPO-GUIDE.md#folder-map) (на английском).

Исходники и результат сборки разделены: сборка только читает исходники и пишет в `dist/site`. Калькулятор на публичной странице намеренно оставлен в исходном состоянии: при ошибке старый результат сохраняется, а сообщение об ошибке общее. Разобранный intent описывает целевое поведение; его реализуют и проверяют в последующих учебных этапах.

![От запроса заказчика к проверяемым требованиям в Git и OpenSpec — запись страниц курса](https://github.com/apolenkov/ai-pdlc-learning-site/releases/download/media-v1/10a590283fa6-demo.gif)

<sub>Демонстрация показывает русские страницы. Курс также на английском и иврите.</sub>

## Быстрый старт

Нужны Node.js 26.12.0 из `.nvmrc` и npm 12.2.0 из `packageManager` в `package.json`. Перед установкой проверьте `node --version` и `npm --version`.

```sh
git clone https://github.com/apolenkov/ai-pdlc-learning-site.git
cd ai-pdlc-learning-site
npm ci
npm run build:site
npm run preview
```

Сборка сохраняет сайт в `dist/site`. Откройте <http://127.0.0.1:4177/ai-pdlc-learning-site/> в браузере.
Предпросмотр занимает терминал до Ctrl+C. Для других команд откройте второй терминал либо сначала остановите предпросмотр. Сборка скачивает и проверяет размер и SHA-256 53 картинок (около 10,3 МБ) из публичного релиза `course-images-v1`; нужен доступ к GitHub Releases.

Для тестов сначала установите Chrome или Chromium, ffmpeg/ffprobe, Python 3, Gitleaks и Inter на Linux (см. [CONTRIBUTING.md](CONTRIBUTING.md#what-the-machine-needs)), затем запустите `npm run video:fetch`, чтобы скачать и проверить ролики.

```sh
npm run video:fetch
npm test
npm run typecheck
```

## Видео

Готовые ролики лежат в [релизе media-v1](https://github.com/apolenkov/ai-pdlc-learning-site/releases/tag/media-v1).
Имя файла в релизе начинается с первых 12 символов SHA-256. Полная контрольная сумма и размер указаны в `video-manifest.json`.

```sh
npm run video:fetch
npm run build:site
```

Первая команда скачивает ролики без авторизации и проверяет размер и SHA-256. Без локального mp4 сборка скрывает плеер.
Для режима `nested` собирайте сайт командой `COURSE_NAV=nested npm run build:site`: перед ней `media:fetch` скачивает картинки из релиза `course-images-v1`, прямой запуск `scripts/site/build/build-learning-pages.ts` их не скачивает.
Ролик П2 (`block-0a`) в выпуск не вошел. Исходники — в `video/`, озвучка — в релизе (`npm run video:fetch-sources`); записей экрана в Git нет. Правила производства — в [руководстве по видео](skills/course-video/SKILL.md).

## Проверки и публикация

Полный прогон проверок идёт локально на своём Mac командой `npm run check:full`: покрытие и пороги
тестов, сборка сайта, проверки опубликованных файлов и сканирование артефакта. Прогон состоит из
именованных частей (`tests-1`, `tests-2`, `tests-3`, `coverage`, `stages`, `site` — перечень в `.full-parts.json`), целевое время каждой — 10 минут, но таймаут не установлен; команда ведёт части двумя параллельными дорожками; одну часть можно прогнать отдельно
`npm run check:full:<часть>`. Часть `coverage` проверяет порог по данным трёх частей `tests-*` того же коммита. Три мутационных прогона
Stryker идут отдельно командой `npm run check:mutation`; она обязательна, если менялся файл из `mutate`
любого `stryker*.json`, его тесты или сам `stryker*.json` (правило — в [CONTRIBUTING.md](CONTRIBUTING.md)).
Что нужно компьютеру — в [CONTRIBUTING.md](CONTRIBUTING.md).
Хук pre-commit ищет ключи и проверяет подготовленные файлы, pre-push запускает быстрые проверки исходников, commit-msg проверяет сообщение коммита.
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

## Как посмотреть свою правку

```sh
git switch <ветка вашей правки>
npm ci
npm run build:site
npm run preview
```

Откройте <http://127.0.0.1:4177/ai-pdlc-learning-site/>. Остановить — `Ctrl+C`. Если правки не видно, обновите страницу без кэша (`Cmd+Shift+R` / `Ctrl+Shift+R`).

## Ревью курса

Для замечания откройте issue и укажите страницу и шаг. Исправления присылайте через pull request. Что проверять на каждой странице — [docs/review/CHECKLIST.md](docs/review/CHECKLIST.md).

<a id="contributing"></a>

## Как внести правку

1. Сделайте fork проекта на GitHub и ветку от `main`.
2. Правьте исходники в `docs/pages/sdlc-development/`: они на английском. Русский и иврит правьте в `data/i18n/` и в файлах `*.ru.*` и `*.he.*`; `dist/` не коммитьте.
3. Запустите `npm test` и `npm run typecheck`, соберите сайт и посмотрите изменённые страницы; перед сдачей выполните полный прогон `npm run check:full`, а если менялся файл из `mutate` любого `stryker*.json`, его тесты или сам `stryker*.json` — и `npm run check:mutation` (правило в [CONTRIBUTING.md](CONTRIBUTING.md)).
4. Сообщение коммита по Conventional Commits, например `docs(guides): уточнить шаг 3 в С1`.
5. Откройте pull request в `main`. Подробнее — в [CONTRIBUTING.md](CONTRIBUTING.md), правила для ИИ-агентов — в [AGENTS.md](AGENTS.md).

## Генерируемые страницы

Роли и глоссарий правьте в `scripts/help-reference/`. Соберите страницы командой `npm run help:build`,
затем обновите меню командой `npm run site-nav:update`. Карту намерений правьте прямо в
`docs/pages/sdlc-development/intent-maturity-map.html`.

## Что в курс не входит

Командные материалы, корпоративные навыки, внутренние данные и защищённые страницы остаются за [границами публикации](docs/BOUNDARIES.md).

## Как сделан проект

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
