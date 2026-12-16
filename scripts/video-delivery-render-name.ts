// Web render names of the videos for scripts/video-delivery-manifests.ts.
// Course videos live in film/renders as `<video>-720p.mp4`; the explicit
// `webFile` field of the manifest sets the file name without rules. The script does not
// handle landing-* videos: their pins live in CD (`landing-video-manifest.json`).

/** What a video manifest can say about the web render name. */
export type WebRenderManifest = Readonly<{ webFile?: unknown }>;

/** Web render names in `film/renders/` in check order. */
export const webRenderCandidates = (
  film: string,
  manifest: WebRenderManifest = {},
): readonly string[] => {
  if (manifest.webFile !== undefined) {
    if (typeof manifest.webFile !== 'string' || manifest.webFile.length === 0)
      throw new Error(`${film}: invalid manifest webFile`);
    return [manifest.webFile];
  }
  return [`${film}-720p.mp4`];
};

/** First existing web render name; the error lists the names checked. */
export const pickWebRender = (
  film: string,
  manifest: WebRenderManifest,
  exists: (name: string) => boolean,
): string => {
  const candidates = webRenderCandidates(film, manifest);
  const found = candidates.find((name) => exists(name));
  if (found) return found;
  throw new Error(`${film}: нет web-рендера (${candidates.join(', ')})`);
};
