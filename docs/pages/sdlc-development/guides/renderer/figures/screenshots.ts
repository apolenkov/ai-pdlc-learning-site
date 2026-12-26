import type {
  LearnerScreenshot,
  LearnerStep,
  ScreenshotMarker,
} from '../../../../../../scripts/learner-guide-types.ts';
import { escapeHtml } from '../common.ts';

const renderMarkers = (markers: ScreenshotMarker[] = []) =>
  markers
    .map(
      (marker) =>
        `<span class="screenshot-marker" style="--marker-left:${marker.left}%;--marker-top:${marker.top}%;--marker-width:${marker.width}%;--marker-height:${marker.height}%" aria-hidden="true"><span>${escapeHtml(marker.label)}</span></span>`,
    )
    .join('');

// Narrow shots put the caption beside the image on wide screens (R-2), like .resource-shot on the site.
const NARROW_SHOT_WIDTH = 720;
const FULL_WIDTH_LIMIT = 1200;
const PERCENT = 100;

const cropStyle = (screenshot: LearnerScreenshot): string => {
  const { crop } = screenshot;
  return crop
    ? ` class="shot-crop" style="aspect-ratio:${crop.width}/${crop.height};--image-width:${(PERCENT * screenshot.width) / crop.width}%;--image-left:${(-PERCENT * crop.x) / crop.width}%;--image-top:${(-PERCENT * crop.y) / crop.height}%"`
    : '';
};

const imageTag = (screenshot: LearnerScreenshot, loading: 'lazy' | 'eager'): string => {
  const previews = screenshot.crop ? undefined : screenshot.previews;
  const set = previews?.length
    ? ` srcset="${previews.map(({ src, width }) => `${src} ${width}w`).join(', ')}" sizes="(max-width: 1280px) 100vw, ${FULL_WIDTH_LIMIT}px"`
    : '';
  return `<img src="${previews?.at(-1)?.src ?? screenshot.src}"${set} width="${screenshot.width}" height="${screenshot.height}" alt="${screenshot.alt}" loading="${loading}" decoding="async">`;
};

const leadStyle = (screenshot: LearnerScreenshot): string => {
  const { crop } = screenshot;
  const width = crop ? crop.width + 2 : Math.min(screenshot.width, FULL_WIDTH_LIMIT);
  return ` style="--shot-w:${width}px"`;
};

interface ShotView {
  loading: 'lazy' | 'eager';
  lead: boolean;
  index: number;
}

const renderScreenshot = (
  screenshot: LearnerScreenshot,
  stepNo: number,
  view: ShotView,
): string => {
  const { loading, lead, index } = view;
  const narrow = screenshot.width <= NARROW_SHOT_WIDTH;
  const classes = `step-reference${lead ? ' step-reference--lead' : ''}${narrow ? ' step-reference--narrow' : ''}`;
  return `<figure class="${classes}"${lead ? leadStyle(screenshot) : ''}><div class="step-reference__image"><a href="${screenshot.src}"${cropStyle(screenshot)} aria-label="Open full-size screenshot · step ${stepNo}${index ? `, screenshot ${index + 1}` : ''}">${imageTag(screenshot, loading)}</a>${renderMarkers(screenshot.markers)}</div><figcaption>${screenshot.caption}</figcaption></figure>`;
};

export const renderEvidence = (
  item: LearnerStep,
  stepNo: number,
): { lead: string; more: string } => {
  const [first, ...rest] = item.screenshots ?? [];
  return {
    lead: first ? renderScreenshot(first, stepNo, { loading: 'lazy', lead: true, index: 0 }) : '',
    more: rest.length
      ? `<details class="step-screenshots"><summary>More screenshots for this step</summary><div class="step-screenshot-grid">${rest
          .map((shot, i) =>
            renderScreenshot(shot, stepNo, { loading: 'lazy', lead: false, index: i + 1 }),
          )
          .join('')}</div></details>`
      : '',
  };
};
