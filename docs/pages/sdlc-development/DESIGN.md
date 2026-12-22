# Shared background and navigation

The catalog, the reference pages, the environment page, the course guides, the calculator and the
public team maps use `atmosphere.css`: static contour lines and a tint of the section. Analysis is
green, environment is amber, teams are plum, reference is blue.
The grid of the learning path stays a part of the structure, not a background picture.

`site-nav.css` sets the base colors; the local palettes guide/env/reference refer to these
variables. Navigation, the skip link and the anchor offsets are defined there too. The radius of a
card or a panel depends on its role; unity does not require one shape for a table, a button and a
large panel.

The presentations keep their own surfaces and controls. The maturity map keeps its inline SVG, its
favicon and the current CSP. The external and the inline contour lines have the same color, width
and mask. The site contains both atmosphere files; a check of their presence does not depend on the
list of the builder.

Check: `npm test`, then a browser check of the affected pages on desktop and mobile, of the jump to
the content from the keyboard and of the reduced motion mode.

## Theme

Light theme only: a dark theme is not supported. `:root` in `site-nav.css` and the protected pages
declare `color-scheme: light`, so that the browser does not change its own controls. Prose on course
pages is limited to about 70 characters per line; text is not smaller than 12 px; h1 has a tracking
no tighter than -.035em and a line-height no lower than 1.05 (tighter only for Display in the
presentation).
