# Руководство по репозиторию

## Структура и источники

- Исходники сайта: `docs/pages/sdlc-development/`. Тексты гайдов — `guides/guide-stages.ts`, отрисовка — `guides/renderer/`.
  Сборка (`scripts/guides/lesson-page.ts`) записывает готовый урок, крошки и полосу маршрута в HTML каждого языка.
  В браузере работает только `guides/guide-data.ts`: копирование, схемы, раскрытие блоков. Словарь перевода урока
  содержит лишь строки, которые ещё выводят скрипты (`scripts/i18n/page-dictionary.ts`).
- `dist/` — только результат сборки, не правится вручную и не коммитится. `guides/metarepository.html` не существует в исходниках:
  страница собирается из `guides/metarepository.md` и всех частей каталога `guides/metarepository/`.
- Карта курса на `guides/intent.html` тоже не в странице: между пустыми маркерами `<!-- course-map:start/end -->`
  сборка вставляет генерируемую часть `guides/intent/course-map.html` (пишет `scripts/site/navigation/course-map/course-map.ts --write`),
  чтобы страница оставалась ниже лимита agent-size-guard. Правьте страницу, часть не трогайте.
  Так же устроена карта на `guides/index.html`: часть `guides/index/course-map.html`.
- Большие страницы (`guides/index.html`, `corporate-resources.html`, `intent-maturity-map.html`,
  `analytics-process-sdd.html`) — каркас и части: маркер `<!-- page-part: имя -->` в каркасе сборка заменяет
  файлом `<страница>/имя` без одного завершающего перевода строки. Правьте каркас или часть; выросшую часть
  делите на две. Каждый HTML-исходник и каждая часть — не больше 20 000 байт (тест `scripts/site/build/pages/page-parts.test.ts`).
  Тесты читают страницу целиком через `readPageSource` из `scripts/site/build/pages/page-parts.ts`, не каркас.
- Роли и термины правьте в `scripts/help-reference/`. Затем запустите `npm run help:build`, чтобы обновить `roles.html`, `glossary.html`, `reading.html` и их части. Статьи страницы «Что почитать» — в `scripts/help-reference/reading/reading-articles.ts`, подбор по шагам — в `reading-lists.ts`.
- Тексты шагов учебников лежат в `guides/content/**/*.ts`: один модуль на шаг, модуль этапа собирает шаги.
  Модуль не больше 20 000 байт (лимит agent-size-guard, тест `scripts/guides/guide-content-size.test.ts`):
  выросший шаг выносите в новый модуль, крупный рисунок или длинное поле шага — в свой файл.
- Узкий вид схемы сборка делает сама из подписей SVG с `data-narrow` (`scripts/guides/figures/figure-flow.ts`), второй раз слова
  не пишутся. Правила разметки — в `DESIGN-MEDIA.md`. Схемы, которые на телефоне ещё листаются вбок, перечислены в
  `scripts/guides/figures/pending-figures/`; тест `scripts/guides/figures/figure-flow.test.ts` не даёт добавить новую.
- Стили guides правятся в частях `guides/learning-enhancements/*.css`: `learning-enhancements.css` собирается
  из них и в дереве исходников его нет; новый файл-часть добавляйте в `scripts/site/build/learning-enhancements-css.ts`
  и в `guideOrder` теста `scripts/site/layout/styles/stylesheet-part-order.test.ts`.
- Общая навигация задаётся в `scripts/site/navigation/site-navigation-contract.ts`. После изменения запустите
  `node scripts/site/navigation/update-site-navigation.ts`.
- Прежние MP4 уроков и главной сборка скачивает и сверяет, но на сайт не кладёт: плееры открывают ролики курса
  (`scripts/video/course-film/replaced-films.ts`). Постеры прежних уроков на сайт тоже не кладутся.
- Новый скрипт кладите в папку его предмета в `scripts/` (список — в [README](../README.md)), тест — рядом с кодом.
  `npm test` находит `*.test.ts` в любой вложенной папке `scripts/`.
- Исходный язык страниц — английский. Переводы лежат в `data/i18n/ru/` и `data/i18n/he/`, ключ — английская фраза.
  Каталог страницы — папка с путём страницы: `guides/s1-git.html` → `data/i18n/ru/guides/s1-git/`; часть — файл
  с двузначным номером (`01.json`), загрузчик читает части по номерам. Каталог больше 12 частей хранит части в папках
  соседних номеров (`guides/s4-product/09-15/10.json`). Общий для нескольких страниц текст лежит в `shared/`; каталоги
  текстов вне папок страниц называет загрузчик `scripts/i18n/edition/catalogs.ts` — так, модули шагов урока `p2-git`
  тоже читаются из `guides/p2-git/`. Если у одной английской фразы несколько русских текстов, место называет ключ
  с контекстом: `Problem and outcome ⟵ текст перед фразой`. На иврите такой ключ действует только для текста собранной
  страницы: текст, который рисует браузер (тело урока), ищется по одной фразе.
