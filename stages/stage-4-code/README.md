# Практикум разработки: кредитный калькулятор по требованиям из OpenSpec Store

[![CI](https://github.com/apolenkov/ai-pdlc-learning-stage-4-code/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/apolenkov/ai-pdlc-learning-stage-4-code/actions/workflows/ci.yml)

Сервисный репозиторий курса [AI PDLC Learning](https://apolenkov.github.io/ai-pdlc-learning-site/): код и тесты кредитного калькулятора. Требования к нему хранятся отдельно, в OpenSpec Store соседнего репозитория [`ai-pdlc-learning-stage-4-requirements`](https://github.com/apolenkov/ai-pdlc-learning-stage-4-requirements). Здесь разработчик реализует принятый Change и подтверждает результат проверками.

> **In English.** A teaching template from the AI PDLC Learning course: a small TypeScript and Vite loan calculator whose requirements live in a separate OpenSpec store. This repository holds only the code, the tests and the CI gate; course participants implement an accepted change here. Worth a look: an annuity formula built on `expm1` and `log1p`, checked against independently computed reference values and fast-check properties; form tests on the real page; a Content Security Policy that blocks network access in the built page, confirmed by a Playwright test in real Chrome; one `check:code` gate shared by CI and the pre-push hook. Design decisions are in [DESIGN.en.md](DESIGN.en.md); the Russian original is [DESIGN.md](DESIGN.md).

![Три состояния калькулятора: расчет по примеру спецификации, ошибка у стертой ставки, расчет под 0 %](docs/media/demo.gif)

## Быстрый старт

Нужен Node 26. Если у вас nvm, выберите версию из `.nvmrc` командой `nvm use`. Если Node 26 уже активен, сразу запускайте `npm ci`.

```bash
npm ci
npm run dev
```

Откройте `http://127.0.0.1:4173`. Остановите сервер через Ctrl+C или откройте второй терминал в каталоге проекта.

`check:code` проверяет типы, стиль, структуру и слои (ESLint, Prettier, knip, jscpd), запускает тесты, privacy scan и сборку. `test:e2e` проверяет сборку в установленном Chrome.

```bash
npm run check:code
npm run test:e2e
```

## Что посмотреть в коде

| Где | Что там |
| --- | --- |
| [`src/calculator.ts`](src/calculator.ts) | Аннуитетная формула через `expm1` и `log1p`: при ставке около нуля нет деления на ноль, на длинном сроке степень не переполняется. Одни правила проверки ввода для расчета и формы |
| [`test/calculator.test.ts`](test/calculator.test.ts) | Восемь эталонов, посчитанных независимо десятичной арифметикой, и свойства на fast-check: точность до полрубля, рост платежа со ставкой, целые рубли на любом допустимом вводе |
| [`src/calculator-form.ts`](src/calculator-form.ts) | Форма: пустое поле дает ошибку, а не ноль; ошибка очищает прежние результаты и переводит фокус на сводку |
| [`test/calculator-form.test.ts`](test/calculator-form.test.ts) | Тесты формы на настоящем `index.html` (happy-dom): ошибки у полей, фокус, live-регион |
| [`e2e/calculator.test.ts`](e2e/calculator.test.ts) | Собранная страница в настоящем Chrome: расчет, ошибка у пустой ставки, ни одного запроса на чужой адрес, CSP отклоняет `fetch` из скрипта страницы. В CI это отдельная задача, pre-push ее не запускает |
| [`vite.config.ts`](vite.config.ts) | CSP собранной страницы с `connect-src 'none'`: запросы из скриптов блокирует сам браузер |
| [`scripts/privacy-scan.ts`](scripts/privacy-scan.ts) | Поиск по шаблонам до сборки: запрещенные файлы (`.env`, ключи), сетевые API, хранилища и переходы на другие адреса в `src/` и `public/`, чужие ресурсы в HTML и CSS. Секреты ищет gitleaks. Правила покрыты тестами |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Тот же `npm run check:code`, что и pre-push, на каждом pull request и на `main`, плюс Chrome, lychee (локальные ссылки и якоря, `lychee.toml`) и gitleaks (все коммиты; pre-push запускает его, если установлена версия 8.19 или новее) |

Решения о деньгах, округлении и границах ввода собраны в [DESIGN.md](DESIGN.md).

Курс учит работать с ИИ-агентами, поэтому в репозитории есть файлы для них. `AGENTS.md` содержит правила для агента участника, `.agents/skills` хранит инструкции OpenSpec, которые генерирует `openspec update`. [REVIEW.md](REVIEW.md) задает правила ревью, общие для репозиториев автора: ревьюер не автор изменения, работу одной ИИ-модели проверяет другая. Эти файлы не относятся к коду продукта и требованиям.

## Известное поведение исходной версии

Платеж округляется до рубля, а итог равен платежу, умноженному на срок. Поэтому итог расходится с суммой кредита до половины рубля за каждый месяц срока:

| Сумма, ставка, срок    | Платеж  | Итог     | Переплата |
| ---------------------- | ------- | -------- | --------- |
| 10 001 ₽, 0 %, 2 мес.  | 5 001 ₽ | 10 002 ₽ | 1 ₽       |
| 1 000 ₽, 0 %, 240 мес. | 4 ₽     | 960 ₽    | −40 ₽     |
| 1 ₽, 0 %, 12 мес.      | 0 ₽     | 0 ₽      | −1 ₽      |

Принятая спецификация требует округлять до рубля платеж, а как считать итог, не говорит. Итоги из неокругленного платежа требуют отдельного изменения спецификации, такого как Change [`add-payment-summary`](https://github.com/apolenkov/ai-pdlc-learning-stage-1/tree/a304386b1a33d160cbc297de2812ddeaeddfe380/openspec/changes/add-payment-summary) из примера дополнения 3-ИИ курса. Change `limit-credit-amount` по [замыслу о лимите суммы](https://github.com/apolenkov/ai-pdlc-learning-stage-4-requirements/blob/main/intents/intent-2-credit-limit.md) формулу не меняет: он вводит диапазон от 10 000 до 100 000 000 ₽. Суммы из двух последних строк станут ошибкой, первая строка останется как есть. Тесты закрепляют текущее поведение в [test/calculator.test.ts](test/calculator.test.ts).

## Как сделан проект

Репозиторий содержит код и тесты кредитного калькулятора из курса AI PDLC Learning. Первый коммит датирован 2026-08-31. На коммите `ea21177` (2026-12-06) в `main` 52 коммита.

Репозиторий на GitHub создан 2026-11-23, номера PR считаются с него. В более ранней истории есть прямые коммиты и слияния через pull request и merge request GitLab. С PR #1 (2026-11-25) все коммиты в `main` пришли через pull request. Все девять слитых PR слил аккаунт `apolenkov`, PR #9 открыл Dependabot.

Часть работы сделана вместе с агентами Claude: 12 из 52 коммитов несут трейлер `Co-Authored-By: Claude` (шесть с Opus 5.5, шесть с Sonnet 5.5). Первый такой коммит, `9d0d76a`, датирован 2026-10-20. По истории git нельзя сказать, как написаны более ранние коммиты.

[REVIEW.md](REVIEW.md) (PR #3, 2026-12-02) требует ревью в свежем контексте, отдельного от автора. Правку, которую написала модель, до слияния должна проверять модель другого семейства (с PR #8, 2026-12-06). Замечания пишет ревьюер, исправляет автор.

Нынешний [CI](.github/workflows/ci.yml) добавил PR #6 (`591c959`, 2026-12-06), он запускается на каждом pull request. Одно задание выполняет `npm run check:code`: типы, ESLint, Prettier, проверки структуры, слоёв, неиспользуемого кода и повторов, тесты, проверку на приватные данные и сборку. Те же проверки запускает хук pre-push, а при установленном gitleaks 8.19 или новее еще и поиск секретов. Другие задания открывают собранную страницу в Chrome, проверяют локальные ссылки (lychee) и ищут секреты по всей истории (gitleaks).

Раньше CI в репозитории уже был и менял площадку: GitHub (с 2026-09-01), собственный раннер GitHub (2026-09-24), GitLab (2026-09-28). С 2026-10-27 остался только хук pre-push.

Решения записаны в [DESIGN.md](DESIGN.md):

- требования лежат в личном OpenSpec Store, а сервис хранит только указатель на него (`openspec/config.yaml`), чтобы у договора был один владелец;
- деньги считаются в целых рублях во float64, формула берет `expm1` и `log1p`, потому что формула из учебника делит на ноль при ставке около нуля;
- проверка на приватные данные написана коротким скриптом на Node, чтобы `npm ci` оставался единственным шагом установки для `check:code`; ссылки проверяет lychee.

Границы: команде `npm run check:store` нужен локальный реестр Store, поэтому CI ее не запускает и связь со Store не проверяет. Скрипты приватности не заменяют `gitleaks` и секретное сканирование GitHub. Ни одна проверка сама не доказывает реализацию будущего Change.

Как ведутся открытые репозитории вместе с кодирующими агентами, рассказано на странице [Как я веду open source](https://apolenkov.github.io/open-source/).

История до 2026-11-23, когда создан этот репозиторий, перенесена из прежнего закрытого репозитория автора.

## Как пройти практикум

Репозиторий завершает маршрут курса после шагов 1–5 и 6а/6б.

|  |  |
| --- | --- |
| Шаг курса | [Практикум разработки](https://apolenkov.github.io/ai-pdlc-learning-site/guides/d1-delivery.html) |
| Вход | Принятые требования и tasks в соседнем метарепозитории `ai-pdlc-learning-stage-4-requirements` (Store `sdd-credit-calculator-product-meta`) и выданный `SERVICE_SHA` |
| Действие | Разработчик в личной ветке реализует принятый Change в `src/` и тестах; требования меняются только в метарепозитории |
| Результат | Два запроса: код и тесты — в `course/<LOGIN>/stage-4-code-base` от `SERVICE_SHA` в fork кода, статусы задач — в целевую ветку fork требований; в запросе кода — результат `npm run check` и SHA планирования, начального и итогового кода |

**С чего начать.** Этот комплект — папка `stages/stage-4-code` репозитория курса. Fork всего репозитория курса не нужен: получите комплект отдельным репозиторием вместе с историей по [инструкции](https://github.com/apolenkov/ai-pdlc-learning-site/blob/main/stages/README.md#get-a-kit-as-a-separate-repository), на GitHub или в GitLab.

**Подготовка к слиянию.** Адрес `origin` оставьте адресом upstream: его сверяет [передача разработчику](docs/developer-handoff.md). На GitHub скопируйте адрес своего fork (**Code → HTTPS**), добавьте его вторым remote (или подставьте адрес проекта в GitLab). Замените `your_login` своим логином. Сразу после создания рабочей ветки от `SERVICE_SHA`, до первой правки, отправьте исходную версию в личную базовую ветку:

```bash
git remote add fork https://github.com/your_login/ai-pdlc-learning-stage-4-code.git
git push fork HEAD:refs/heads/course/your_login/stage-4-code-base
```

После проверки и коммита отправьте рабочую ветку и создайте из неё запрос в `course/your_login/stage-4-code-base` своего fork:

```bash
git push -u fork course/your_login/stage-4-limit-credit-amount
```

## Границы репозиториев

Приложение и runtime-тесты находятся здесь, а принятые требования и tasks — в соседнем personal meta через Store `sdd-credit-calculator-product-meta`. Старый planning R3 сюда не мигрируется и не копируется.

Исходный сервисный baseline сохранён в Git-истории из [`ai-pdlc-learning-stage-3`](https://github.com/apolenkov/ai-pdlc-learning-stage-3) на SHA `0e9d67e826acf5f95087be9a5a83ade23421e9b0`. Действующая точка старта R4 — отдельный `SERVICE_SHA`, который сообщает организатор.

| Артефакт                      | Где изменяется                   |
| ----------------------------- | -------------------------------- |
| Requirements, Changes и tasks | personal product-meta Store      |
| `src`, runtime-тесты и сборка | этот сервисный checkout          |
| `.workspace` в meta           | нигде: только read-only контекст |

В `openspec/` сервиса есть только [config.yaml](openspec/config.yaml). Каталог `.agents/skills` — универсальные инструкции OpenSpec (их автоматически читают Kilo и другие стандартные агенты; команд `/opsx` с OpenSpec 2.0 нет); каталог не содержит и не дублирует продуктовые требования.

## Чистый старт: практикум разработки

Полный `setup-analysis-workspace` из репозитория требований уже подготовил рядом чистый checkout `ai-pdlc-learning-stage-4-code` на точном `SERVICE_SHA`. Это основной путь: повторно клонировать сервис не нужно. Если папки действительно нет, используйте только recovery из [передачи разработчику](docs/developer-handoff.md); существующую папку не заменяйте и не переключайте.

В этой инструкции `PLANNING_SHA` — полный SHA принятого итогового состояния R4 в `ai-pdlc-learning-stage-4-requirements`. Это не исходный SHA R3, записанный как provenance, и не `IMPORT_BASE_SHA`, с которого начинался анализ. Организатор также передаёт полный `SERVICE_SHA`, имя принятого Change и пути к обоим соседним checkout. Store должен быть зарегистрирован заранее.

Из корня требований проверьте оба точных SHA и чистоту, затем создайте личную ветку кода от `SERVICE_SHA`. Точные fail-closed команды и recovery приведены в [инструкции разработчика](docs/developer-handoff.md). Пользователь явно называет оба разрешённых root; текущая сессия должна иметь доступ к ним и прочитать оба `AGENTS.md`. Store pointer сам по себе не предоставляет файловые права.

После создания ветки проверьте неявный Store pointer из корня сервиса:

```bash
npm exec openspec -- list --json
npm exec openspec -- status --change "$CHANGE" --json
npm run check:code
npm run check:store
```

Обе OpenSpec-команды выполняются без `--store` и должны вернуть `root.source = declared`, `root.store_id = sdd-credit-calculator-product-meta` и один и тот же ожидаемый root. Число Changes, требований, сценариев и tasks берётся из принятого planning, а не из этого шаблона.

`npm run check:code` — автономный gate: типы, runtime- и repository-contract тесты, privacy и build. Его запускают pre-push и [CI](.github/workflows/ci.yml) на каждом pull request и на `main`. Он проверяет форму config-only pointer, но не доступность machine-local Store. `npm run check:store` запускает implicit `list` и `status --all` и требует уже зарегистрированный Store. Полная локальная проверка `npm run check` объединяет оба gate.

## Перед Apply

Apply разрешён только после того, как review требований и tasks относится к точному `PLANNING_SHA`, review кода и runtime baseline — к точному `SERVICE_SHA`, а владелец явно назвал разрешённый Change и охват. До этого доступны только read-only проверки; код, тесты и Store tasks не меняются.

Подробная последовательность — в [передаче разработчику](docs/developer-handoff.md). Проект синтетический: расчёт не является банковским предложением. Об уязвимостях сообщайте закрыто, как описано в [SECURITY.md](SECURITY.md).
