/*
 * Links to sections that left the course pages: each old anchor opens the place that tells the same now.
 * The page takes over before the reader sees it; a test checks that every address exists.
 */
const RULE = 's2-review.html#acceptance-rule';
const WHY_MARKDOWN = 'p1-zachem.html#why-markdown-git';
const INTENT = 'intent.html';
const WORKSHOP = 'd1-delivery.html';

const PREPARATION_ROWS: Readonly<Record<string, string>> = {
  'course-introduction-title': 'preparation.html',
  'map-П1': 'preparation.html#map-П1',
  'map-П2': 'preparation.html#map-П2',
  'map-П3': 'preparation.html#map-П3',
  'map-П4': 'preparation.html#map-П4',
  'map-П3+': 'p3-sdd.html#step-06',
};

/** By the file of the page; addresses are relative to it. */
export const MOVED_ANCHORS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  [INTENT]: {
    ...PREPARATION_ROWS,
    'acceptance-rule': 'i4-accept.html#step-04',
    'handoff-title': 'i4-accept.html#step-05',
    'route-outcome-title': 'i4-accept.html#lesson-check',
    'before-after-title': 'i1-effect.html',
    'levels-title': '../intent-maturity-map.html',
    'roles-title': '../roles.html',
  },
  'index.html': {
    ...PREPARATION_ROWS,
    'acceptance-rule': RULE,
    'acceptance-rule-title': RULE,
    'maturity-levels': '../analysis-maturity-map.html',
    'maturity-levels-title': '../analysis-maturity-map.html',
    'git-process-title': 'p2-git.html#git-process-title',
    'why-markdown-git': WHY_MARKDOWN,
    'comparison-title': WHY_MARKDOWN,
    'git-rationale-title': WHY_MARKDOWN,
    'intent-course': INTENT,
    'intent-course-title': INTENT,
    implementation: WORKSHOP,
    'route-outcome-title': WORKSHOP,
    'map-А1': 'a1-architecture.html',
    'map-Д1': WORKSHOP,
    'map-Т1': 't1-testing.html',
    'map-В1': 'r1-release.html',
    'map-Н1': 'o1-observation.html',
  },
  'intent-maturity-map.html': {
    'repo-title': 'guides/i4-accept.html#step-03',
    'route-title': 'guides/intent.html',
  },
};

/** The new address of an old link, or undefined when the page still has the anchor. */
export const movedAnchor = (pathname: string, anchor: string): string | undefined => {
  const file = pathname.slice(pathname.lastIndexOf('/') + 1);
  const page = MOVED_ANCHORS[file === '' ? 'index.html' : file];
  return page && Object.hasOwn(page, anchor) ? page[anchor] : undefined;
};
