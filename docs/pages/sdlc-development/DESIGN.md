# Course look and feel

The reference for the course pages: the numbers here go into CSS without rounding.
The source of colours, the type scale, shadows, wide spacing and the text measure is
`tokens-base.css`; the font stacks, the frame, small spacing and radii live in
`site-nav-frame.css`.
A value that is not here is first added here and then to the styles.

The design adds these tokens: `--course-green-active`, `--course-gray-fill`,
`--course-gray-ink-muted`, `--course-poster-muted`, `--course-poster-control`,
`--course-poster-track`, `--course-poster-line`, `--course-poster-gold-hover`,
`--course-poster-gold-active`, `--course-poster-control-hover`,
`--course-poster-control-active`, `--course-shadow-pop`, `--course-measure`,
`--course-page-gutter`, `--course-radius-pill`, `--course-space-12`,
`--course-space-16` and `--course-space-24`. `--course-green-press` (`#1a5541`, the
hover of a self-check mark) stays as it is.

## Idea

A page is a sheet of paper with a margin. In the narrow margin on the left stand
section names, facts and the lesson contents; in the wide column is the material
itself. Size of type, spacing and a thin line set the order.

- A frame belongs only to what is pressed or filled in (a button, a field, a route
  sign), to a screenshot and to a block with an SVG diagram. Text, a list and a
  section have no frame.
- A frame is never put inside another frame: a surface that holds a field or a
  button has no frame of its own.
- One filled button on a screen is the reader's next step.

## Theme

Light theme only: a dark theme is not supported. `:root` in `site-nav.css` and the
protected pages declares `color-scheme: light`, so that the browser does not change
its own controls. Prose on course pages is limited to about 70 characters per line;
text is not smaller than 12 px; h1 has a tracking no tighter than `-.035em` and a
line-height no lower than 1.05 (tighter only for Display in the presentation).

## Colour

Contrast in the table is measured on the sheet; on the quiet surface; on the
green surface; on the disabled fill.

| Role                          | Variable                      | Value     | Contrast               |
| ----------------------------- | ----------------------------- | --------- | ---------------------- |
| Sheet                         | `--course-paper-1`            | `#fffdf8` | —                      |
| Quiet surface                 | `--course-paper-0`            | `#f4f1e8` | —                      |
| Result, hover                 | `--course-green-soft`         | `#e3f0ea` | —                      |
| Text                          | `--course-ink-strong`         | `#1f2d2a` | 14.08; 12.67; 12.21    |
| Secondary text                | `--course-ink-muted`          | `#626862` | 5.62; 5.06; 4.87       |
| Action, link                  | `--course-green`              | `#216650` | 6.70; white on it 6.82 |
| Action under the pointer      | `--course-green-deep`         | `#1a5443` | white on it 8.78       |
| Action pressed                | `--course-green-active`       | `#143f33` | white on it 11.74      |
| Section line                  | `--course-line`               | `#d6d0c4` | decoration             |
| Control border on the sheet     | `--course-line-control`       | `#8a938d` | 3.11                   |
| Control border on every surface | `--course-line-control-paper` | `#6f7a75` | 4.38; 3.94; 3.80; 3.70 |
| Focus                         | `--course-blue`               | `#3f6f88` | 5.38; 4.84             |
| Error                         | `--course-risk`               | `#9b4a3d` | 6.00                   |
| Disabled: fill                | `--course-gray-fill`          | `#eceae4` | —                      |
| Disabled: text                | `--course-gray-ink-muted`     | `#6d675c` | 4.66 on its own fill   |

The poster is the dark first band of the landing. Its colours are not used on other
pages.

| Role                 | Variable                  | Value     | Contrast on the poster |
| -------------------- | ------------------------- | --------- | ---------------------- |
| Fill                 | `--course-poster-route`   | `#172b26` | —                      |
| Text                 | `--course-poster-paper`   | `#f3f7f2` | 13.76                  |
| Secondary text       | `--course-poster-muted`   | `#b4c6bc` | 8.33                   |
| Stage sign, artifact | `--course-poster-mint`    | `#b1eccb` | 11.16                  |
| Main button, focus   | `--course-poster-gold`    | `#ffd98a` | 11.02                  |
| Button border        | `--course-poster-control` | `#7f9b90` | 4.96                   |
| Route line           | `--course-poster-track`   | `#5f8b7b` | 3.88                   |
| Section line         | `--course-poster-line`    | `#4c6a60` | decoration             |

Threshold: text at least 4.5, control border, sign and focus at least 3. Colour is
never the only sign: the current item is also bolder or underlined, a passed step is
named in the sign's caption, and a link inside text is underlined.

## Typography

Nine sizes, no others. Weights: 400, 600, 700.

