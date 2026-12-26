/**
 * Lesson videos are assets of one GitHub release, named by content: <first 12 hex of sha256>-<file>.
 * The path is the pre-rename repository: the pages build and CI download the films before the rename,
 * and GitHub redirects the old repository path after it.
 */
export const MEDIA_RELEASE =
  'https://github.com/apolenkov/ai-pdlc-learning/releases/download/media-v1';
export const mediaUrl = (file: string, sha256: string): string =>
  `${MEDIA_RELEASE}/${sha256.slice(0, 12)}-${file}`;

/** Only a single asset name from the course release may come from a manifest. */
export const releaseAssetUrl = (value: string): string => {
  const name = value.slice(MEDIA_RELEASE.length + 1);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/u.test(name) || value !== `${MEDIA_RELEASE}/${name}`)
    throw new Error('Invalid release URL');
  return `${MEDIA_RELEASE}/${name}`;
};
