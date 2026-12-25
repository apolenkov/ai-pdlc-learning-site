# Общие файлы роликов: один источник

Под `video/` в Git нет двух отслеживаемых файлов с одинаковым содержимым. Общие файлы роликов
лежат один раз в `video/_shared`. Подготовка `npm run video:prepare` собирает порождаемые файлы и
раскладывает копии в `video/<ролик>/film/`; копии закрыты в `.gitignore` и не коммитятся.

## Где что лежит

| Что                                                                                                                                                                              | Источник                                                              | В ролик попадает                                                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Инструменты `film/tools/*`                                                                                                                                                       | `video/_shared/tools/<предмет>/`                                      | по `film-files.json`; копия кладётся плоско в `film/tools` по имени файла; перечисленное в `EXCEPT` (`sync.ts`) остаётся у ролика своим вариантом |
| Поддержка `film/kit/*`: `README.md`, `components-cards.md`, `components-frame.md`, `components.css`, `long.css`, `long.js`, `people.js`, `sketch.css`, `sketch.js`, `tokens.css` | `video/_shared/kit/`                                                  | по `film-files.json`, кроме вариантов из `EXCEPT`                                                                                                 |
| Словари субтитров                                                                                                                                                                | `video/_shared/terms.json`, `video/_shared/terms/*.json`              | по `terms-films.json` в `film/terms.json`                                                                                                         |
| Скетчи                                                                                                                                                                           | `video/_shared/sketches/`                                             | по `sketch-sets.json` в `film/assets/sketches/`                                                                                                   |
| Шрифты                                                                                                                                                                           | `video/_shared/assets/fonts/`                                         | в `film/assets/fonts/`                                                                                                                            |
| GSAP                                                                                                                                                                             | `video/_shared/assets/gsap/gsap.min.js`                               | в `film/assets/gsap.min.js`                                                                                                                       |
| `hyperframes.json`, `AGENTS.md`, `CLAUDE.md`                                                                                                                                     | `video/_shared/film/hyperframes.json`, `video/_shared/film/AGENTS.md` | `hyperframes.json` во все ролики, `AGENTS.md` и `CLAUDE.md` в ролики `block-*`                                                                    |
| Выравнивания длинных сцен                                                                                                                                                        | части `video/_shared/alignment/<ролик>/*.json`                        | `build-alignment.ts` склеивает их в `film/assets/vo/<сцена>.alignment.json`                                                                       |

Кроме этого, `video/_shared/film-copies.json` задаёт «источник → места» для одинаковых файлов
нескольких роликов и для файлов, взятых из сайта (`../docs/pages/…`). `video/_shared/film-copies-voice.json`
задаёт для каждого ролика `{ место: источник }` для `film/assets/vo/*.alignment.json`: запись блока,
совпадающая со сценой, берётся из сцены. Эти копии раскладывает `video/_shared/film-copies.ts`.

`film-files.json` — состав ролика: какие общие инструменты и файлы `kit` ему нужны. Новый ролик или
новый общий файл требует строки в `film-files.json`; без неё файл в ролик не попадёт. `sketch-sets.json`
и `terms-films.json` задают наборы скетчей и словари по роликам.

`kit/kit.js` порождается `build-kit.ts` из частей `kit/parts/` и вариантов ролика (`kit/variants/*.json`,
`kit/targets/lane-*.txt`, `kit/targets/films.json`); текущий инвентарь — `kit/targets/INVENTORY.md`.
`kit/sketches.js`, общий у нескольких роликов, порождает `build-sketch-variants.ts` из `sketch-sets.json`
и `sketches/`. В Git порождённых копий нет; у ролика `block-dark-factory` `sketches.js`
отслеживается.

## Команды

```sh
npm run video:prepare   # собрать порождаемые файлы и разложить копии из video/_shared
npm run video:check     # сверить порождаемые файлы, копии, манифесты и отсутствие дублей
node video/_shared/dedupe.ts --json   # группы дублей в Git-индексе, если они вернулись
```

`npm run video:prepare` выполняет `sync.ts`, `build-kit.ts`, `build-sketch-variants.ts`,
`build-alignment.ts` и `film-copies.ts`. `npm run video:check` запускает каждый из них с `--check`, а
также `dedupe.ts --check`. Отдельная проверка: `sync.ts --check` не требует копий на чистом клоне и
сверяет только созданные файлы; `dedupe.ts --check` читает `git ls-files` и падает при любых двух
отслеживаемых файлах с одинаковым SHA-256 (символические ссылки не считаются).

## Подготовка и чужие файлы

`sync.ts` помнит, что разложил сам, в `video/.prepared-files.json`, и удаляет только свои копии,
выпавшие из манифеста. `film-copies.ts` ведёт такой же учёт в `video/.film-copies.json` и не
перезаписывает копию, изменённую на месте (новая озвучка, пересобранный `sketches.js`). `sync.ts`
перед первой записью читает `git ls-files`: отслеживаемый файл не удаляется, вне Git-клона подготовка
отказывает и ничего не удаляет. Чтобы оставить ролику свой вариант общего файла, уберите место из
манифеста и `.gitignore` и добавьте файл в Git.

## Что не дедуплицируется

- Озвучка и записи `film/assets/vo*` — входы конкретного ролика; они лежат в релизе `media-v1`, в дереве
  остаются только `*.alignment.json` и `sources-manifest.json`.
- Порождаемые `film/kit/kit.js` и `film/kit/sketches.js` собираются из общего источника и проверяются
  тестами, а не сводятся к копии.
- Метаданные ролика (`meta.json`, `package.json`, `pilot-en/scenes.json` и т. п.) — настройки конкретного
  проекта HyperFrames.
- Исключения `EXCEPT` в `sync.ts` и записи `film-copies*.json` — осознанные варианты роликов.
