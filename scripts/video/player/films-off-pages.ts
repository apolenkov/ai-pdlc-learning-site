/**
 * Films that stay in the repository but are not on the site: they show the menu, the landing and the
 * pages of the stages in an earlier form, and a page of a stage starts with its lessons, not with a film.
 * The build leaves out the player, the tracks and the length of a listed film.
 * To bring a film back, take its line out. `FILMS_ON_PAGES=all` shows every film in a local build and
 * keeps the players of the listed films under test.
 */
export const FILMS_OFF_PAGES: readonly string[] = [
  'video/landing-route/video-manifest.json',
  'video/block-map/video-manifest.json',
  'video/intent-overview/video-manifest.json',
];

export const isOnPages = ({ manifest }: { readonly manifest: string }): boolean =>
  process.env.FILMS_ON_PAGES === 'all' || !FILMS_OFF_PAGES.includes(manifest);
