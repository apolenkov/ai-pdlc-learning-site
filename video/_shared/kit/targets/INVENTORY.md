# INVENTORY — порождаемые копии `video/*/film/kit/kit.js`

Текущее состояние по коду: `video/_shared/build-kit.ts`, списки полос `video/_shared/kit/targets/lane-*.txt`,
конфиги роликов `video/_shared/kit/targets/films.json` и варианты `video/_shared/kit/variants/*.json`.
`kit.js` не хранится в Git: его собирает `npm run video:prepare` из частей `video/_shared/kit/parts/*.js`
и построчных вариантов; `node video/_shared/build-kit.ts --check` сверяет все копии. Тест
`scripts/video/kit/video-shared.test.ts` входит в `npm test`.

## Варианты

Эталон A — сборка частей без правок, `REFERENCE_SHA256 = e82edd4b` (тело без строки баннера).
Остальные варианты — построчные патчи `hunks` над эталоном; `bodySha256` в файле варианта и в
`films.json` — sha256 тела опубликованной копии без баннера.

| Вариант | Копий | Что меняет в эталоне                                                                         |
| ------- | ----: | -------------------------------------------------------------------------------------------- |
| A       |    12 | эталон, без патча                                                                            |
| B       |     7 | короткие подписи шапки из a1d1bb96: «Готово» без счётчика, «Шаг N», «Часть N ·»              |
| C       |     3 | подписи шапки в редакции C: «Готово» без счётчика и «Часть N» без «·» только в режиме частей |
| D       |     2 | подписи шапки B плюс SUB_FIX субтитров («Опенспек» → OpenSpec, «ориджин» → origin)           |
| E       |     2 | подписи шапки B без «·»: «Готово» без счётчика, «Шаг N», «Часть N»                           |
| F       |     1 | подписи шапки B плюс старая ветка субтитров: без NBSP-фикса и без caption-zone у тени окна   |
| G       |     1 | подписи шапки B плюс склонение «часть/части/частей» в шапке                                  |
| H       |     1 | свой split шапки, «части a–b», старый словарь субтитров и экспорт backSub                    |
| I       |     2 | комментарий называет tools/scene.ts                                                          |
| J       |     1 | подписи частей в шапке по-английски: «Part N of M»                                           |

## Полосы и ролики

Списки полос задают, какие ролики получают порождаемую копию. Ролик без строки в `films.json`
получает вариант A.

| Ролик                       | Полоса | Вариант | sha256 тела (12) |
| --------------------------- | ------ | ------- | ---------------: |
| `block-0`                   | 4      | B       |   `8f0990c28d7f` |
| `block-0a`                  | 6      | H       |   `282668ae3102` |
| `block-dark-factory`        | 6      | F       |   `8811229f0ced` |
| `block-delivery`            | 4      | B       |   `8f0990c28d7f` |
| `block-i1`                  | 6      | G       |   `90fc25ad1ab8` |
| `block-i2`                  | 3      | C       |   `1c38647969e0` |
| `block-i3`                  | 3      | C       |   `1c38647969e0` |
| `block-i4`                  | 5      | C       |   `1c38647969e0` |
| `block-map`                 | 2      | J       |   `495eaff0c306` |
| `block-p4`                  | 5      | E       |   `b5003472a044` |
| `block-r1`                  | 4      | B       |   `8f0990c28d7f` |
| `block-r2`                  | 4      | B       |   `8f0990c28d7f` |
| `block-r3`                  | 6      | D       |   `53be24eac909` |
| `block-r4`                  | 5      | E       |   `b5003472a044` |
| `block-r4legacy`            | 5      | B       |   `8f0990c28d7f` |
| `block-r4new`               | 6      | D       |   `53be24eac909` |
| `block-sdd`                 | 5      | B       |   `8f0990c28d7f` |
| `block-team`                | 4      | B       |   `8f0990c28d7f` |
| `et-film-long`              | 2      | A       |   `e82edd4ba7b4` |
| `intent-overview`           | 2      | A       |   `e82edd4ba7b4` |
| `landing-before-after`      | 1      | A       |   `e82edd4ba7b4` |
| `landing-enabling`          | 1      | A       |   `e82edd4ba7b4` |
| `landing-hero`              | 1      | A       |   `e82edd4ba7b4` |
| `landing-hero-team`         | 1      | A       |   `e82edd4ba7b4` |
| `landing-overview`          | 1      | A       |   `e82edd4ba7b4` |
| `landing-overview-long2`    | 2      | A       |   `e82edd4ba7b4` |
| `landing-overview-sections` | 6      | I       |   `d7271a570df2` |
| `landing-pdlc`              | 2      | A       |   `e82edd4ba7b4` |
| `landing-route`             | 6      | I       |   `d7271a570df2` |
| `landing-team-long`         | 3      | A       |   `e82edd4ba7b4` |
| `pdlc-guide-long`           | 3      | A       |   `e82edd4ba7b4` |
| `pdlc-guide-short`          | 3      | A       |   `e82edd4ba7b4` |

Всего роликов: 32. Полные `bodySha256` — в `kit/targets/films.json` и `kit/variants/<X>.json`;
источник истины для проверки — `expectedBodySha` в `build-kit.ts`. Отдельные варианты для одного
ролика (H — `block-0a`, I — `landing-overview-sections` и `landing-route`, J — `block-map`) остаются патчами, а не правкой
общих частей.