- Пары файлов: `intent.md` — английский, `intent.ru.md` — русский, `intent.he.md` — иврит; так же `.html`, `.svg`, `.docx`.
- Русскую версию сборка получает из тех же модулей: `scripts/i18n/edition/` подставляет русский текст при чтении исходника.
  Тест русской версии начинается с `import '…/i18n/edition/russian.ts'`, запуск одного такого теста:
  `node --import ./scripts/i18n/edition/register.ts --test <файл>`.
- Где в исходниках страниц остаётся русский текст (коды шагов, команды и файлы учебного репозитория, ролики), перечисляет
  `scripts/i18n/source-text/english-source.test.ts`.
- Ролики сняты на русском: названия для них пишет `npm run video:names`.
- Маршруты сайта перечислены в `scripts/site/build/pages/pages-route-manifest.ts`, ресурсы гайдов — в `scripts/guides/guide-content.ts`.
  Новая страница или файл, которых нет в этих списках, не попадут в сайт: сборка и тесты это проверяют.

- Крупные картинки сайта и роликов перечислены в `scripts/video/release/media-images.json` (путь, размер, sha256), их копии лежат в GitHub Release `course-images-v1`. Недостающие на место кладет `npm run media:fetch`; он сам запускается перед `video:prepare` и `build:site`. Чтобы заменить картинку, загрузите новую в релиз под именем `<первые 12 знаков sha256>-<имя>` (`gh release upload course-images-v1 <файл>`) и обновите ее строку в перечне: пока этого нет, загрузка останавливается и файл не трогает;
- Учебные комплекты шагов лежат в `stages/`: шесть папок, прежде отдельных репозиториев, влитых вместе с историей (хэши
  коммитов прежние, на них ссылаются гайды). У каждой свои проверки и правила: корневой `npm test` проверок внутри папок
  не запускает, а лишь сверяется с ними
  (`scripts/gates/repository/stages-ci.test.ts`, `scripts/gates/quality-gates.test.ts`,
  `scripts/guides/course-sources.test.ts`); часть тестов внутри папок запускает корневая команда
  `npm run test:stages`; сами папки целиком проверяет
  `.github/workflows/stages.yml` (на GitHub отключён, включить: `gh workflow enable stages.yml`). Слияние такого изменения — обычное (merge commit), не squash и не rebase.
  Как выгрузить комплект отдельным репозиторием — в [stages/README.md](../stages/README.md).
- Ролики: исходники в `video/block-*`; озвучка и mp4 вне Git, в GitHub Release `media-v1` (sha256 — в `sources-manifest.json` и `video-manifest.json`). Озвучку на место кладет `npm run video:fetch-sources`. Общие файлы роликов лежат один раз в `video/_shared`; перед открытием или сборкой ролика выполните `npm run video:prepare` (копии не коммитятся), проверка — `npm run video:check`. Не коммитьте mp4, озвучку и рендеры;
  правила производства — `skills/course-video/SKILL.md`.
- Ролик с полем `"delivery": "hls"` в `course-film.json` сборка отдаёт как одну картинку и две звуковые дорожки,
  нарезанные из той же пары MP4 без перекодирования (`scripts/video/course-film/course-film-hls.ts`, нужен `ffmpeg`).

## Источник текстов курса

Тексты курса правят только здесь:

- `docs/pages/sdlc-development/guides/content/`;
- `docs/pages/sdlc-development/guides/metarepository.md` и
  `docs/pages/sdlc-development/guides/metarepository/`;
- `docs/pages/sdlc-development/guides/guide-stages.ts`;
- `scripts/learner-guide-types.ts`;
- `standards/sdlc-analysis-standard/templates/`.

Копии этих путей в закрытой сборке не правят вручную: их обновляют из этого репозитория.
Копию сверяют с этим репозиторием на одном коммите. Сайт публикуется только из этого
репозитория. Причина и границы решения:
[ADR 2026-12-11](decisions/single-course-source.md).

## Рабочие копии и навыки OpenSpec

- Храните рабочие копии в `.worktrees/<ветка>` внутри репозитория. Этот каталог указан в `.gitignore`. Не создавайте рабочие копии в `/tmp`.
- После слияния удаляйте worktree и ветку. Незавершённую работу сохраняйте в коммите.
- Команда `openspec init --tools codex,claude --scope project` восстанавливает в рабочей копии маршрутизатор `openspec`, навыки `openspec-*` в `.agents/skills/` и ссылки в `.claude/skills/`. Не добавляйте их в Git.

## Команды

Для сборки и проверки сайта из исходников нужен Node.js 26 или новее.

```sh
npm ci
npm run build:site
npm run preview
npm test
npm run typecheck
```

По ходу работы запускайте `npm test` и `npm run typecheck`, перед pull request — полный прогон `npm run check:full`. Прогон разбит на именованные части (`tests`, `stages`, `site`, перечень в `.full-parts.json`), каждая не дольше 10 минут; `check:full` запускает их по две одновременно, одна часть — `npm run check:full:<часть>`. Менялся файл из `mutate` любого `stryker*.json`, его тесты или сам `stryker*.json` — нужен и `npm run check:mutation` (правило — в [CONTRIBUTING.md](../CONTRIBUTING.md)). Хуки Git (`lefthook`) не обходите.
