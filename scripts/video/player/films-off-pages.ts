/**
 * Films that stay in the repository but are not on the site: their pictures and voice show the menu and
 * the landing as they were. The build leaves out the player, the tracks and the length of a listed film.
 * To bring a film back, take its line out. `FILMS_ON_PAGES=all` shows every film in a local build and
 * keeps the players of the listed films under test.
 */
export const FILMS_OFF_PAGES: readonly string[] = [
  'video/landing-route/video-manifest.json',
  'video/block-map/video-manifest.json',
];

export const isOnPages = ({ manifest }: { readonly manifest: string }): boolean =>
  process.env.FILMS_ON_PAGES === 'all' || !FILMS_OFF_PAGES.includes(manifest);