The CSS writes sizes in `rem`; the `px` column below is at a 16 px root. Line-height
is a number without units, so lines do not overlap.

| Size / line | Variable                | Line-height | Weight  | Tracking | Where                                                        |
| ----------- | ----------------------- | ----------- | ------- | -------- | ------------------------------------------------------------ |
| 56 / 60 px  | `--course-text-display` | 1.0714      | 700     | -.03em   | h1 of the landing from 1024 px                               |
| 40 / 46 px  | `--course-text-h1`      | 1.15        | 700     | -.025em  | h1 of a lesson and the map from 1024 px; landing h1 480–1023 |
| 30 / 36 px  | `--course-text-h1-s`    | 1.2         | 700     | -.02em   | h1 480–1023 px; h2 from 760 px; landing h1 up to 480 px      |
| 24 / 30 px  | `--course-text-h1-xs`   | 1.25        | 700     | -.02em   | h1 of a lesson and the map up to 480 px; h2 up to 760 px     |
| 22 / 28 px  | `--course-text-h3`      | 1.2727      | 700     | -.01em   | h3, step heading                                             |
| 18 / 28 px  | `--course-text-lead`    | 1.5556      | 400     | 0        | introductory paragraph                                       |
| 16 / 26 px  | `--course-text-body`    | 1.625       | 400/600 | 0        | body text; button line 24                                    |
| 14 / 20 px  | `--course-text-small`   | 1.4286      | 400/600 | 0        | captions, menu; code line 22                                 |
| 13 / 20 px  | `--course-text-note`    | 1.5385      | 400/600 | 0        | strip (line 18), footnotes                                   |

- `px` ignores the font size a reader sets in the browser, so the CSS uses `rem`;
  the checked phone mode also runs at a 160 and 200 % root. The `px` column above
  means a 16 px root.
- 24 / 30 px is the ninth size. The old design did not have it. Up to 480 px the h1
  of a lesson and the map is 24 px; up to 480 px the landing h1 is 30 px. The margins
  around the h1 are gone and the line is wider, so 320 px probably fits one 24 px
  size. This is an estimate: if a probe shows a break, first change the wording or
  wrap by the dictionary, not the scale.
- The target for Hebrew is tracking 0; line-height stays the same.
- `em` is only `1em` or `inherit`. Print (`@media print`) is outside the scale.
- Labels inside SVG use 13, 14, 16, 18, 22. They are figure units, so 15→16, 17→18
  and 21→22 may push a label out; the figure check decides. If it does not fit, take
  the smaller size of the scale.

The typeface is Inter, a variable woff2, Latin and Cyrillic: about 67 KB together.
The files and the OFL license live in `docs/pages/sdlc-development/fonts/`;
the site serves them from its own address with `font-display: swap` and
`unicode-range`. Preload is Latin only on English and Hebrew pages and both files on
Russian pages. Hebrew loads no third file: it uses the system font. The stacks are
`--course-font-body` and `--course-font-mono`; the target stack for `:lang(he)` is
`Inter, "Arial Hebrew", "Segoe UI", Arial, system-ui, sans-serif`, with tracking 0.

The Latin and Cyrillic subsets do not carry every sign of the site: the arrows
`→ ← ↗ ↔`, `₽`, `≈`, `✓` and the non-breaking hyphen (U+2011) are drawn by the
system font. This is accepted; the subsets are not rebuilt for them.

- The prose line is `--course-measure`: 640 px, about 70 characters; for Hebrew
  560 px.
- Headings use `text-wrap: balance`. There is no small rubric above a heading.
- Numbers in a column and timecodes use `font-variant-numeric: tabular-nums`.
- Text inside a diagram after scaling is not smaller than 12 px.

## Grid and spacing

Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64, 96 px — `--course-space-1`, `-2`, `-3`,
`-4`, `-6`, `-8`, `-12`, `-16`, `-24` (the frame holds the first six; the scale adds
`--course-space-12`, `--course-space-16` and `--course-space-24`).

| Item                   | up to 479 px | 480–759 px | 760–1023 px | 1024–1279 px | from 1280 px |
| ---------------------- | ------------ | ---------- | ----------- | ------------ | ------------ |
| Page edge              | 16           | 24         | 24          | 32           | 32           |
| Field / gap            | none         | none       | none        | 184 / 32     | 232 / 48     |
| Section top and bottom | 48           | 48         | 48          | 64           | 64           |
| Menu                   | 56           | 56         | 64          | 64           | 64           |
| Route strip            | 48           | 48         | 48          | 48           | 48           |

The page edge is `--course-page-gutter`: 16 px by default, 24 px from 480 px and
32 px from 1024 px. The only width thresholds are 480, 760, 1024 and 1280 px; media
queries write them only as `(width < N)` and `(width >= N)` pairs, and container
queries use the same four numbers. Content is no wider than 1376 px; the wide column
is up to 1096 px. A lesson below 1280 px is one column: its contents open by a button.

