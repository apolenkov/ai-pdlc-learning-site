# Шаг 3. Изменение в OpenSpec: самостоятельный старт

[![CI](https://github.com/apolenkov/ai-pdlc-learning-stage-3/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/apolenkov/ai-pdlc-learning-stage-3/actions/workflows/ci.yml)

> **In English.** Step 3 of AI PDLC Learning, a Russian course on spec-driven work with AI: a TypeScript loan calculator and its OpenSpec baseline. Overview, design decisions and checks: [README.en.md](README.en.md).

Готовый репозиторий с приложением, baseline spec, обращением, шаблоном intent и разобранным примером для самостоятельного старта шага 3. В маршруте курса это обязательный шаг после шага 2 «Проверяем и согласуем» и перед шагом 4.

![Калькулятор и OpenSpec](https://github.com/apolenkov/ai-pdlc-learning-stage-3/releases/download/c1338-demo-2026-12-10/ai-pdlc-learning-stage-3-demo.gif)

| | |
| --- | --- |
| Шаг курса | [Шаг 3. Изменение в OpenSpec](https://apolenkov.github.io/ai-pdlc-learning-site/guides/s3-openspec.html) |
| Вход | Два варианта: продолжение в прежнем checkout stage-1 после шага 2 (по странице шага 3) или самостоятельный старт из этого репозитория: готовое приложение, baseline spec, [обращение и ответы](request-and-answers.md), [шаблон intent](intent-template.md) и [разобранный пример](examples/clear-calculation-result.md). Рабочий intent вы создаёте сами |
| Действие | Вручную подготовить активный Change `add-reset-and-years-term` в OpenSpec и отправить его на review; код и runtime-тесты не меняются, Apply не выполняется |
| Результат | MR/PR с Change из ветки `course/your_login/stage-3-reset-years` в `course/your_login/stage-3-base` вашего fork, одобренный владельцем продукта |

**С чего начать.** На GitHub нажмите **Fork**. Если вы работаете в GitLab, создайте проект через **New project → Import project → Repository by URL** и вставьте адрес `https://github.com/apolenkov/ai-pdlc-learning-stage-3.git`.

## 1. Подготовьте отдельный checkout

Здесь уже есть приложение и подтверждённое исходное состояние, но само упражнение меняет только документы. Шаги ниже относятся только к отдельному позднему старту. Он выполняется в браузере и VS Code: fork и MR — в интерфейсе GitHub или GitLab, clone, ветки и коммиты — в VS Code. Точные команды терминала для сверки и восстановления собраны в одном блоке [«Через терминал»](#через-терминал--точные-команды) — не выполняйте оба варианта подряд.

R1–R3 (шаги 1–3 курса) разбирают один запрос и один рабочий intent: ошибка и старый результат, сброс формы, затем ввод срока в годах. Для позднего старта прочитайте [обращение и ответы](request-and-answers.md) — источник фактов упражнения; заполните [общий шаблон](intent-template.md) в `intents/clear-calculation-result.md`, затем сравните формулировку с [предоставленным примером](examples/clear-calculation-result.md). Папка `examples/` показывает возможный разбор, а не задаёт факты и не заменяет рабочий документ. В ученической ветке один файл `intents/clear-calculation-result.md` служит актуальным замыслом для всех R1–R3; уточняйте его и сохраняйте историю в Git. Это даёт людям и модели актуальный общий контекст, а будущий метарепозиторий сможет связать его с кодом и архитектурой.

Учебная цель — вручную подготовить активный Change `add-reset-and-years-term` и отправить его на review как шаг 3 курса после шага 2. На этом шаге можно остановиться на ручном планировании без модели. Код и runtime-тесты не меняются, Apply не выполняется.

Начиная с шага 2 одобрение по текущему diff даёт владелец продукта: он нажимает Approve. Аналитик и техлид оставляют замечания в PR (в GitLab — MR). Архитектора приглашают через @, если изменение затрагивает данные, интеграции, безопасность или производительность, либо при споре; он пишет замечания (и `design.md`), но одобряет по-прежнему владелец продукта. После новых коммитов владелец продукта одобряет последнюю версию заново. Автор не одобряет свой запрос; ИИ и автоматическая проверка одобрение не заменяют.

Условия учебного продукта:

- сохранить ввод целого срока в месяцах;
- добавить режим «месяцы / годы» без расчёта при переключении;
- в режиме лет использовать шаг `0,5 года`, default `20 лет` и перевод `0,5 → 6`, `20 → 240` месяцев;
- reset сохраняет режим, возвращает `3 000 000 ₽`, `16%` и `240 месяцев` либо `20 лет`, очищает ошибки и результаты до «—» и не запускает расчёт.

Действие выполняет ученик в браузере и VS Code.

Получите свою копию репозитория одним из двух способов.

- GitHub: откройте
  [`ai-pdlc-learning-stage-3`](https://github.com/apolenkov/ai-pdlc-learning-stage-3)
  → **Fork** → **Create fork**. В своём fork нажмите **Code** и скопируйте
  HTTPS-адрес.
- GitLab: **New project** → **Import project** → **Repository by URL**,
  вставьте
  `https://github.com/apolenkov/ai-pdlc-learning-stage-3.git`
  → **Create project**. В созданном проекте нажмите **Code** и скопируйте
  HTTPS-адрес.

Дальше маршрут общий. Замените `your_login` своим логином; для повтора добавьте
согласованный суффикс.

В VS Code вызовите **Git: Clone Repository** (палитра команд или кнопка
**Clone Repository** в **Source Control**), вставьте скопированный HTTPS-адрес
своей копии и выберите папку учебных проектов. Откройте клонированную папку.
Эквивалент в терминале: `git clone https://github.com/your_login/ai-pdlc-learning-stage-3.git`
(вместо этого адреса подставьте адрес своей копии; в GitLab — адрес вашего
проекта).

Создайте личную неизменяемую base-ветку: нажмите имя текущей ветки в строке
состояния слева внизу → **Create new branch** → введите
`course/your_login/stage-3-base`. Ветка создаётся от `main` проверенного
эталона. Эквивалент:
`git switch -c course/your_login/stage-3-base`

Во встроенном терминале VS Code (**Terminal** → **New Terminal**) установите
зависимости и проверьте исходное состояние (нужны Node 26 из `.nvmrc` и npm 11):

```bash
npm ci
npm run check
```

`npm run check` подтверждает только существующее поведение, не будущие reset и
режим лет.

Тем же действием в строке состояния создайте рабочую ветку Change
`course/your_login/stage-3-reset-years` — от только что созданной личной base.
Эквивалент:
`git switch -c course/your_login/stage-3-reset-years`

Ожидаемый результат: `origin` указывает на ваш fork (в GitLab — на импортированный проект), личная неизменяемая
base-ветка создана от проверенного эталона, рабочая ветка Change — от неё.
Второй remote для этого маршрута не нужен. При ошибке остановитесь и сохраните
исходный exit code и текст: не подставляйте другую `main`, не применяйте
`force` и не сбрасывайте незнакомые изменения.

## 2. Сверьте baseline

Прочитайте `AGENTS.md`, `openspec/config.yaml`, main spec, `src/calculator.ts`, `src/calculator-form.ts`, `test/calculator.test.ts`, `test/calculator-form.test.ts` и шаблон матрицы. Код читается только как доказательство текущего поведения.

В проводнике VS Code создайте папку `docs/course` и скопируйте в неё файл `docs/templates/requirements-traceability.md` (терминальный эквивалент — в блоке «Через терминал»).

Исходное состояние содержит только подтверждённое поведение. Всё новое остаётся в активном Change с незавершённой задачей и точной проверкой. Если код противоречит тексту, зафиксируйте разрыв и остановитесь; не реализуйте функцию ради зелёной документальной проверки.

## 3. Подготовьте Change вручную

R3 — ручное упражнение. Используйте native CLI и [официальную справку OpenSpec CLI](https://github.com/Fission-AI/OpenSpec/blob/main/docs/cli.md); ИИ не обязателен.

```bash
npm exec openspec -- status --json
if [ -d openspec/changes/add-reset-and-years-term ]; then
  printf '%s\n' 'Продолжаем существующий add-reset-and-years-term'
else
  npm exec openspec -- new change add-reset-and-years-term --schema spec-driven
fi
npm exec openspec -- status --change add-reset-and-years-term --json
npm exec openspec -- instructions proposal --change add-reset-and-years-term --json
npm exec openspec -- instructions specs --change add-reset-and-years-term --json
npm exec openspec -- instructions design --change add-reset-and-years-term --json
npm exec openspec -- instructions tasks --change add-reset-and-years-term --json
```

Проверка каталога создаёт Change ровно один раз. Если он уже существует частично, команда `new change` не вызывается: продолжайте по `status` и `instructions`, не создавая дубликат. Нужны `proposal.md`, delta spec и `tasks.md`. Проверьте четыре признака для `design.md`: данные, интеграции, безопасность, производительность. В этом упражнении ни один не затронут, поэтому `design.md` не нужен; причину запишите в `proposal.md`. Файл `design.md` создаёте только если признак затронут. Для каждого нового требования сохраните scenario, отдельную task `- [ ]` и проверяемый результат. Не переносите reset и режим лет в main spec как реализованное поведение, не закрывайте задачи и не запускайте Apply.

## 4. Проверьте и сохраните результат планирования

Во встроенном терминале VS Code проверьте Change и рабочее дерево:

```bash
npm exec openspec -- status --change add-reset-and-years-term --json
npm exec openspec -- validate add-reset-and-years-term --strict
npm run check
git diff --check
git status --short
```

Пересчитайте требования, сценарии и незавершённые задачи по файлам. Зелёный `validate` доказывает структуру, но не полноту договора и не реализацию.

Для самостоятельного старта сохраните созданный `intents/clear-calculation-result.md` рядом с `docs/course/requirements-traceability.md` и `openspec/changes/add-reset-and-years-term`: прочитайте весь diff — двойной щелчок по файлу открывает сравнение — добавьте только эти документы в staged (`git add intents/clear-calculation-result.md docs/course/requirements-traceability.md openspec/changes/add-reset-and-years-term`), ещё раз прочитайте staged diff (`git diff --cached`), введите сообщение `docs: propose reset and year-based term` и нажмите **Commit** (`git commit -m "docs: propose reset and year-based term"`). Если вы продолжили уже существующую личную историю, используйте ранее принятый intent, не создавая копию.

Отправьте обе личные ветки в ваш fork: выберите каждую ветку в строке состояния и нажмите **Publish Branch** (или **Push**) — обе уходят через уже настроенный `origin`. Для `course/your_login/stage-3-base` команда `git push -u origin course/your_login/stage-3-base`, для `course/your_login/stage-3-reset-years` — `git push -u origin course/your_login/stage-3-reset-years`. Откройте MR внутри этого fork: planning MR имеет source `course/your_login/stage-3-reset-years` и target `course/your_login/stage-3-base`, не общую `main`. Если платформа предлагает target в исходном репозитории курса, смените его на свой fork. Правило одобрения — в [AGENTS.md](AGENTS.md). После одобрения MR можно смёржить в личную base-ветку fork; в общую `main` не сливайте. В собственном репозитории следуйте его правилам. Полный SHA планирования запишите из блока «Через терминал», только если его требуют для передачи или организаторы.

Проверьте фактические файлы и верните конкретное замечание при расхождении формулы, сброса, сценариев или задач. После исправления повторите проверку. Получите одобрение владельца продукта по актуальной версии до передачи.

## Через терминал · точные команды

Основной маршрут выше выполняется в браузере и VS Code. Команды ниже — для сверки состояния, восстановления и тех, кто сознательно работает в терминале.

<details><summary>Развернуть точные команды</summary>

Clone своей копии (для GitLab — по адресу вашего проекта), проверка `origin` и обе личные ветки (эквивалент шага 1):

```bash
git clone https://github.com/your_login/ai-pdlc-learning-stage-3.git
cd ai-pdlc-learning-stage-3
git remote get-url origin
git switch -c course/your_login/stage-3-base
npm ci
git status --short --branch
npm run check
git switch -c course/your_login/stage-3-reset-years
git status --short --branch
```

Копия матрицы прослеживаемости (эквивалент шага 2):

```bash
mkdir -p docs/course
cp docs/templates/requirements-traceability.md docs/course/requirements-traceability.md
```

Коммит планирования и отправка обеих веток (эквивалент шага 4):

```bash
git add intents/clear-calculation-result.md \
  docs/course/requirements-traceability.md \
  openspec/changes/add-reset-and-years-term
git diff --cached
git status --short
git commit -m "docs: propose reset and year-based term"
git push -u origin course/your_login/stage-3-base
git push -u origin course/your_login/stage-3-reset-years
```

Полный SHA планирования — одобренный коммит рабочей ветки на сервере:

```bash
git fetch origin
git rev-parse origin/course/your_login/stage-3-reset-years
```

</details>

## Как сделан проект

Автор сливает pull request; в части коммитов соавторами указаны ИИ-агенты (Claude, Devin). Числа, даты и записанные решения: [docs/how-it-was-made.md](docs/how-it-was-made.md).

## Передача в шаги 4–5

R4 выполняется в отдельном личном product-meta checkout. Передаются полный SHA планирования, все фактические main specs (включая допустимый пустой набор), все активные Changes целиком и их незавершённые задачи. SHA планирования фиксирует источник требований, service pin — версию приложения; они проверяются независимо. Репозитории или SHA могут совпасть либо различаться, и один SHA нельзя подменять другим.

В product-meta planning хранится в Store; `.workspace` — закреплённый read-only контекст, не место редактирования требований или кода. Подробный договор — в [практикуме передачи](docs/developer-handoff.md).

Завершённая R3 означает согласованный пакет планирования. Проверки исходного состояния сохраняются, но реализация будущих задач не требуется для завершения шага.
