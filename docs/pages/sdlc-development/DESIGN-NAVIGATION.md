# Navigation of the course pages

Complements [DESIGN.md](DESIGN.md): colours, sizes and radii are set there.

## Menu

Sticks to the top from 1024 px across the full width, a 1 px line below, no frame and
no shadow. Below 1024 px the menu scrolls away and only the 48 px route strip sticks.
Items 14/20, 600, gap 24 px. The current item uses text colour and a 3 px underline,
`aria-current`. On a phone the visible items are Map, Menu and the language code
RU/EN/HE; the full word of the language control stays in its accessible name.
Everything else is inside Menu as 48 px rows. The menu is 56 px on a phone and 64 px
from 760 px.

## Stages list

The Stages button opens a pop-up with the preparation and the seven stages. A stage is
one row: the number, the name, how many steps are inside and the same two links, Learning
and Maturity level. The count is a digit in every language; 6a and 6b are one step. The
preparation has one link, to its own page. The row of the current stage has a dark sign and a light green
surface, the current part has a 3 px underline. On a phone Menu shows the same list in
the page, the two links under the name. It is a list of links, not an application
menu: no `role="menu"`. The stages, their order and addresses come from one file,
`scripts/site/navigation/course-map/course-stages.ts`; the landing, the maturity pages and the
path read it too.

## Part switch

Two links in one frame above the title of every page of a stage: Learning and Maturity
level, the current one with a 3 px underline. It is the only link between the two
parts: the texts of both have none. If both do not fit on one line in whole words, they stand one under the other.
A lesson inside a course hides the switch on a phone.

## Path

Map, the stage, then the lesson. A maturity map is “Maturity level: <stage>” right after
Map: the switch is the only link to the learning. The page of a stage ends with the
stage.

## Route strip

Under the menu, sticks. It shows one part of the course: the four lessons of the
preparation or the steps of the stage, never both. The sign is a circle of 28 px: ahead — a frame, current — a
dark fill, passed — light green, passed self-check — also a check mark. From 1280 px
the name of the part and the status in two lines are visible; from 1024 px the name of
the part and the Contents button; up to 1023 px the current sign, the title, two
arrows and the Contents button. The strip is 48 px wide everywhere; its status is two
lines of 18 px, the second “N of 4 completed”, counted in this part. Below 1024 px the signs are hidden;
the step and the arrows remain. A page with a list of lessons has no strip: its steps are
on the screen already.
