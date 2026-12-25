import { basename } from 'node:path';

import { CAPTION_LANGUAGES, type CaptionFiles } from '../../captions/delivery/caption-delivery.ts';
import type { VideoManifest } from '../../release/video-manifest.ts';
import { creditTemplate } from './guide-video-credit.ts';
import { guideVideoOverlay } from './guide-video-overlay.ts';
import type { VideoSpec } from './guide-video-spec.ts';

export interface PlayerDataInput {
  spec: VideoSpec;
  manifest: VideoManifest;
  video: VideoManifest;
  tracks: { vtt: string; chapters: string };
  chaptersBytes: Buffer;
  hasPoster: boolean;
  assetBase?: string | undefined;
  captions?: CaptionFiles | undefined;
}

const escapeAttribute = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');

const captionAttrs = (captions: CaptionFiles | undefined): [string, string][] =>
  captions === undefined ? [] : CAPTION_LANGUAGES.map((lang) => [`vtt-${lang}`, captions[lang]]);

// An attribute with an empty value would only add noise for the player: absent and empty are the same here.
const optionalAttr = (name: string, value: string | undefined): [string, string][] =>
  value ? [[name, value]] : [];

const extraAttrs = (extra: VideoSpec['extra']): [string, string][] =>
  extra === undefined
    ? []
    : [
        ['slot', extra.anchor],
        ['id', extra.id],
        ['goal', extra.goal],
      ];

/** The data attributes of the player script tag; an attribute without its value is simply absent. */
const dataAttrs = (
  spec: VideoSpec,
  video: VideoManifest,
  view: PlayerDataInput,
): [string, string][] => [
  ['file', video.file],
  ...optionalAttr('asset-base', view.assetBase),
  ['vtt', basename(view.tracks.vtt)],
  ...captionAttrs(view.captions),
  ['aria', spec.aria],
  ['steps', spec.steps ? '1' : '0'],
  ...optionalAttr('player-title', spec.playerTitle),
  ...optionalAttr('poster', view.hasPoster ? basename(spec.poster) : undefined),
  ...extraAttrs(spec.extra),
];

export const playerData = (input: PlayerDataInput): string => {
  const { spec, manifest, video, chaptersBytes } = input;
  const extra = spec.extra;
  const suffix = extra ? `-${extra.id}` : '';
  const attrs = dataAttrs(spec, video, input)
    .map(([name, value]) => `data-${name}="${escapeAttribute(value)}"`)
    .join(' ');
  const chapters = JSON.stringify(JSON.parse(chaptersBytes.toString('utf8'))).replaceAll(
    '<',
    '\\u003c',
  );
  return `${guideVideoOverlay(spec.page, extra?.id)}${creditTemplate(suffix, video.audio ?? manifest.audio)}<script type="application/json" id="guide-video-chapters${suffix}" ${attrs}>${chapters}</script>`;
};
