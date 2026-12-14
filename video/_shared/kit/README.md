# Набор «Студия»: как собрать сцену N

Тёмный холст, Inter и JetBrains Mono (локально), коралловый и зелёный акценты. Всё оформление в `kit/tokens.css`;
смена стиля = правка этого файла. Сцены и компоненты менять не нужно.

```
film/
  scenes.json                манифест: n, duration, chapter, step, title, audio, audioDuration
  index.html                 корень. ГЕНЕРИРУЕТСЯ: node tools/build-index.ts (руками не править)
  compositions/scene-NN.html ваша сцена (единственный файл, который вы пишете)
  assets/vo/scene-N.mp3, scene-N.alignment.json   озвучка и посимвольные тайминги (выдаёт координатор)
  assets/vo/scene-NN.alignment.js                 их JS-версия: node tools/json2js.ts align <json> NN
  assets/rec/                картинка-заглушка или запись экрана, clicks-NN.js
  kit/tokens.css, components.css, kit.js
  tools/                     build-index, scene (check/snapshot/render одной сцены), json2js, test-kit
```

Правила: пишете только `compositions/scene-NN.html` и свою строку в `scenes.json`. Корневой `index.html` не трогаете.
Время в сцене всегда локальное (0 = начало сцены). Все моменты внутри фразы ставьте через `S.t("фраза", n)`,
числа вида `12.4` в тайминги не пишите (исключение: интервалы вроде «+0.3 с» от найденного момента).
Весь текст в кадре не меньше 28 px (токены уже такие), контраст AA (проверяет `check`).
Код только моноширинным `var(--k-font-mono)` (`JetBrains Mono Local`). Не использовать `monospace`, `ui-monospace`, `Menlo` —
иначе сборщик подтянет JetBrains Mono из сети.


## Подготовка block-0

В `scenes.json` сохранён массив из 20 записей: t0, t1, 01, …, t9, 09, 10.
У каждой записи `header: { "mode": "parts", "total": 9 }`. `build-index` передаёт
данные в `Kit.header` через `window.KIT_SCENES`; название части — `title`/`chapter`.
Явный вызов: `Kit.header(S, { header: { mode: "parts", total: 9 }, step: 2,
chapter: "Уточняем запрос", duration: 38 })`. Без `header` сохранён режим 14 шагов.

Сцены 01–09 помечены `planned: true`: их HTML пока отсутствует, `audio: null`.
Индекс резервирует заданные 362 с без подключения отсутствующих композиций;
с заставками шкала составляет 412 с. Это подготовительный индекс, не готовый фильм.
После создания сцены уберите `planned`, добавьте озвучку и alignment, уточните
длительность с паузами. Явный `--only` для отсутствующей сцены завершается ошибкой.

`node tools/build-titles.ts && node tools/build-index.ts` создаёт 11 заставок
(6 с + 9 × 4 с + 8 с) и индекс. Конец — `compositions/scene-10.html`.
Название команды и титул берутся из `docs/pages/sdlc-development/course-names.json`;
длительности заставок — константы в начале `tools/build-titles.ts`, совпадение
со `scenes.json` проверяется. `build-captions.ts` создаёт `renders/block-0.*`;
до озвучки SRT пуст, главы содержат плановые времена.

Проверки: `node --test tools/test-*.ts`, `node tools/scene.ts t1 check`
и `node tools/scene.ts 10 check`. Медиа, рендеры и snapshots в Git не входят.
SVG в `assets/sketches/` сохранены как исходники скопированного sketch-kit.
Рецепты записи и рендера ниже — для следующего этапа; сейчас они не выполнялись.

## 1. Запуск за три шага

1. Добавьте объект в `scenes.json`, например `{ "n": 2, "duration": 40, "chapter": "Уточняем запрос", "header": { "mode": "parts", "total": 9 }, "step": 2, "title": "…", "audio": "assets/vo/scene-2.mp3", "audioDuration": 36.1 }`.
2. `node tools/json2js.ts align assets/vo/scene-2.alignment.json 02` (создаёт `assets/vo/scene-02.alignment.js`).
3. Напишите `compositions/scene-02.html` по шаблону ниже. Проверка:

```bash
node tools/test-kit.ts                              # самопроверка timeOf и деления субтитров
node tools/scene.ts 2 check                         # lint + layout + контраст, должно быть 0 ошибок
node tools/scene.ts 2 snapshot --at 2,6,12,18,24    # → film/snapshots/scene-02/*.png, смотрите каждый кадр целиком
node tools/scene.ts 2 render                        # → film/renders/scene-02.mp4
node tools/build-index.ts && npx --yes hyperframes@0.8.145 check   # общий фильм (его делает координатор)
```

`tools/scene.ts` создаёт `film/work/scene-NN/` (копии assets, kit, compositions и свой index.html только с этой сценой); `work/` и `snapshots/` в Git не идут.
Для `HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_SKIP_SKILLS=1` скрипт ставит переменные сам.

## 2. Шаблон сцены

