# Stage components, cards, diagrams and transitions

See section 4 of [README.md](README.md) for calling conventions.

### 4.3 Editor window `Kit.editor(S, o)`

```js
const ed = Kit.editor(S, {
  parent: s2,
  x: 96,
  y: 250,
  w: 1240,
  h: 640,
  crumb: 'practice folder / no-git',
  visible: true,
  tabs: [{ name: 'intent.md', active: true }],
  lines: ['# Heading', '', '- item', { t: '- added line', add: true }],
});
```

Classes: `.k-ed .k-ed-bar .k-ed-tabs .k-ed-tab .k-ed-code .k-ln .k-no .k-tx .k-c .k-k` (caret) `.k-hl .k-ov`.
Automatic Markdown highlighting uses `.t-mark .t-head .t-dash .t-quote .t-bold .t-code .t-link .t-url .t-fence` and `--k-code-*`.
Without `visible:true` the window stays hidden until `ed.show(at)`. Lines are `string` or `{t, add:true}` for later insertion.
All methods return `ed` for chaining.

- `ed.show(at)`, `ed.hide(at)` and `ed.move(at,{x,y,dur})` show, hide or move the window.
- `ed.type(from, to, t0, t1)` types lines from..to with a caret. Omit `t1` to use `--k-type-dur-per-char`. To match speech use `ed.type(0,10,t("VS Code"),S.end("intent.md"))`.
- `ed.reveal(from, to, at)` immediately reveals previously typed lines.
- `ed.caretOff(at)` stops blinking. Otherwise the caret blinks until scene end.
- `ed.mark(i, at, {tone:"accent"|"ok", off})` highlights the left edge until `off`.
- `ed.morph(i, at)` formats a Markdown line as a heading, item, quote or paragraph. Links turn blue. Use only on a single visual line. `ed.unmorph(i, at)` reverses it.
- `ed.addLine(i, at, {dur=0.9, type=true, off})` expands `lines[i]` (`add:true`), types it and highlights the diff in green with a margin `+`. `ed.diffOff(i, at)` clears it. Useful for steps 4, 6, 9, 12.
- `ed.dirty(at, on)` shows an unsaved tab dot. `ed.saved(at)` turns it green.

Added line height uses JetBrains Mono width (0.6 em). Long lines wrap at word boundaries.

### 4.4 Keystroke card `Kit.keycard(S, o)`

Stack “Press together” → “Release both keys” → “Press” vertically. Customize OS variants with `labels`.
In the Ctrl+K sequence, hold coral keys, release to reveal the arrow and release card, then press V
for 0.7 s. Switch platforms smoothly in place. A single shortcut like Ctrl+S without `next` stacks variants.

```js
const kc = Kit.keycard(S, {
  parent: s5,
  x: 1240,
  y: 290,
  w: 584,
  variants: [
    { id: 'win', label: 'Windows and Linux', press: ['Ctrl', 'K'], next: ['V'] },
    { id: 'mac', label: 'macOS', press: ['Cmd', 'K'], next: ['V'] },
  ],
});
kc.show(t('beside'), 'win');
kc.press('win', t('Ctrl+K'));
kc.release('win', t('release'));
kc.then('win', t('press', 2), 0.7);
kc.switchTo('mac', t('On Mac') - 0.2);
kc.press('mac', t('Cmd+K'));
kc.release('mac', S.end('Cmd+K') - 0.2);
kc.then('mac', t('then') + 0.3);
kc.hide(t('Left') - 0.25);

const ks = Kit.keycard(S, {
  parent: s2,
  x: Kit.layout.rightX,
  y: 270,
  w: Kit.layout.rightW,
  variants: [
    { id: 'win', label: 'Windows and Linux', press: ['Ctrl', 'S'] },
    { id: 'mac', label: 'macOS', press: ['Cmd', 'S'] },
  ],
});
ks.show(t('save'));
ks.press('win', t('Ctrl+S'), 0.6);
ks.press('mac', t('Cmd+S'), 0.6);
```

For a universal shortcut like Ctrl+backtick use ``variants: [{ id: "all", label: "Windows, Linux and macOS", press: ["Ctrl", "`"] }]``, `kc.show(t)` and `kc.press("all", t)`.
Classes: `.k-kc .k-kc-flow .k-kc-stack .k-pill .k-kcard .k-keys .k-cap .k-plus .k-down`.
The 520 px right column fits the full sequence (about 560 px high). Set `layout:"flow"|"stack"` explicitly if needed.

