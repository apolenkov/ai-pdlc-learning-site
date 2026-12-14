# Компоненты планов: окна, карточки, схемы, переходы

Общие правила вызова — в разделе 4 файла [README.md](README.md).

### 4.3 Окно редактора: `Kit.editor(S, o)`
```js
const ed = Kit.editor(S, { parent: s2, x: 96, y: 250, w: 1240, h: 640, crumb: "учебная папка / без-git", visible: true,
  tabs: [{ name: "intent.md", active: true }],
  lines: ["# Заголовок", "", "- пункт", { t: "- добавленная строка", add: true }] });
```
Классы: `.k-ed .k-ed-bar .k-ed-tabs .k-ed-tab .k-ed-code .k-ln .k-no .k-tx .k-c .k-k (каретка) .k-hl .k-ov`.
Подсветка Markdown автоматическая (`.t-mark .t-head .t-dash .t-quote .t-bold .t-code .t-link .t-url .t-fence`; цвета в токенах `--k-code-*`).
Без `visible:true` окно скрыто до `ed.show(at)`. Строка — `string` или `{t, add:true}` (добавится позже).
Методы (всё возвращает `ed`, можно цепочкой):
- `ed.show(at)`, `ed.hide(at)`, `ed.move(at,{x,y,dur})` (сдвиг окна).
- `ed.type(from, to, t0, t1)` — печать строк from..to с кареткой. `t1` не задан — по `--k-type-dur-per-char`. Для разбега по речи: `ed.type(0,10,t("VS Code"),S.end("intent.md"))`.
- `ed.reveal(from, to, at)` — показать строки мгновенно (уже напечатано раньше).
- `ed.caretOff(at)` — погасить мигающую каретку (иначе мигает до конца сцены).
- `ed.mark(i, at, {tone:"accent"|"ok", off})` — подсветка строки полосой слева (`off` — когда погасить).
- `ed.morph(i, at)` — морфинг строки Markdown в оформленный вид (заголовок, пункт, цитата, абзац; ссылка → синий текст). Только для строк в одну визуальную строку. `ed.unmorph(i, at)` — обратно.
- `ed.addLine(i, at, {dur=0.9, type=true, off})` — раскрыть добавленную строку `lines[i]` (`add:true`), напечатать и подсветить зелёным как diff (`+` в поле). `ed.diffOff(i, at)` — убрать подсветку. Подходит для шагов 4, 6, 9, 12.
- `ed.dirty(at, on)` — точка «не сохранено» во вкладке, `ed.saved(at)` — точка становится зелёной.
Высота добавленной строки считается по ширине JetBrains Mono (0,6 em); если строка длиннее ширины окна, она переносится по словам.

