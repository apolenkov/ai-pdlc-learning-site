import { EXAMPLE_MARKDOWN, PUBLIC_GUIDE_BINARY_ASSETS } from '../guides/guide-content.ts';
import { pageOutputPaths } from '../site/build/pages/pages-route-manifest.ts';
import { examplePagePath } from '../site/pages/examples/example-pages.ts';

/** Every page of the course that has an English and a Russian address. */
export const PUBLIC_COURSE_PAGES: readonly string[] = [
  ...pageOutputPaths,
  ...EXAMPLE_MARKDOWN.map((path) => `guides/${examplePagePath(path)}`),
  ...PUBLIC_GUIDE_BINARY_ASSETS.filter((path) =>
    path.endsWith('examples/legacy-calculator/confluence-page.html'),
  ).map((path) => `guides/${path}`),
];
