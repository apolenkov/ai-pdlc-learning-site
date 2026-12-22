# Diagrams and films on course pages

Complements [DESIGN.md](DESIGN.md): colours, sizes and radii are set there.

## Diagram

Across the whole wide column. A row of three to five blocks is an HTML list with the
diagram name and description in `aria-label`: on a wide screen a line with dots, on a
phone a column. A complex diagram stays an SVG: text 14 units at a width of 1200, the
picture is not narrower than 1040 px; below it scrolls inside its own area with focus
from the keyboard.

In Hebrew the SVG and its scroll area keep `direction: ltr`, otherwise labels leave
their blocks. A Hebrew line is pressed to the right edge of the block:
`text-anchor="end"`, `x` is the right edge minus the same field as on the left; the
line itself is wrapped in U+2067 and U+2069 so that the number and the dot do not
move away.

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
- On the map — in “How to use the map”, before the rows.
- At 390 px the video is 358 × 201, the chapters are under it.
- Without a film, in its place is one line 16/26 `--course-ink-muted`, with no frame
  and no empty window: “The film is being updated. The same is told in the text
  below.”
