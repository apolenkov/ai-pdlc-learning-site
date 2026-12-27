# Шаг 2. Проверяем и согласуем: поздний старт

**In English.** This is the late-start kit for step 2 of the course [AI PDLC Learning](https://github.com/apolenkov/ai-pdlc-learning), the main repository of the course. The course teaches analysts to turn a business request into reviewed requirements in Git, working alongside AI agents, and is taught in Russian.

<details><summary>More in English</summary>

A learner who skipped step 1 restores its result here. Then they specify a form-reset requirement in a personal branch, and the product owner approves it in a pull request. The exercise is a credit-calculator specification: its four baseline scenarios grow to five in step 1 and to eight in step 2.

AI agents are part of the subject. `AGENTS.md` and the OpenSpec skills in `.agents/skills/` are course material: the learner's agent reads them while doing the steps.

The kit is Markdown only. What keeps its documents consistent is [`scripts/check.ts`](scripts/check.ts): it recomputes the payments of the baseline contract, keeps the facts that repeat across learner documents equal and checks the local links. With `--online` it also checks the links between course steps and compares the solved branches in `ai-pdlc-learning-stage-1` with the baseline. Learner documents are read one at a time, so some facts repeat on purpose. The check runs on Node.js 26 without runtime dependencies; only its type check installs `typescript` and `@types/node`, pinned in a lockfile.

The tests break one spot of an in-memory copy of the kit and expect the matching check to fail; the network is faked. A scheme of the checks and of CI is in [docs/maintenance.md](docs/maintenance.md).

The OpenSpec skills in `.agents/skills/` are MIT-licensed by Fission AI, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

</details>

Репозиторий для тех, кто пришёл на шаг 2 без результата шага 1: здесь сначала восстанавливается результат шага 1, затем добавляется требование сброса формы. Место в маршруте: шаг 1 «Требования в Git» → шаг 2 «Проверяем и согласуем» → шаг 3 «Изменение в OpenSpec».

![Исходные значения после сброса формы и три сценария в сравнении веток](https://github.com/apolenkov/ai-pdlc-learning-stage-2/releases/download/c1338-demo-2026-12-10/ai-pdlc-learning-stage-2-demo.gif)

|           |                                                                                                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Шаг курса | [Шаг 2. Проверяем и согласуем](https://apolenkov.github.io/ai-pdlc-learning-site/guides/s2-review.html)                                                                                                               |
| Вход      | Два варианта. (а) Вы прошли шаг 1 в fork `ai-pdlc-learning-stage-1`: этот репозиторий не нужен, продолжайте в своей папке по странице шага 2. (б) Поздний старт: вы здесь, результат шага 1 сначала восстанавливается |
| Действие  | Описать в личной ветке требование сброса формы и открыть запрос на review (PR, в GitLab — MR) к ветке шага 1                                                                                                          |
| Результат | PR между двумя личными ветками, одобренный владельцем продукта; в `specification.md` восемь сценариев                                                                                                                 |

**С чего начать.** Этот комплект — папка `stages/stage-2` репозитория курса. Fork всего репозитория курса не
нужен: получите комплект отдельным репозиторием вместе с историей по
[инструкции](https://github.com/apolenkov/ai-pdlc-learning-site/blob/main/stages/README.md#get-a-kit-as-a-separate-repository), на GitHub или в GitLab.

## Подготовьте fork и одну папку

Перед шагом 1 прочитайте [исходное обращение и ответы](request-and-answers.md) — это источник фактов упражнения. Заполните [общий шаблон замысла](intent-template.md) в `intents/clear-calculation-result.md`, затем сравните свой вариант с [предоставленным примером](examples/clear-calculation-result.md). Пример показывает один способ разбора; в рабочей ветке именно файл в `intents/` становится вашим единственным актуальным замыслом для шагов 1–3 и меняется при уточнении запроса. Поздний старт сначала воспроизводит шаг 1 из локальной [исходной спецификации](specification.md), затем добавляет шаг 2 в следующей ветке того же checkout. Это один запрос и один рабочий intent на шаги 1–3. Результат — накопительная `specification.md` и PR между двумя личными ветками. Node.js, OpenSpec и код калькулятора здесь не нужны.

Git нужен не ради ещё одной папки: он сохраняет актуальный текст и историю изменений в месте, откуда их могут проверить люди и использовать ИИ. Модель не всегда знает последние решения команды; общий репозиторий даёт ей правильный контекст. В будущем метарепозиторий свяжет требования, документы, схемы и код.

Основной маршрут выполняется в браузере и VS Code; рядом с каждым действием в интерфейсе стоит его команда терминала. Точные команды для сверки и восстановления собраны в блоке [«Через терминал»](docs/terminal-workflow.md) — не выполняйте оба варианта подряд.

Получите свою копию комплекта, как описано в «С чего начать» выше, и дождитесь создания своего fork выданного проекта. Откройте свой fork и скопируйте его HTTPS-адрес.

В VS Code вызовите **Git: Clone Repository** (палитра команд или кнопка на стартовом экране), вставьте скопированный HTTPS-адрес своего fork и выберите папку учебных проектов. Откройте клонированную папку: она останется рабочей на шагах 1–3, новый clone на следующих шагах не нужен. В терминале: `git clone https://github.com/your_login/ai-pdlc-learning-stage-2.git` — вместо `your_login` подставьте свой логин; в GitLab возьмите адрес проекта, созданного импортом. После клонирования перейдите в каталог: `cd ai-pdlc-learning-stage-2` (если импорт назван иначе, подставьте фактическое имя каталога). Проверьте адрес командой `git remote get-url origin`: она должна показать ваш fork.

В этом checkout `origin` — ваш fork: личные ветки отправляются туда кнопкой **Publish Branch** (или **Push**) в VS Code. Второй remote для учебного маршрута не нужен. Не отправляйте решение в `main` и не обходите её защиту. Кто одобряет PR и когда приглашать архитектора, описано [ниже](docs/practice.md#получите-одобрение-по-текущему-diff). После одобрения учебный PR можно смёржить только в личную base-ветку внутри своего fork. Для повторного прохождения добавьте одинаковый суффикс ко всем личным веткам.

Если дерево уже содержит неожиданные правки или нужное имя ветки занято, остановитесь и уточните папку/имя. Ничего не сбрасывайте и не используйте force push. Проверка дерева в терминале: `git status --short --branch`

## Практика

[Восстановите шаг 1, добавьте требование шага 2 и получите одобрение](docs/practice.md). [Команды терминала и восстановление](docs/terminal-workflow.md).

Сохраните четыре исходных сценария и заполните [историю переноса](transfer.md). Проверьте все пять сценариев шага 1 и три новых сценария — «Сброс после успешного расчёта», «Сброс после ошибки», «Повторный сброс». После сброса значения равны 3 000 000 ₽, 16% и 240 месяцам. Повторный сброс не меняет состояние, не запускает расчёт и не показывает ошибку.

Владелец продукта одобряет текущий diff. ИИ и автоматическая проверка одобрение не заменяют.

## Дальше по курсу

Следующий шаг — обязательный шаг 3 «Изменение в OpenSpec» ([страница шага](https://apolenkov.github.io/ai-pdlc-learning-site/guides/s3-openspec.html)); если практику SDD и OpenSpec из подготовки вы ещё не проходили, начните со [страницы практики](https://apolenkov.github.io/ai-pdlc-learning-site/guides/p3-sdd.html). В том же checkout обновите `AGENTS.md`, инициализируйте OpenSpec командой `openspec init --tools none` и перенесите восемь сценариев в активный Change. Команда `openspec init --tools kilocode` не нужна: навыки уже лежат в ветке, а init поставил бы набор из профиля OpenSpec на вашем компьютере вместо набора для планирования. Навыки лежат в универсальном `.agents/skills`: маршрутизатор `openspec` и три навыка планирования (`openspec-explore`, `openspec-propose`, `openspec-update-change`). Этот каталог автоматически читают Kilo и другие агенты. Команд `/opsx` нет: OpenSpec 2.0 их убрал. В этом checkout нет приложения; Apply и реализация запрещены. Затем идут шаг 4 «Команда продукта» и шаг 5 «Контекст продукта».

Работать с требованиями на шагах 1–3 можно без модели. Если вы используете ИИ как помощника, оставляйте принятые правки в текущем документе и ветке; отдельные AI-ветки курса не нужны.

## Как сделан этот комплект

Часть коммитов написана вместе с агентами. На коммите `22c8f17` (2026-12-04) 8 из 31 коммита в `main` несут трейлер `Co-Authored-By` агента: 6 Claude и 2 Devin. Автор в git у всех 31 коммита: владелец репозитория, агенты указаны только трейлером. Трейлер показывает участие, а не долю текста, поэтому долю раздел не называет.

С 2026-11-30 каждое изменение приходит через pull request (3 из 3 коммитов первой линии `main` на `22c8f17`), слияния идут с аккаунта владельца. Часть более ранних коммитов попала в `main` напрямую.

Решения курса записаны как ADR в [репозитории курса](https://github.com/apolenkov/ai-pdlc-learning/tree/main/docs/decisions). На этот комплект влияют два:

- [Граница открытого и закрытого материала](https://github.com/apolenkov/ai-pdlc-learning/blob/main/docs/decisions/open-learning-public-boundary.md): учебный материал публикуется открыто, командные материалы живут в закрытом репозитории.
- [Архитектора зовут по признаку](https://github.com/apolenkov/ai-pdlc-learning/blob/main/docs/decisions/architect-review-by-signal.md): правило описано в [`AGENTS.md`](AGENTS.md). Архитектора приглашают через `@`, если изменение затрагивает данные, интеграции, безопасность или производительность либо возник спор.

История до 2026-11-23, когда создан этот репозиторий, перенесена из прежнего закрытого репозитория автора.

## Основные страницы курса

- [Шаг 1. Требования в Git](https://apolenkov.github.io/ai-pdlc-learning-site/guides/s1-git.html)
- [Шаг 2. Проверяем и согласуем](https://apolenkov.github.io/ai-pdlc-learning-site/guides/s2-review.html)
- [SDD и OpenSpec — практика из подготовки](https://apolenkov.github.io/ai-pdlc-learning-site/guides/p3-sdd.html)
- [Шаг 3. Изменение в OpenSpec — обязательный](https://apolenkov.github.io/ai-pdlc-learning-site/guides/s3-openspec.html)
- [Шаг 4. Команда продукта](https://apolenkov.github.io/ai-pdlc-learning-site/guides/s4-team.html)
- [Шаг 5. Контекст продукта — изолированный продуктовый Store](https://apolenkov.github.io/ai-pdlc-learning-site/guides/s4-product.html)

Каталог курса: <https://apolenkov.github.io/ai-pdlc-learning-site/guides/>.

## Отдельная передача шага 2 в реализацию

Она не заменяет обязательный шаг 3 и не входит в приёмку шага 2. После одобрения владельца продукта по текущему diff передайте разработчику фактические URL репозитория, ветку, полный SHA и пути `specification.md`, `transfer.md`:

```bash
git status --short --branch
git remote get-url origin
git branch --show-current
source_sha=$(git rev-parse HEAD)
git cat-file -e "$source_sha^{commit}"
git show "${source_sha}:specification.md"
git show "${source_sha}:transfer.md"
```

Дерево должно быть чистым, оба `show` — выводить принятый договор и provenance позднего старта. В корне отдельного checkout сервиса откройте [общий практикум разработчика](https://github.com/apolenkov/ai-pdlc-learning-stage-3/blob/main/docs/developer-handoff.md) и выполните только начальную read-only проверку:

```bash
git status --short --branch
git rev-parse HEAD
sed -n '1,240p' docs/developer-handoff.md
```

Сообщение агенту:

```text
Прочитай docs/developer-handoff.md и AGENTS.md сервиса. Источник требований:
<URL репозитория>, <ветка>, <полный SHA>, пути specification.md и transfer.md.
Проверь доступность коммита и покажи оба файла из этого SHA. Сопоставь восемь
сценариев с текущим состоянием, перечисли пробелы и предложи план с проверками.
Пока не меняй файлы или код, не создавай Change, не запускай Apply и не
называй read-only проверку реализацией новых функций.
```

Если SHA недоступен, дерево грязное или файлы не совпадают с передачей, остановитесь. Переход к Change, Apply и коду требует отдельного разрешения.

## Сопровождение эталона

Проверки эталона и их запуск описаны в [docs/maintenance.md](docs/maintenance.md). Ученику они не нужны. Об уязвимостях сообщайте по [SECURITY.md](SECURITY.md).