The menu sticks from 1024 px; below 1024 px the menu scrolls away and only the
48 px route strip sticks. At the top of the page they take 56 or 64 + 48 px: at
390 px that is 104 px, within the 112 px limit.

- Between sections there is a 1 px line of `--course-line`; the poster and the first
  section have none.
- Paragraphs and blocks of a step have 16 px; between steps 48 px, a line, 48 px
  (below 1024 px after the line 32 px).
- A list row has 24 px top and bottom. A fact to a fact is 16 px.
- An anchor stops below the menu and the strip: `scroll-padding-top` equals their
  height plus 24 px.
- Padding and borders use logical properties (`inline-start`, not `left`): a Hebrew
  page mirrors without separate styles.

## Surfaces

| Surface | Look                                                  | For                                            |
| ------- | ----------------------------------------------------- | ---------------------------------------------- |
| Sheet   | `--course-paper-1`, no frame and no shadow            | all text, lists, diagrams, self-check          |
| Quiet   | `--course-paper-0`, radius 8, no frame                | code, copyable example, mockup of another form |
| Result  | `--course-green-soft`, radius 8, padding 12 and 16 px | only the “Result” row of a step                |
| Pop-up  | `--course-paper-1`, radius 12, shadow, no frame       | menu, language, contents, dialog               |
| Poster  | `--course-poster-route`, full width                   | the first band of the landing                  |

- Radii: only `--course-radius-xs` 4 (inline code, field), `--course-radius-sm` 8
  (button, surface, screenshot), `--course-radius-md` 12 (pop-up) and
  `--course-radius-pill` 999 px (route sign).
- One shadow, and only on a pop-up: `0 10px 32px rgb(31 45 42 / .16)`,
  `--course-shadow-pop`. This is the only shadow; bringing the existing styles to
  this set is a task in `tasks.md`.
- A surface is never put inside another surface. A block has no coloured side stripe.
- A screenshot: a 1 px line of `--course-line`, radius 8.
- Contour lines are only on the landing, on the poster: `atmosphere-contours.svg`
  in mint, opacity 0.3, weaker under the text (mask from 25 % on the left to 100 %
  at 60 % of the width). In RTL the layer is mirrored.

## Buttons

Three kinds. There is one primary button on a screen; a second filled button is a
mistake, even at the end of the page. Size: height 48 px, padding 24 px, radius 8,
text 16/24, 600; small: 36 px, padding 12 px, text 14/20. The height is a
`min-height`, not `height`, so text wraps at 200 %. Small is 36 px only from 760 px;
on a phone it is 44 px like any other button.

Classes: `.btn` with `.btn--primary`, `.btn--secondary` or `.btn--link`; small adds
`.btn--s`; on the poster `.btn--poster` changes the palette.

| State    | Primary                          | Secondary                                               | Link                      |
| -------- | -------------------------------- | ------------------------------------------------------- | ------------------------- |
| Rest     | fill `#216650`, white text       | border 1 px `#6f7a75`, transparent fill, text `#1f2d2a` | `#216650`, 1 px underline |
| Hover    | fill `#1a5443`                   | border `#216650`, fill `#e3f0ea`, text `#1a5443`        | `#1a5443`, 2 px underline |
| Pressed  | fill `#143f33`                   | border and text `#143f33`, fill `#e3f0ea`               | as on hover               |
| Focus    | 3 px `#3f6f88` outline, offset 2 | same                                                    | same                      |
| Disabled | fill `#eceae4`, text `#6d675c`   | same                                                    | does not exist            |

On the poster, primary: fill `#ffd98a`, hover `#ffe6b3`, pressed `#f2c66b`, text
`#172b26`. Secondary: border `#7f9b90`, text `#f3f7f2`, hover border `#b1eccb`,
fill `#223a34`, text `#f3f7f2`, pressed fill `#2c4841`, text `#f3f7f2`. Link:
`#b1eccb`, hover and pressed text `#f3f7f2`. Focus `#ffd98a`.

Primary button targets:

| Screen     | Primary button                             | Secondary                         |
| ---------- | ------------------------------------------ | --------------------------------- |
| Landing    | “Start learning” → `guides/p1-zachem.html` | —                                 |
| Course map | “Start learning” → `guides/p1-zachem.html` | link “Go to step 1” → `s1-git.html` |
| Lesson     | “Start with step 1” → `#work-steps`        | link “What to prepare”            |

- A transition is `<a>`; an action in place is `<button>`. An arrow is an SVG 16 px
  after the text, mirrored horizontally in RTL. The symbols “→” and “↓” are not
  written in a button.
