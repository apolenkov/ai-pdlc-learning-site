# ai-pdlc-learning-git-markdown-intent

[![License: MIT](https://img.shields.io/github/license/apolenkov/ai-pdlc-learning-git-markdown-intent)](LICENSE)

Учебный проект к шагу "Markdown, Git, GitLab" курса "Учебный маршрут анализа":
[Страница шага в курсе](https://apolenkov.github.io/ai-pdlc-learning-site/ru/guides/p2-git.html)

> **In English.** A worked example for a Russian-language course on requirements work with AI agents.
> The learner adds one rule to `intent.md` on a branch, answers a review comment in the same merge
> request and gets it merged. A manual CI check verifies that `main` is still the starting point and that
> `example/limit-rows` makes exactly the change described here. The GIF shows the rule being added and
> the two versions compared in Git. The course, the GIF and the rest of this page are in Russian; the
> course lives in [ai-pdlc-learning](https://github.com/apolenkov/ai-pdlc-learning). Design notes:
> [scripts/README.md](scripts/README.md).

![Предел выгрузки в intent.md и сравнение двух версий требования в Git](https://github.com/apolenkov/ai-pdlc-learning-git-markdown-intent/releases/download/media-v1/demo.gif)

## С чего начать

- В `main` лежит исходная точка упражнения: `intent.md` с проблемой, границами и задачей. Предела выгрузки в нем еще нет.
- Получите свою копию. Этот пример — папка `stages/git-markdown-intent` репозитория курса; fork всего репозитория курса не нужен. Выгрузите папку отдельным репозиторием вместе с историей по [инструкции](https://github.com/apolenkov/ai-pdlc-learning-site/blob/main/stages/README.md#get-a-kit-as-a-separate-repository) (GitHub или GitLab) и возьмите ветку `example/limit-rows` из архива — команда в разделе [«Ветки примера»](https://github.com/apolenkov/ai-pdlc-learning-site/blob/main/stages/README.md#example-branches).
  В терминале: введите `git clone`, пробел и вставьте скопированный HTTPS-адрес вашей копии. Затем перейдите в каталог клона: `cd ai-pdlc-learning-git-markdown-intent` (если имя проекта другое, подставьте его).
- Дальше идите по шагам урока: ветка `limit-rows`, правка, Merge Request, замечание, исправление, слияние.
- Ответьте на замечание в том же запросе, получите Approve по исправленной версии, затем нажмите **Merge**. Второй запрос не создавайте.

## С чем сверить результат

В ветке `example/limit-rows` лежит разобранный пример: два коммита ученика, как в уроке.

1. Коммит "Добавить предел выгрузки" добавляет в раздел "Границы" черновой пункт "Выгружается не больше 10 000 строк".
2. Ревьюер спрашивает, что увидит пользователь, если строк больше. Коммит "Уточнить поведение сверх предела"
   заменяет черновой пункт итоговым.

- В интерфейсе: **Compare** [`main...example/limit-rows`](https://github.com/apolenkov/ai-pdlc-learning-git-markdown-intent/compare/main...example/limit-rows).
- В терминале, если fork содержит ветку примера: `git fetch origin && git diff origin/main...origin/example/limit-rows -- intent.md`.
- Если в выгруженном fork только `main`, получите пример из архива. Если у вас открыта ветка `example/limit-rows`, сначала вернитесь на свою ветку. Из корня клона выполните:

  ```sh
  git fetch https://github.com/apolenkov/ai-pdlc-learning-git-markdown-intent refs/heads/example/limit-rows:refs/heads/example/limit-rows &&
  example_sha=$(git rev-parse --verify FETCH_HEAD) &&
  git diff origin/main..."$example_sha" -- intent.md
  ```

  Команда `git fetch` создаёт локальную ветку примера. Ветка `origin/example/limit-rows` при этом не появляется. При ошибке fetch остановитесь: не используйте старый `FETCH_HEAD` и не перезаписывайте ветку.

В списке коммитов сравнения бывают merge-коммиты сопровождающего. В изменениях файлов их не видно.

Ожидаемый итог: в разделе "Границы" появился пункт "Если строк больше 10 000, система предлагает сузить фильтр".

## Шаблон запроса

GitHub и GitLab подставляют шаблон в описание запроса сами:
[`.github/pull_request_template.md`](.github/pull_request_template.md) и
[`.gitlab/merge_request_templates/Default.md`](.gitlab/merge_request_templates/Default.md).

## Как проверяется пример

Проверка нужна сопровождающим курса: README, `main` и ветка примера не должны разойтись.
[CI](.github/workflows/check.yml) запускает ее по ручному запуску (`gh workflow run check.yml`):

- в `main` есть разделы "Проблема", "Границы", "Задача", а предела выгрузки нет;
- первый коммит ученика добавляет черновой пункт в "Границы", второй заменяет его итоговым, других файлов они не меняют;
- `intent.md` в примере совпадает с `intent.md` из `main`, к которому добавлен итоговый пункт (пока пример отстает от `main`, ручной запуск `gh workflow run check.yml --ref <ветка>` и локальный `npm run check` завершаются ошибкой; `WARN` возможен только при `GITHUB_EVENT_NAME=pull_request`, а `check.yml` на PR не запускается; пример догоняет `main` после слияния правки `intent.md`);
- сравнение `main...example/limit-rows` показывает только этот пункт;
- ссылки и якоря в Markdown открываются. Внешние адреса проверяет отдельный workflow [links.yml](.github/workflows/links.yml) по ручному запуску (`gh workflow run links.yml`): сбой чужого сайта не роняет `check.yml`.

Пункты, раздел и ветка записаны в [`scripts/example.json`](scripts/example.json), код лежит в
[`scripts/check-example.ts`](scripts/check-example.ts), устройство проверки описано в
[scripts/README.md](scripts/README.md). Локально нужны Git и Node.js 26:

```sh
cd scripts
npm ci
npm run typecheck && npm run lint && npm test && npm run check
```

`npm run check` берёт `origin/example/limit-rows`, если она есть, иначе локальную `example/limit-rows`, полученную командой выше. Проверяйте исходную версию до правки `intent.md`. Если в рабочем файле уже есть предел, проверка завершится ошибкой. Для сверки своего решения используйте `git diff` из раздела «С чем сверить результат». В форке CI не запускается.

## Как сделан проект

Это учебный пример к шагу ["Markdown, Git, GitLab"](https://apolenkov.github.io/ai-pdlc-learning-site/ru/guides/p2-git.html) курса. Репозиторий на GitHub создан 2026-11-23. На коммите `c2f54ab` (2026-12-06) все коммиты после PR #1 (2026-11-25) пришли в `main` через pull request. Слито 5 PR, каждый слил аккаунт `apolenkov`. Пять коммитов до PR #1, датированные с 2026-10-10 по 2026-11-23, вошли в `main` без pull request.

Часть коммитов подготовили вместе с агентом Claude: на том же коммите четыре из 10 коммитов в `main` несут трейлер `Co-Authored-By: Claude` (`b0735e6`, `d455d7d`, `0c8dc28` и слитый PR #5). По истории git нельзя сказать, как написаны остальные шесть. [REVIEW.md](REVIEW.md) (PR #3, 2026-12-04) требует, чтобы ревью делал не автор изменения: замечания пишет ревьюер, исправляет автор.

С PR #5 [CI](.github/workflows/check.yml) следит, чтобы README, `main` и ветка `example/limit-rows` не разошлись. Проверка устроена так (подробнее в [решениях по устройству проверки](scripts/README.md#design-decisions)):

- ожидаемые пункты лежат в `scripts/example.json` как данные, README обязан цитировать их целиком, поэтому правка слов вокруг цитат CI не ломает;
- коммиты ученика проверка находит по адресу `example.invalid`, а не по месту в истории, поэтому способ слияния PR в `main` ей не мешает;
- весь ввод-вывод собран в одной функции `readSnapshot`, остальные проверки это чистые функции над снимком, и у них есть тесты.

[CONTRIBUTING.md](CONTRIBUTING.md) просит не переписывать историю ветки `example/limit-rows`: ее получают копии учеников. Границы проверки описаны в [разделе Limits](scripts/README.md#limits). Проверка запускается вручную (`gh workflow run check.yml` или `gh workflow run links.yml`) и в форках не запускается.

Как ведутся открытые репозитории вместе с кодирующими агентами, рассказано на странице [Как я веду open source](https://apolenkov.github.io/open-source/).
