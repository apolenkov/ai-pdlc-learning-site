/**
 * Films that stay in the repository but are not on the site. All of them are listed while the lessons
 * change: the films show the menu, the landing and the lessons in an earlier form.
 * The build leaves out the player, the tracks and the length of a listed film.
 * To bring a film back, take its line out. `FILMS_ON_PAGES=all` shows every film in a local build and
 * keeps the players of the listed films under test.
 */
export const FILMS_OFF_PAGES: readonly string[] = [
  'video/landing-route/video-manifest.json',
  'video/block-map/video-manifest.json',
  'video/intent-overview/video-manifest.json',
  'video/block-0/video-manifest.json',
  'video/block-sdd/video-manifest.json',
  'video/block-p4/video-manifest.json',
  'video/block-r1/video-manifest.json',
  'video/block-r2/video-manifest.json',
  'video/block-r3/video-manifest.json',
  'video/block-r4/video-manifest.json',
  'video/block-r4new/video-manifest.json',
  'video/block-r4legacy/video-manifest.json',
  'video/block-team/video-manifest.json',
  'video/block-delivery/video-manifest.json',
  'video/block-i1/video-manifest.json',
  'video/block-i2/video-manifest.json',
  'video/block-i3/video-manifest.json',
  'video/block-i4/video-manifest.json',
  'video/block-dark-factory/video-manifest.json',
];

export const isOnPages = ({ manifest }: { readonly manifest: string }): boolean =>
  process.env.FILMS_ON_PAGES === 'all' || !FILMS_OFF_PAGES.includes(manifest);
