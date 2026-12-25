/*
 * One player script serves every language of the site, so its few labels are chosen by the page
 * language here and not by a translated copy of the script.
 */
const COPY = {
  en: {
    lessonHeading: 'Lesson video',
    stepHeading: 'Video for this step',
    trackLabel: 'English',
    chaptersLabel: 'Video chapters',
    step: 'Step',
    part: 'Part',
    watchStep: 'Watch step',
    watchStepLabel: (step: number, title: string) => `Watch step ${step} in the video, ${title}`,
    replayStep: 'Replay step',
    replayStepLabel: (step: number) => `Replay step ${step} in the video`,
    defaultAria: 'Lesson video: Markdown, Git, and GitLab from scratch',
  },
  he: {
    lessonHeading: 'סרטון השיעור',
    stepHeading: 'סרטון לצעד הזה',
    trackLabel: 'עברית',
    chaptersLabel: 'פרקי הסרטון',
    step: 'צעד',
    part: 'חלק',
    watchStep: 'צפייה בצעד',
    watchStepLabel: (step: number, title: string) => `צפייה בצעד ${step} בסרטון, ${title}`,
    replayStep: 'צפייה חוזרת בצעד',
    replayStepLabel: (step: number) => `צפייה חוזרת בצעד ${step} בסרטון`,
    defaultAria: 'סרטון השיעור',
  },
  ru: {
    lessonHeading: 'Видео к уроку',
    stepHeading: 'Ролик к шагу',
    trackLabel: 'Русский',
    chaptersLabel: 'Главы видео',
    step: 'Шаг',
    part: 'Часть',
    watchStep: 'Смотреть шаг',
    watchStepLabel: (step: number, title: string) => `Смотреть шаг ${step} в видео, ${title}`,
    replayStep: 'Повторить шаг',
    replayStepLabel: (step: number) => `Повторить шаг ${step} в видео`,
    defaultAria: 'Видео к уроку: Markdown, Git и GitLab с нуля',
  },
} as const;

export type PlayerLocale = keyof typeof COPY;

export const playerLocale = (): PlayerLocale => {
  const lang = document.documentElement?.lang.toLowerCase() ?? '';
  if (lang === 'he') return 'he';
  return lang.startsWith('en') ? 'en' : 'ru';
};

export const playerCopy = (locale: PlayerLocale = playerLocale()): (typeof COPY)[PlayerLocale] =>
  COPY[locale];
