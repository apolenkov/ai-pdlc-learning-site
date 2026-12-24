import { resolve } from 'node:path';

import {
  LEGACY_LOCALE,
  PRIMARY_LOCALE,
  VIDEO_LOCALES,
  type VideoLocale,
} from '../../i18n/bilingual/bilingual-locales.ts';
import { importRussianEdition } from '../../i18n/edition/hooks.ts';
import { addHebrewMedia } from '../../i18n/hebrew/videos.ts';
import { addCourseFilmEditions } from '../../video/course-film/course-film-pages.ts';
import { dropReplacedFilms } from '../../video/course-film/replaced-films.ts';
import * as guideVideo from '../../video/player/guide-video/guide-video.ts';
import * as landingVideo from '../../video/player/landing/landing-video.ts';
import { courseNavigationRow } from '../navigation/site-navigation-contract.ts';

const { LANDING_VIDEO } = landingVideo;

/** The player text comes from the code, so the Russian pages take the code of the Russian edition. */
const videoCode = async (locale: VideoLocale) => {
  if (locale === 'en') return { ...guideVideo, ...landingVideo };
  const player = new URL('../../video/player/', import.meta.url);
  return {
    ...(await importRussianEdition<typeof guideVideo>(
      new URL('guide-video/guide-video.ts', player).href,
    )),
    ...(await importRussianEdition<typeof landingVideo>(
      new URL('landing/landing-video.ts', player).href,
    )),
  };
};

export async function buildLearningMedia(outputDir: string, root: string): Promise<void> {
  if (courseNavigationRow() === 'public') {
    for (const locale of VIDEO_LOCALES) {
      const localeOutput = resolve(outputDir, locale);
      const { addGuideVideos } = await videoCode(locale);
      const embedded = await addGuideVideos(localeOutput, undefined, root, locale, outputDir);
      process.stdout.write(`Lesson videos ${locale}: ${embedded.size} added\n`);
    }
    process.stdout.write(
      `Landing video EN root: ${(await landingVideo.addLandingVideo(outputDir, root, PRIMARY_LOCALE, outputDir)) ? `added to ${LANDING_VIDEO.page}` : 'block hidden'}\n`,
    );
    for (const locale of VIDEO_LOCALES) {
      const localeOutput = resolve(outputDir, locale);
      const { addLandingVideo } = await videoCode(locale);
      const added = await addLandingVideo(localeOutput, root, locale, outputDir);
      process.stdout.write(`Landing video ${locale}: ${added ? 'added' : 'block hidden'}\n`);
    }
    await addHebrewMedia(outputDir, root);
    if (guideVideo.pagesWithVideo()) {
      await addCourseFilmEditions(outputDir, root);
      await dropReplacedFilms(outputDir, root);
    }
  } else {
    const { addGuideVideos, addLandingVideo } = await videoCode(LEGACY_LOCALE);
    const embedded = await addGuideVideos(outputDir, undefined, root, LEGACY_LOCALE);
    process.stdout.write(`Lesson videos ru: ${embedded.size} added\n`);
    process.stdout.write(
      `Landing video: ${(await addLandingVideo(outputDir, root, LEGACY_LOCALE)) ? `added to ${LANDING_VIDEO.page}` : 'block hidden'}\n`,
    );
  }
}
