import { clock, label, lead } from './player-common.ts';
import { playerCopy, type PlayerLocale, playerLocale } from './player-copy.ts';
import type { Chapter, PlayerElements } from './player-types.ts';

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const renderSubtitleTracks = (options: DOMStringMap, locale: PlayerLocale, base: URL): string => {
  const files = { ru: options.vttRu, en: options.vttEn, he: options.vttHe };
  const languages: PlayerLocale[] =
    files.ru && files.en && files.he ? (['ru', 'en', 'he'] as const) : [locale];
  return languages
    .map(
      (language) =>
        `<track kind="subtitles" srclang="${language}" label="${playerCopy(language).trackLabel}" src="${new URL(files[language] ?? options.vtt ?? 'block-0a.vtt', base).href}"${language === locale ? ' default' : ''}>`,
    )
    .join('');
};

/** A slot player is one level below the heading it follows (H3 under a section title, H4 under a step title), never deeper than H6. */
const MAX_HEADING_LEVEL = 6;

const slotHeadingLevel = (slot: HTMLElement): number => {
  const above = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(
    (heading) => heading.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  return Math.min(Number(above.at(-1)?.tagName.slice(1) ?? 1) + 1, MAX_HEADING_LEVEL);
};

export interface VideoPlacement {
  slot: HTMLElement | null;
  base: URL;
  stepMode: boolean;
}

export const createVideoSection = (
  data: HTMLElement,
  chapters: Chapter[],
  placement: VideoPlacement,
): PlayerElements => {
  const { slot, base, stepMode } = placement;
  const suffix = data.dataset.id ? `-${data.dataset.id}` : '';
  const options = data.dataset;
  const locale = playerLocale();
  const copy = playerCopy(locale);
  const chapterLabel = (chapter: Chapter): string => escapeHtml(label(chapter, stepMode));
  const aria = escapeHtml(options.aria ?? copy.defaultAria);
  const section = document.createElement('section');
  section.className = `card card--wide lesson-video${slot ? ' lesson-video--step' : ''}`;
  section.id = `lesson-video${suffix}`;
  section.hidden = true;
  section.setAttribute('aria-labelledby', `lesson-video-title${suffix}`);
  const level = slot ? slotHeadingLevel(slot) : 2;
  section.innerHTML = `${slot ? `<h${level} id="lesson-video-title${suffix}">${copy.stepHeading}</h${level}>` : `<details class="lesson-video__disclosure"><summary id="lesson-video-title">${copy.lessonHeading}</summary>`}
    <div class="lesson-video__layout">
      <div class="lesson-video__stage">
        <div class="lesson-video__frame">
        <video controls preload="metadata" playsinline${options.poster ? ` poster="${new URL(options.poster, base).href}"` : ''} aria-label="${aria}" aria-keyshortcuts="n p c" tabindex="0" dir="${locale === 'he' ? 'rtl' : 'ltr'}">
          ${renderSubtitleTracks(options, locale, base)}
        </video>
        </div>
      </div>
      <nav class="lesson-video__chapters" aria-label="${slot ? `${copy.chaptersLabel}: ${aria}` : copy.chaptersLabel}"><ol>${chapters
        .map(
          (chapter, index) =>
            `<li><button type="button" data-chapter="${index}"><span class="lesson-video__time">${clock(lead(chapter))}</span><span>${chapterLabel(chapter)}</span></button></li>`,
        )
        .join('')}</ol></nav>
    </div>${slot ? '' : '</details>'}`;
  // A course overview is not a step film: the builder may pass its own heading for a slot player.
  const heading = slot ? section.querySelector<HTMLHeadingElement>(`h${level}`) : null;
  if (heading) heading.textContent = options.playerTitle ?? copy.stepHeading;
  const credit = document.querySelector<HTMLTemplateElement>(
    `#guide-video-credit${suffix}`,
  )?.content;
  if (credit) {
    const stage = section.querySelector('.lesson-video__stage');
    if (!stage) throw new Error('Lesson video markup is incomplete: no stage.');
    stage.append(credit);
  }
  const video = section.querySelector('video');
  if (!video) throw new Error('Lesson video markup is incomplete: no <video>.');
  const buttons = [...section.querySelectorAll<HTMLButtonElement>('button[data-chapter]')];
  const disclosure = section.querySelector<HTMLDetailsElement>('.lesson-video__disclosure');
  return { section, video, buttons, disclosure };
};
