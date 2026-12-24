# Diagrams and films on course pages

Complements [DESIGN.md](DESIGN.md): colours, sizes and radii are set there.

## Diagram

A picture from 1024 px, a list of cards below. Nothing scrolls sideways on a phone at
390 px, or at 360 px with text at 160 %. Only a screenshot is made larger by a tap.

A row of three to five blocks may be a plain HTML list with the diagram name and
description in `aria-label`: on a wide screen a line with dots, on a phone a column.

A complex diagram is an SVG across the whole wide column: text 14 units at a width of
1200, the picture is 1040 px wide or, in a column a little narrower, as wide as the column, but
not under 1000 px. It has a `<title>`, a `<desc>` and
`data-narrow`:

- `data-narrow="steps"` — an order: the cards stand in a column with an arrow
  between them;
- `data-narrow="cards"` — no order: the same column without arrows.

The build makes the list from the labels of the SVG (`scripts/guides/figures/figure-flow.ts`),
so no word is written twice and a translation is made once. The list is also the full
text of the picture for a screen reader.

- A card is a `<g>` with a `<rect>` and its `<text>`. The first line has the class
  `course-figure__title`, a file or a folder has `course-figure__file`.
- The order of the elements in the SVG is the reading order. The caption of an arrow
  stands before the card the arrow leads to.
- A sentence on two lines: the second `<text>` has `data-continues`.
- A turned label sits in a turned `<g>`; the `<text>` itself has no `transform`.
- A label or a `<figcaption>` does not say “on the left”, “below” or “the bottom row”: on a
  phone the place is different, and in Hebrew the side is the opposite one. A `<desc>` that
  names a side has the opposite side in its Hebrew translation.
- An arrow that goes back to an earlier card: its caption is a `<text>` with
  `data-returns` and the `id` of that card. The list shows “↑”, the caption and the name of
  the card. The caption stands right after the card the arrow leaves, so an answer is beside
  its question.
- A row that needs a `viewBox` wider than 1200 has the class `course-figure--long`: its small
  lines are 14 units, so that they are not smaller than in the other diagrams.
- A long name wraps in the list after “/” and “_”; the build puts the `<wbr>` itself.
  Digit groups of an amount are joined with `&nbsp;`.
- A card of the list: a 1 px line, radius 8, padding 12 and 16 px, title 16 px, lines
  14 px, gap 12 px. The result has `--course-green-soft`. A card that opens a panel is
  a button; a tap also scrolls the page to the open panel.

In Hebrew a diagram with `data-narrow` goes from right to left: the style mirrors the
picture and turns each label back. The coordinates are the same in every language. The build
keeps a path such as `.git/` from turning over (`scripts/i18n/hebrew/text/figure-paths.ts`); a
translation does not need its own marks for that.

## Film

A 16:9 video across the whole width of its column, radius 8, background
`--course-video-bg`, no frame; the poster is a frame of the film (`poster`), no
autoplay. From 1024 px the chapters are on the right: 1/3 of the width, not narrower
than 240 px, gap 24, scrolling inside; below 1024 px they are under the video, up to
288 px. A chapter is a button at least 44 px tall: timecode and title, the current one
on `--course-green-soft`, 600. The “Music and sound” caption is a disclosure row 14/20
under the video if the film has music.

- In a lesson — the “Lesson video” section after “What you will learn”, below the
  first screen: it does not move the goal or the button; the duration in the facts
  leads to it.
- A page with a list of lessons has no film and no film length.
- At 390 px the video is 358 × 201, the chapters are under it.