### 4.6 Success cards `Kit.goals(S, o)`

```js
Kit.goals(S, {
  parent: s6,
  summary: 'One file — two views: source and preview',
  items: [
    { icon: 'file', text: 'one file' },
    { icon: 'views', text: 'two views' },
    { icon: 'same', text: 'same text' },
  ],
});
```

Use 2–4 items with `Kit.icons` (`file views same check folder save key branch commit merge cloud`)
or custom SVG using `currentColor`. The block centers vertically in the free area by default
(`x`=96, `w`=1728, `y` ignored). Use `center:false` with `y` for manual placement.
Each card is 260 px high with a 72 px icon and 46 px text (`--k-goal-h`, `--k-goal-ic`, `--k-fs-goal`).
`summary` appears below the last card (42 px, one line up to ~55 characters).
Start defaults to `S.speechEnd`. The last card must appear by speech end + 1.5 s.
If scheduling throws, set `start` earlier. Classes: `.k-goals .row .k-goal .k-goal-sum`.

### 4.7 Side hint `Kit.aside(S, o)`

Fill the right half of a wide shot with a hint.

```js
const a = Kit.aside(S, {
  parent: s2,
  x: Kit.layout.rightX,
  y: 250,
  w: Kit.layout.rightW,
  title: 'Course page',
  text: 'Example intent.md',
  button: 'Copy',
});
a.show(t('Paste'));
a.hide(t('save') - 0.1);
Kit.aside(S, {
  parent: s2,
  x: Kit.layout.rightX,
  y: 330,
  w: Kit.layout.rightW,
  tail: false,
  html: "<div class='…'>any markup</div>",
});
```

`tail:true` draws a left arrow toward the main object. `html` accepts arbitrary content.
Classes: `.k-aside .ttl .sub .btn .mono .cmp`.
Every wide shot needs content on both sides. Left x 96…1276 holds the recording or editor.
Right x 1304…1824 uses `Kit.layout.rightX`/`rightW`.

### 4.8 Path tiles `Kit.path(S, { parent, x, y, items:[{icon:"folder"|"folder2"|"file", text, ghost, at}] })`

Separate tiles with “/”. `ghost:true` outlines a future item with dashes. `.k-path .k-tile .k-sl`.

### 4.9 Git graph `Kit.gitGraph(S, o)`

```js
const g = Kit.gitGraph(S, {
  parent: s3,
  x: 96,
  y: 250,
  w: 1500,
  h: 560,
  lanes: [
    { id: 'remote', label: 'Server', color: 'var(--k-git-remote)', y: 80 },
    { id: 'main', label: 'main', color: 'var(--k-git-main)', y: 280 },
    { id: 'feat', label: 'branch', color: 'var(--k-git-feature)', y: 480 },
  ],
  commits: [
    { id: 'c1', lane: 'main', col: 0, label: 'Commit', at: t('commit') },
    { id: 'c2', lane: 'feat', col: 1, at: t('branch') },
    { id: 'c3', lane: 'main', col: 3, at: t('merge') },
  ],
  edges: [
    { from: 'c1', to: 'c2', at: t('branch'), color: 'var(--k-git-feature)' },
    { from: 'c2', to: 'c3', at: t('merge') },
  ],
  arrows: [{ from: { id: 'c3' }, to: { lane: 'remote', col: 3 }, label: 'Push', at: t('push') }],
  badges: [{ on: 'c3', text: 'MR !1', at: t('request') }],
});
```

`commits` pop in, `edges` draw lines (curves for branches and merges) and labeled `arrows`
(Commit, Push, Pull, Merge) connect points or lanes (`{lane, col}`). Place `badges` (MR !1)
above and right of the commit. `labelW` defaults to the longest lane label. `colW` (150) spaces
columns. Labels use 28 px. The demo with 3 lanes, branch, merge, Push/Pull and badge was legible.
Fractional `col` is allowed. Prevent lane and label overlap by spacing `y` at least 200 apart.

### 4.10 Kinetic typography and transitions

- `Kit.kinetic(S, { parent, x, y, size=140, text, at, stagger, color })` reveals masked words individually. `.out(t)` exits upward.
- `Kit.stageIn(S, el, t)` and `Kit.stageOut(S, el, t)` transition between stages or parts with 14 px blur and scale 0.95 ↔ 1.05 (`--k-blur`, `--k-scale-in/out`).
- `Kit.swap(S, outEl, inEl, t)` combines both. `Kit.popIn/popOut(S, el, t, d)` brings cards in or out.