- “Copy” is a link-button inside a quiet surface, without a frame.
- On a phone a button, a menu item and a disclosure row are at least 44 px; the route
  sign is 28 px, a link inside a row is at least 24 px.
- A focus outline is never removed or covered: `outline`, not `box-shadow`. On a menu
  item (padding 8 px) and on a scrollable diagram it sits inside with offset −3 px;
  otherwise the window edge would cut it.
- A colour or arrow transition is 160 ms `ease-out`. With
  `prefers-reduced-motion: reduce` nothing moves.

## Page composition

**Menu.** Sticks to the top from 1024 px across the full width, a 1 px line below, no
frame and no shadow. Below 1024 px the menu scrolls away and only the 48 px route
strip sticks. Items 14/20, 600, gap 24 px. The current item uses text colour and a
3 px underline, `aria-current`. On a phone the visible items are Map, Menu and the
language code RU/EN/HE; the full word of the language control stays in its accessible
name. Everything else is inside Menu as 48 px rows. The menu is 56 px on a phone and
64 px from 760 px.

**Route strip.** Under the menu, sticks. The sign is a circle of 28 px: ahead — a
frame, current — a dark fill, passed — light green, passed self-check — also a check
mark. From 1280 px group names and the status in two lines are visible; from 1024 px
only the current group name and the Contents button; up to 1023 px the current sign,
the title, two arrows and the Contents button. The strip is 48 px wide everywhere;
its status is two lines of 18 px, the second “N of 4 completed”. Below 1024 px the
groups are hidden; the step and the arrows remain. The course map has no strip: its
route is on the screen already.

**Lesson first screen.** Path, h1, goal, primary button — in that order; at 390 × 844
all of them are visible without scrolling. Facts (film, what is needed, what comes
before) are a name — value list: from 1280 px in the margin, below it under the lead.

**Lesson contents.** All steps and “Self-check” are in the list; the reading time is
the last line. From 1280 px the contents stay fixed in the margin, 232 px, offset
48 px. Below 1280 px they open by the Contents button in the strip as a pop-up
(`popover`) and are available without JavaScript. The current section is marked by
600 and a 3 px line, `aria-current="location"`. The current item is always visible;
if the list scrolls inside at 1440 × 900, the current item stays in view.

**Step.** A 32 px circle with the number and the title on one line, then “Why”, a
diagram, actions, “Result”. “If this is your first time” and similar rows are a 44 px
disclosure row with an arrow, no frame.

**Diagram and film.** Sizes, places and the phone look are in
[DESIGN-MEDIA.md](DESIGN-MEDIA.md).

**Course map.** The group name is in the margin, the steps are in a column: circle,
title, what you get; the film length or “No video” and what you need are under them, from
1280 px on the right. A line joins the circles. A passed step has a check mark, the
lesson opened last has a ring and the line “You stopped here”. The steps are listed on
the page once. “How to use the map” with the legend of signs, the maturity levels, the
acceptance diagram and the installation warning are folded rows; a link to a folded
block opens it.

**Movement.** A change of colour and an arrow turn take 160 ms, `ease-out`. A step
appearing on scroll shifts no more than 8 px. With `prefers-reduced-motion: reduce`
there is no movement.

## Shared background and special pages

The catalog, the reference pages, the environment page, the course guides, the
calculator and the public team maps use `atmosphere.css`: static contour lines and a
tint of the section. Analysis is green, environment is amber, teams are plum,
reference is blue. The grid of the learning path stays part of the structure, not a
background picture. `site-nav.css` sets the base colours; the local palettes
guide/env/reference refer to these variables. Navigation, the skip link and the anchor
offsets are defined there too. The radius of a card or a panel depends on its role;
unity does not require one shape for a table, a button and a large panel.

Presentations keep their own surfaces, sizes and controls. The maturity map keeps its
inline SVG, favicon and current CSP. The site contains both atmosphere files
(`atmosphere.css` and `atmosphere-contours.svg`); a check of their presence does not
depend on the list of the builder. The external and inline contour lines have the
same colour, width and mask.

## Verification

`npm test`, then in a browser at 1440, 1024 and 390 px and in Hebrew:

- one filled button, no frame inside a frame, no horizontal page scroll;
- the lesson first screen at 390 × 844 shows the h1, goal and primary button;
- Tab goes through “Skip to main content”, the menu, the strip and the buttons; the
  outline is visible everywhere;
- font sizes, radii and the shadow come only from this file;
- sizes and thresholds are only 9 type sizes, radii 4, 8, 12 and 999 px, one shadow
  and 4 width thresholds (480, 760, 1024, 1280);
- the sample wiki export (`guides/examples/legacy-calculator/confluence-page.html`) keeps
  the sizes of the page it imitates and is not counted;
- with `prefers-reduced-motion` nothing moves.