### 4.4 Карточка тактов: `Kit.keycard(S, o)`
Вертикально: «Нажмите вместе» (клавиши) → «Отпустите обе клавиши» → «Нажмите» (клавиша). Варианты по ОС, тексты меняются через `labels`.
```js
// цепочка: Ctrl+K, отпустить, V
const kc = Kit.keycard(S, { parent: s5, x: 1240, y: 290, w: 584, variants: [
  { id: "win", label: "Windows и Linux", press: ["Ctrl", "K"], next: ["V"] },
  { id: "mac", label: "macOS",           press: ["Cmd", "K"],  next: ["V"] } ] });
kc.show(t("рядом"), "win");
kc.press("win", t("Ctrl+K"));            // клавиши вдавлены (коралл), держатся
kc.release("win", t("отпустите"));       // отпустили; появляется стрелка и карточка «Отпустите обе клавиши»
kc.then("win", t("нажмите", 2), 0.7);    // стрелка и карточка «Нажмите», клавиша V нажимается на 0,7 с
kc.switchTo("mac", t("На Mac") - 0.2);   // плавная смена варианта в том же месте
kc.press("mac", t("Cmd+K")); kc.release("mac", S.end("Cmd+K") - 0.2); kc.then("mac", t("затем") + 0.3);
kc.hide(t("Слева") - 0.25);

// одиночное сочетание (Ctrl+S): без `next` — карточки варианта друг под другом
const ks = Kit.keycard(S, { parent: s2, x: Kit.layout.rightX, y: 270, w: Kit.layout.rightW, variants: [
  { id: "win", label: "Windows и Linux", press: ["Ctrl", "S"] },
  { id: "mac", label: "macOS", press: ["Cmd", "S"] } ] });
ks.show(t("сохраните")); ks.press("win", t("Ctrl+S"), 0.6); ks.press("mac", t("Cmd+S"), 0.6);
```
Один вариант (клавиша одинакова везде, например Ctrl+`): `variants: [{ id: "all", label: "Windows, Linux и macOS", press: ["Ctrl", "`"] }]`, `kc.show(t)`, `kc.press("all", t)`.
Классы: `.k-kc .k-kc-flow .k-kc-stack .k-pill .k-kcard .k-keys .k-cap .k-plus .k-down`. В правой колонке (520 px) помещается цепочка целиком
(высота около 560 px); `layout:"flow"|"stack"` можно задать явно.

### 4.6 Карточки «Получилось, если…»: `Kit.goals(S, o)`
```js
Kit.goals(S, { parent: s6, summary: "Один файл — два вида: исходник и предпросмотр", items: [
  { icon: "file", text: "один файл" }, { icon: "views", text: "два вида" }, { icon: "same", text: "текст одинаковый" }] });
```
2–4 пункта; иконки `Kit.icons`: `file views same check folder save key branch commit merge cloud` (или своя строка SVG, `currentColor`).
Блок по умолчанию стоит по центру свободной зоны по вертикали (`x`=96, `w`=1728 по умолчанию; `y` игнорируется, `center:false` + `y` — поставить вручную).
Карточка 260 px высотой, иконка 72 px, текст 46 px (токены `--k-goal-h`, `--k-goal-ic`, `--k-fs-goal`). `summary` — строка-итог шага под карточками
(42 px, одна строка, до ~55 знаков), появляется следом за последней карточкой.
Старт по умолчанию — `S.speechEnd`; расписание считает компонент так, чтобы последняя карточка вышла не позднее конца речи + 1,5 с;
иначе бросает ошибку (тогда задайте `start` раньше). Классы `.k-goals .row .k-goal .k-goal-sum`.

### 4.7 Боковая подсказка: `Kit.aside(S, o)`
Карточка в правой половине, чтобы общие планы не пустовали.
```js
const a = Kit.aside(S, { parent: s2, x: Kit.layout.rightX, y: 250, w: Kit.layout.rightW, title: "Страница курса", text: "Пример intent.md", button: "Копировать" });
a.show(t("Вставьте")); a.hide(t("сохраните") - 0.1);
Kit.aside(S, { parent: s2, x: Kit.layout.rightX, y: 330, w: Kit.layout.rightW, tail: false, html: "<div class='…'>любая разметка</div>" });
```
`tail:true` рисует стрелку влево (на главный объект); `html` — произвольное содержимое. Классы `.k-aside .ttl .sub .btn .mono .cmp`.
Правило: на каждом общем плане и справа, и слева что-то есть. Левая колонка x 96…1276 (окно записи/редактора), правая колонка x 1304…1824 (`Kit.layout.rightX`/`rightW`).

### 4.8 Плитки пути: `Kit.path(S, { parent, x, y, items:[{icon:"folder"|"folder2"|"file", text, ghost, at}] })`
Плитки с разделителями «/». `ghost:true` — пунктирная плитка «будет создан». `.k-path .k-tile .k-sl`.

### 4.9 Схема Git: `Kit.gitGraph(S, o)`
```js
const g = Kit.gitGraph(S, { parent: s3, x: 96, y: 250, w: 1500, h: 560,
  lanes: [{ id: "remote", label: "Сервер", color: "var(--k-git-remote)", y: 80 },
          { id: "main", label: "main", color: "var(--k-git-main)", y: 280 },
          { id: "feat", label: "ветка", color: "var(--k-git-feature)", y: 480 }],
  commits: [{ id: "c1", lane: "main", col: 0, label: "Commit", at: t("коммит") },
            { id: "c2", lane: "feat", col: 1, at: t("ветку") }, { id: "c3", lane: "main", col: 3, at: t("слияние") }],
  edges: [{ from: "c1", to: "c2", at: t("ветку"), color: "var(--k-git-feature)" }, { from: "c2", to: "c3", at: t("слияние") }],
  arrows: [{ from: { id: "c3" }, to: { lane: "remote", col: 3 }, label: "Push", at: t("отправьте") }],
  badges: [{ on: "c3", text: "MR !1", at: t("запрос") }] });
```
Точки коммитов (`commits`) всплывают, рёбра (`edges`) рисуются линией (ветка/слияние — кривой), стрелки (`arrows`) с подписью (Commit,
Push, Pull, Merge) идут между точками или дорожками (`{lane, col}`), значок `badges` (MR !1) справа-сверху от коммита. `labelW` — ширина
подписей дорожек (по умолчанию считается по самой длинной подписи), `colW` (150) — шаг колонок. Подписи 28 px. Проверен на демо (3 дорожки, ветка, слияние, Push/Pull, значок): кадр читается; `col` может быть дробным. Дорожки не должны
наезжать на подписи: ставьте `y` с шагом не меньше 200.

### 4.10 Кинетическая типографика и переходы
- `Kit.kinetic(S, { parent, x, y, size=140, text, at, stagger, color })` — слова въезжают из масок по одному; `.out(t)` — уезжают вверх.
- `Kit.stageIn(S, el, t)`, `Kit.stageOut(S, el, t)` — переход между планами/частями: blur 14 px и масштаб 0,95 ↔ 1,05 (токены `--k-blur`, `--k-scale-in/out`).
- `Kit.swap(S, outEl, inEl, t)` — оба сразу; `Kit.popIn/popOut(S, el, t, d)` — появление/уход карточки.