```html
<template id="scene-02-template">
  <div data-composition-id="scene-02" data-width="1920" data-height="1080" data-duration="40">
    <style>
      /* только локальные стили, с префиксом [data-composition-id="scene-02"] */
    </style>
    <script>
      (function () {
        const S = Kit.scene("02");            // S.tl — таймлайн, S.t/S.end — время по озвучке, S.root — корень
        const t = S.t;

        Kit.header(S, { chapter: "Уточняем запрос", step: 2, header: { mode: "parts", total: 9 }, duration: 40,
          parts: [{ n: 1, name: "Идея", at: 0 }, { n: 2, name: "Как сделать", at: t("Чтобы") + 0.1 }, { n: 3, name: "Получилось, если…", at: 34.5 }] });

        const s1 = S.stage(); gsap.set(s1, { autoAlpha: 1 });   // первый план виден сразу
        const s2 = S.stage();                                   // остальные планы скрыты до stageIn
        /* ...компоненты внутри планов (parent: s1)... */

        Kit.stageOut(S, s1, 10.0); Kit.stageIn(S, s2, 10.5);    // переход: сначала уходит старый, потом входит новый
        Kit.subtitles(S, {});
        S.finish(40);                                           // длительность сцены; регистрирует таймлайн
      })();
    </script>
  </div>
</template>
```

Обязательно: `Kit.header`, `Kit.subtitles`, `S.finish(duration)` последним. Планы — это `S.stage()` (абсолютный слой 1920×1080,
скрыт). Планы одной части не должны пересекаться по времени: `stageOut` длится 0,55 с, следующий `stageIn` ставьте через `+0.5`
(так нет наезда: `Kit.swap(S, outEl, inEl, t)` делает то же и возвращает момент входа).
Сцены 01–09 ещё предстоит написать; шаблон выше показывает их контракт.

## 3. Время по озвучке: `timeOf`

```js
S.t("Откройте")        // начало первого вхождения фразы (сек, локальные)
S.t("нажмите", 2)      // начало второго вхождения
S.end("Cmd+K")         // конец фразы
S.speechEnd            // конец всей речи
Kit.timeOf(S.align, "фраза", n)   // то же без S
```

Поиск по символам озвученного текста (регистр и ё/е не различаются при запасном поиске). Фраза не найдена — ошибка при сборке
(это намеренно: сцена не рендерится с неверным таймингом). Для ровных паузы в тексте используйте то, что реально произнесено.
Типичная раскладка: `ed.type(…, t("создайте файл"), S.end("intent.md"))`, `kc.press("win", t("Ctrl+K"))`.

## 4. Компоненты

Все функции принимают `S` и объект параметров, `parent` — элемент или селектор (по умолчанию корень сцены), `x, y, w, h` — пиксели
кадра 1920×1080. Компоненты скрыты до `show(at)`/своего времени. Возвращают объект с методами; методы ставят твины в `S.tl`.

- 4.1 [Шапка](components-frame.md) — `Kit.header`
- 4.2 [Субтитры](components-frame.md) — `Kit.subtitles`
- 4.3 [Окно редактора](components-cards.md) — `Kit.editor`
- 4.4 [Карточка тактов](components-cards.md) — `Kit.keycard`
- 4.5 [Кадр записи экрана](components-frame.md) — `Kit.screen`
- 4.6 [Карточки «Получилось, если…»](components-cards.md) — `Kit.goals`
- 4.7 [Боковая подсказка](components-cards.md) — `Kit.aside`
- 4.8 [Плитки пути](components-cards.md) — `Kit.path`
- 4.9 [Схема Git](components-cards.md) — `Kit.gitGraph`
- 4.10 [Кинетическая типографика и переходы](components-cards.md)

## 5. Токены (`kit/tokens.css`)
Цвета: `--k-bg --k-text --k-text-2 --k-accent --k-accent-soft --k-ok --k-info --k-panel --k-line --k-win --k-key-*`, код `--k-code-*`, Git `--k-git-*`.
Шрифты: `--k-font-sans`, `--k-font-mono`. Размеры: `--k-fs-*`, `--k-lh-code`, `--k-key-h`. Радиусы `--k-r-*`, тени `--k-shadow-*`.
Длительности `--k-dur-*`, easing `--k-ease-*` (имена GSAP), переход `--k-blur`, `--k-scale-*`. JS читает их при сборке сцены.

## 6. Ловушки
- Не используйте `Math.random`, `Date.now`, `fetch`; анимация только через `S.tl` (GSAP, paused).
- Фильтр `blur` и `autoAlpha` ставят компоненты; свои твины по тем же элементам не ставьте.
- Каждый элемент одного плана скрыт до своего `show`; не забывайте `S.stage()`+`stageIn`.
- Два плана на одной стороне экрана не должны быть видимы одновременно (проверка layout даёт `content_overlap`): гасите прежнюю подсказку (`hide`) до появления новой.
- Ограничение сборщика: `<link>` и `<script>` подключает только корень (его генерирует `tools/build-index.ts`); в сцене своих `<script src>` нет.

В режиме `header.mode: "parts"` название главы находится слева под «Часть N ·», отдельно от чипов.
В старом ролике `block-map` сохранена прежняя шапка со знаменателем.

Подпись состояния под шапкой (`parts[].name`) не должна пересказывать шапку: такую подпись не переименовывают, а убирают (`{ n, blank: true, at }` оставляет паузу между темами без текста).
