# Учебные комплекты шагов

Здесь лежат стартовые комплекты практики. Раньше каждый был отдельным репозиторием; теперь это папки одного
репозитория курса, вместе с историей. Тексты шагов курса — на [сайте](https://apolenkov.github.io/ai-pdlc-learning-site/).

_In English: the starting kits of the practice steps. Each folder was a repository of its own and keeps its
history unchanged. To work in one kit as a repository, export it with `git subtree split` (below); do not fork the
whole course repository._

| Папка                  | Шаг курса                                    | Прежний репозиторий (архив)                                                                                  | Свои проверки                                      |
| ---------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `stage-1`              | Шаг 1. Требования в Git                      | [ai-pdlc-learning-stage-1](https://github.com/apolenkov/ai-pdlc-learning-stage-1)                           | `.github/scripts`: `npm run check`                 |
| `stage-2`              | Шаг 2. Проверяем и согласуем (поздний старт) | [ai-pdlc-learning-stage-2](https://github.com/apolenkov/ai-pdlc-learning-stage-2)                           | `scripts`: `npm run check`                         |
| `stage-3`              | Шаг 3. Изменение в OpenSpec (поздний старт)  | [ai-pdlc-learning-stage-3](https://github.com/apolenkov/ai-pdlc-learning-stage-3)                           | `npm run check`, `npm run test:e2e`                |
| `stage-4-requirements` | Шаги 4–5. Требования продукта (Store)        | [ai-pdlc-learning-stage-4-requirements](https://github.com/apolenkov/ai-pdlc-learning-stage-4-requirements) | `npm run check`                                    |
| `stage-4-code`         | Практикум разработки                         | [ai-pdlc-learning-stage-4-code](https://github.com/apolenkov/ai-pdlc-learning-stage-4-code)                 | `npm run check:code`, `npm run test:e2e`           |
| `git-markdown-intent`  | Подготовка «Markdown, Git, GitLab»           | [ai-pdlc-learning-git-markdown-intent](https://github.com/apolenkov/ai-pdlc-learning-git-markdown-intent)   | `scripts`: `npm test`                              |

## История и хэши коммитов

Каждый комплект влит `git subtree add` без правок: коммиты остались теми же, с теми же хэшами. На них ссылаются
гайды курса (`git switch -c … b8012b57…`), файлы закрепления (`services.lock.yaml`, `IMPORT_BASE_SHA`,
`PLANNING_SHA`, `SERVICE_SHA`) и ссылки на образцы. Поэтому коммиты не переписывают и историю не сжимают:
слияние в основную ветку — обычным слиянием (merge commit), не squash и не rebase.

## Получите комплект отдельным репозиторием

Fork всего репозитория курса не нужен и не годится: он унесёт сайт, видео и все остальные комплекты. Комплект
выгружают одной папкой вместе с историей. Организатор делает это один раз и выдаёт ученикам адрес проекта; ученик
дальше работает в своём fork этого проекта, как описано в гайде.

```sh
git clone https://github.com/apolenkov/ai-pdlc-learning-site.git
cd ai-pdlc-learning-site
git subtree split --prefix=stages/stage-1 --branch stage-1-export
# Пустой проект без README: GitLab (New project → Create blank project) или GitHub (New repository).
git push <адрес-пустого-проекта> stage-1-export:main
```

Вместо `stage-1` подставьте имя нужной папки. Имя нового проекта оставляйте прежним —
`ai-pdlc-learning-<папка>`: гайды, примеры команд и скрипты комплектов (например, поиск соседней папки
`ai-pdlc-learning-stage-4-code`) ждут именно его.

Проверка выгрузки: в новом проекте есть коммит, который называет гайд.

```sh
git cat-file -e b8012b57b8c2030addb367a8434d31f4cf731cca^{commit} && echo "стартовый коммит шага 1 на месте"
```

Хэши стартовых коммитов шагов — в гайдах: шаг 1 `b8012b57…`, шаг 2 `1a9e2a61…`, шаг 3 `17d105dc…`. Работа без истории
(только файлы папки) для маршрута не подходит: ученик начинает с коммита по хэшу.

## Ветки примера

Ветки разобранных примеров не вошли в основную ветку, они остались в архивных репозиториях. Не удаляйте эти
репозитории: от веток зависят проверки и шаги курса. Чтобы получить ветки в своей выгрузке (хэши те же):

```sh
# в выгруженном репозитории шага 1: четыре ветки разобранного примера
git fetch https://github.com/apolenkov/ai-pdlc-learning-stage-1 'refs/heads/course/example/*:refs/heads/course/example/*'
# в выгруженном репозитории требований: учебная база шагов 4–5
git fetch https://github.com/apolenkov/ai-pdlc-learning-stage-4-requirements 'refs/heads/course/example/*:refs/heads/course/example/*'
# в выгруженном репозитории подготовки: ветка упражнения
git fetch https://github.com/apolenkov/ai-pdlc-learning-git-markdown-intent refs/heads/example/limit-rows:refs/heads/example/limit-rows
```

Проверки, которым нужны эти ветки: `stage-1` берёт закреплённые коммиты веток в `check-course.ts`
(в [stages.yml](../.github/workflows/stages.yml) перед проверкой они загружаются из архива);
`git-markdown-intent` сравнивает `main` с `example/limit-rows` в `check-example.ts`, там эта проверка не запускается.

## Проверки

В этом репозитории проверки комплектов идут в одном workflow
[stages.yml](../.github/workflows/stages.yml): по строке матрицы на папку с `package.json`. На GitHub он отключён,
перед запуском его включают: `gh workflow enable stages.yml`. Проверки сайта
(`checks.yml`) папки `stages/` не читают: у каждой свои правила кода, имён файлов и проверок. Тест
`scripts/gates/repository/stages-ci.test.ts` падает, если новая папка с `package.json` не попала в матрицу.

Папки `.github/workflows` внутри комплектов не запускаются в этом репозитории: GitHub читает только корневую папку.
Они остаются затем, чтобы выгруженный комплект проверял себя сам.

Локально: перейдите в папку комплекта и выполните команды из таблицы выше.

## Что остаётся в архивных репозиториях

Ветки примера (`course/example/*`, `example/limit-rows`), теги и релизы с демонстрационными GIF, открытые запросы.
Новые правки вносят здесь, в `stages/`.
