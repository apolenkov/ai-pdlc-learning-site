# Сопровождение эталона

Страница для сопровождающих курса. Ученику Node.js не нужен: его PR идут между личными ветками fork, и проверка там не запускается.

## Что проверяет `scripts/check.ts`

Скрипт работает на Node.js 26 без зависимостей, сами проверки лежат по темам в `scripts/check/`. Документы ученика читают по одному: шаблон PR копируют в MR GitLab, `ai/request.md` вставляют агенту. Поэтому одни и те же факты повторяются в нескольких файлах намеренно, а проверка держит копии одинаковыми.

```text
документы ученика (README, AGENTS.md, review/, ai/, specification.md)
        |
        v
scripts/check.ts   1  исходные сценарии и платежи по аннуитетной формуле
                   2  повторённые факты и число сценариев одинаковы во всех документах
                   3  локальные ссылки и якоря, нет старых меток шагов
                   4  по сети: страницы курса, ссылки между шагами, разобранные
                      ветки шагов 1 и 2 в ai-pdlc-learning-stage-1
        |
        v
GitHub Actions     check  вручную (workflow_dispatch): typecheck, lint,
                   format:check, layers, unused, copies, тесты и проверки 1-3
                   links  вручную (workflow_dispatch): проверки 1-4, с --online
```

| Проверка                        | Что ловит                                                                                                                                           | Где                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `baseline-scenarios`            | в `main` другие исходные сценарии или вход не из трёх значений: сумма, ставка, срок                                                                 | `specification.md`                                                                        |
| `payments`                      | у допустимого входа нет платежа или он расходится с аннуитетной формулой; у недопустимого нет ошибки                                                | `specification.md`                                                                        |
| `baseline-state`                | в `main` попали правило шага 1, сброс шага 2, ответ на открытый вопрос, папка `intents/` или SHA в `transfer.md`                                    | `specification.md`, `transfer.md`                                                         |
| `reset-values`                  | значения сброса расходятся с первым сценарием; README не называет три сценария сброса                                                               | README, `request-and-answers.md`, пример, `review/request.md`, шаблон PR, `ai/request.md` |
| `repeat-reset`                  | пропало правило повторного сброса                                                                                                                   | README, `AGENTS.md`, `review/request.md`, шаблон PR, `ai/request.md`                      |
| `scenario-counts`               | пропала фраза с числом сценариев по шагам, то есть в документе не осталось ни одного её вхождения: четыре, пять, восемь, из них три сценария сброса | README, `transfer.md`, `AGENTS.md`, `review/request.md`, шаблон PR, `ai/request.md`       |
| `human-approval`                | пропало правило, что автоматическая проверка и ИИ одобрение не заменяют                                                                             | README, `AGENTS.md`, `review/request.md`, `ai/request.md`                                 |
| `old-step-labels`               | в документе вернулась метка шага из прежнего маршрута (буква R и цифра от 1 до 4) вместо «шаг N»                                                    | все Markdown-файлы                                                                        |
| `local-links`                   | ссылка или якорь ведут на несуществующий файл или заголовок                                                                                         | все Markdown-файлы                                                                        |
| `external-links`, с `--online`  | страница курса или якорь на ней не открываются; нет веток compare, файла blob или workflow значка                                                   | все Markdown-файлы                                                                        |
| `step1-reference`, с `--online` | разобранные ветки шагов 1 и 2 в `ai-pdlc-learning-stage-1` расходятся с исходными сценариями или с тремя сценариями сброса                          | ветки `course/example/*` по SHA из вывода                                                 |

Markdown-файлы здесь означают все, кроме сгенерированных навыков `.agents/skills/`. Ссылки на страницы GitHub Security и Issues открываются только после входа, для них проверяется существование репозитория.

## Запуск

```bash
node --test scripts/check.test.ts
node scripts/check.ts --online
npm ci --prefix scripts --ignore-scripts && npm run check --prefix scripts
```

Тесты портят копию комплекта в памяти по одному месту (тест `localRepo` работает во временной папке) и проверяют, что поломку ловит нужная проверка. Онлайн-часть тестируется на подставной сети. Типы проверяет `tsc` по `scripts/tsconfig.json`. Версия `tsc`, типов Node.js и остальных пакетов закреплена в `scripts/package-lock.json`, поэтому команда `npm ci --prefix scripts --ignore-scripts && npm run check --prefix scripts` даёт тот же результат, что и CI: она запускает `standards:verify` (хеши копии общего стандарта в `scripts/standards/`), `typecheck`, `lint` (ESLint с деревом папок, ls-lint и проверкой лимита 12 `.ts`-файлов в папке), `format:check` (Prettier), `layers` (dependency-cruiser), `unused` (knip), `copies` (jscpd), `test:unit` и `test:content`. Эти пакеты нужны только сопровождающему, ученик их не ставит.

## CI

Проверки идут в двух workflow вручную (`workflow_dispatch`). [`check`](../.github/workflows/check.yml) по ручному запуску (`gh workflow run check.yml`) запускает ровно `npm ci --prefix scripts --ignore-scripts && npm run check --prefix scripts`: проверку типов, lint (ESLint с деревом папок, ls-lint и лимит 12 `.ts`-файлов в папке), форматирования, слоёв, неиспользуемых файлов и экспортов, повторов, модульные тесты и проверку содержимого комплекта без сети. [`links`](../.github/workflows/links.yml) по ручному запуску (`gh workflow run links.yml`) проверяет ссылки и разобранные ветки через сеть. На push и PR не запускаются оба workflow; `links` отделён от `check`, чтобы недоступная чужая страница не роняла `check`. Перед запуском `links` внешние ссылки можно проверить командой `node scripts/check.ts --online`.

Если `check` зелёный, а `links` красный, значит, изменились чужие ветки или страницы курса либо правка добавила битую внешнюю ссылку. SHA прочитанных веток есть в выводе задания.

Запустить workflow можно командой `gh workflow run check.yml` или `gh workflow run links.yml`, а также на вкладке Actions кнопкой **Run workflow**.

## Навыки OpenSpec

В `.agents/skills/` лежат маршрутизатор `openspec` и три навыка планирования для шага 3. Их генерирует [OpenSpec](https://github.com/Fission-AI/OpenSpec) (MIT, Fission AI; текст лицензии в [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)) командой `openspec update`, руками их не правят. Маршрутизатор упоминает и другие навыки OpenSpec. В комплект они не входят: Apply и реализация в курсе запрещены.

Об уязвимостях сообщайте по [SECURITY.md](../SECURITY.md).
