import { planLearningSite } from '../build-learning-pages.ts';

/** The text files of the planned site by their path, without a build on the disk. */
export const plannedPages = async (): Promise<ReadonlyMap<string, string>> =>
  new Map(
    (await planLearningSite()).flatMap((entry): [string, string][] =>
      'content' in entry ? [[entry.path, entry.content]] : [],
    ),
  );
