// The path of an example page goes through the lesson that leads to it. The lesson already carries its
// path, translated: the example takes it, with the lesson as a link and its own title at the end.
import { posix } from 'node:path';

const CRUMBS = /<nav class="site-crumbs"[\s\S]*?<\/nav>/u;
const CURRENT = /<li aria-current="page">([^<]*)<\/li>/u;
const PAGE_SHELL = /<div class="(?:page-)?shell">/u;

/** An example belongs to its lesson: its one link and its path lead back there. */
export const isExample = (page: string): boolean => /^(?:guides\/)?examples\//u.test(page);

/** A link of the lesson as the example writes it; both paths are of pages of one language. */
const fromExample = (href: string, lesson: string, example: string): string => {
  const target = new URL(href, `https://site.example/${lesson}`);
  const path = target.pathname.endsWith('/') ? `${target.pathname}index.html` : target.pathname;
  return posix.relative(posix.dirname(`/${example}`), path) + target.hash;
};

const titleOf = (html: string): string =>
  (/<title>([^<]*)<\/title>/u.exec(html)?.[1] ?? '').split(' · ')[0] ?? '';

/** Put the path of the lesson and the title of the example above an example page that has a shell. */
const addExampleCrumbs = (
  html: string,
  example: string,
  lesson: Readonly<{ path: string; content: string }>,
): string => {
  const crumbs = CRUMBS.exec(lesson.content)?.[0];
  if (crumbs === undefined) throw new Error(`${lesson.path}: the lesson has no path to give`);
  const own = crumbs
    .replace(
      /href="([^"]*)"/gu,
      (_whole, href: string) => `href="${fromExample(href, lesson.path, example)}"`,
    )
    .replace(CURRENT, (_whole, label: string) => {
      const back = fromExample(posix.basename(lesson.path), lesson.path, example);
      return `<li><a href="${back}">${label}</a></li><li aria-current="page">${titleOf(html)}</li>`;
    });
  return html.replace(PAGE_SHELL, (shell) => shell + own);
};

/** The page of an example in a list of built pages, with the path of its lesson in the same language. */
export const withLessonPath = (
  pages: readonly Readonly<{ path: string; content?: string }>[],
  content: string,
  { path, page, lesson }: Readonly<{ path: string; page: string; lesson: string | undefined }>,
): string => {
  if (!isExample(page) || lesson === undefined) return content;
  const lessonPath = `${path.slice(0, -page.length)}guides/${lesson}`;
  const found = pages.find((item) => item.path === lessonPath)?.content;
  if (found === undefined) throw new Error(`Missing lesson page: ${lessonPath}`);
  return addExampleCrumbs(content, path, { path: lessonPath, content: found });
};
