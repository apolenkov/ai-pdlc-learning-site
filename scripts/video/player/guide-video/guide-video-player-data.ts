import { basename } from 'node:path';

import { CAPTION_LANGUAGES, type CaptionFiles } from '../../captions/delivery/caption-delivery.ts';
import type { VideoManifest } from '../../release/video-manifest.ts';
import { creditTemplate } from './guide-video-credit.ts';
import { guideVideoOverlay } from './guide-video-overlay.ts';
import type { VideoSpec } from './guide-video-spec.ts';

const escapeAttribute = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

export const playerData = (
  spec: VideoSpec,
  manifest: VideoManifest,
  video: VideoManifest,
  tracks: { vtt: string; chapters: string },
  chaptersBytes: Buffer,
  hasPoster: boolean,
  assetBase?: string,
  captions?: CaptionFiles,
): string => {
  const extra = spec.extra;
  const suffix = extra ? `-${extra.id}` : '';
  const attrs = [
    ['file', video.file],
    ...(assetBase ? [['asset-base', assetBase]] : []),
    ['vtt', basename(tracks.vtt)],
    ...(captions ? CAPTION_LANGUAGES.map((lang) => [`vtt-${lang}`, captions[lang]]) : []),
    ['aria', spec.aria],
    ['steps', spec.steps ? '1' : '0'],
    ...(spec.playerTitle ? [['player-title', spec.playerTitle]] : []),
    ...(hasPoster ? [['poster', basename(spec.poster)]] : []),
    ...(extra
      ? [
          ['slot', extra.anchor],
          ['id', extra.id],
          ['goal', extra.goal],
        ]
      : []),
  ]
    .map(([name, value]) => `data-${name}="${escapeAttribute(value!)}"`)
    .join(' ');
  const chapters = JSON.stringify(JSON.parse(chaptersBytes.toString('utf8'))).replaceAll(
    '<',
    '\\u003c',
  );
  return `${guideVideoOverlay(spec.page, extra?.id)}${creditTemplate(suffix, video.audio ?? manifest.audio)}<script type="application/json" id="guide-video-chapters${suffix}" ${attrs}>${chapters}</script>`;
};
