import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { guideContent } from '../../../../docs/pages/sdlc-development/guides/guide-stages.ts';
import routeSteps from '../../../../docs/pages/sdlc-development/guides/route-steps.json' with { type: 'json' };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
export const ROUTE_CHECKS = 'docs/pages/sdlc-development/guides/route-checks.json';
export const METAREPOSITORY_CHECK = 'docs/pages/sdlc-development/guides/metarepository/02-check.md';
const CHECK_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;

const parseMarkdownChecks = (markdown: string, source: string): string[] => {
  const block = /<ul class="check">([\s\S]*?)<\/ul>/u.exec(markdown)?.[1];
  if (block === undefined) throw new Error(`${source}: no check list`);
  const items = [...block.matchAll(/<li\b([^>]*)>([\s\S]*?)<\/li>/gu)];
  if (items.length === 0) throw new Error(`${source}: empty check list`);
  return items.map(([, attributes]) => {
    const id = /\sdata-check="([^"]+)"/u.exec(attributes ?? '')?.[1];
    if (id === undefined) throw new Error(`${source}: check item without data-check`);
    return id;
  });
};

const assertCheckNames = (lesson: string, ids: readonly string[]): void => {
  if (ids.length === 0) throw new Error(`${lesson}: no self-check items`);
  const seen = new Set<string>();
  for (const id of ids) {
    if (!CHECK_NAME.test(id))
      throw new Error(`${lesson}: invalid check name ${JSON.stringify(id)}`);
    if (seen.has(id)) throw new Error(`${lesson}: duplicate check name ${id}`);
    seen.add(id);
  }
};

/** All check names by lesson, in route order: the map and the strip need names without lesson texts. */
export const renderRouteChecks = async (root: string = ROOT): Promise<string> => {
  const markdown = await readFile(resolve(root, METAREPOSITORY_CHECK), 'utf8');
  const byLesson = new Map<string, string[]>(
    Object.entries(guideContent.stages).map(([id, guide]) => [
      id,
      guide.check.map(({ id: check }) => check),
    ]),
  );
  byLesson.set('metarepo', parseMarkdownChecks(markdown, METAREPOSITORY_CHECK));
  const result: Record<string, string[]> = {};
  for (const step of routeSteps) {
    const ids = byLesson.get(step.id);
    if (ids === undefined) throw new Error(`${step.id}: no self-check list for the route lesson`);
    assertCheckNames(step.id, ids);
    result[step.id] = ids;
  }
  if (byLesson.size !== routeSteps.length)
    throw new Error('route-checks: every guide with checks must be a route step');
  return `${JSON.stringify(result, null, 2)}\n`;
};

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--write')) {
  await writeFile(resolve(ROOT, ROUTE_CHECKS), await renderRouteChecks());
}
