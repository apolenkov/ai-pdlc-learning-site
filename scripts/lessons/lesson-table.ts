import {
  checkLessonParts as checkArchitectureLesson,
  designFile,
} from './lesson-architecture-contract.ts';
import type { GuideShape } from './lesson-contract-common.ts';
import {
  checkLessonParts as checkObservationLesson,
  exampleQuestion as observationExampleQuestion,
  observationFile,
  taskQuestion as observationTaskQuestion,
} from './stage-observation/lesson-observation-contract.ts';
import {
  checkLessonParts as checkReleaseLesson,
  exampleQuestion as releaseExampleQuestion,
  releaseFile,
  taskQuestion as releaseTaskQuestion,
} from './stage-release/lesson-release-contract.ts';
import {
  checkLessonParts as checkTestingLesson,
  exampleQuestion as testingExampleQuestion,
  taskQuestion as testingTaskQuestion,
  verificationFile,
} from './stage-testing/lesson-testing-contract.ts';

const DELIVERY_LINK = 'd1-delivery.html';
const TESTING_LINK = 't1-testing.html';
const RELEASE_LINK = 'r1-release.html';
const OBSERVATION_LINK = 'o1-observation.html';

type LessonId = 'architecture' | 'testing' | 'release' | 'observation';

export interface LessonCase {
  id: LessonId;
  guideFile: string;
  resultFile: string;
  checkParts: (guide: GuideShape) => void;
  routeLabel: { ru: string; en: string; he: string };
  renderedPageFigure: boolean;
  figureNoScript: boolean;
  cyrillicScope: 'svg-and-tags' | 'tags' | 'visible';
  retiredNumber?: RegExp;
  blocks?: {
    ru: readonly [string, string];
    en: readonly [string, string];
    he: readonly [string, string];
  };
  strip: {
    prevHref: string;
    nextHref: string;
    dotHref: string;
    label: RegExp;
  };
  footer: {
    nextHref: string;
    nextText: RegExp;
    prevHref?: string;
  };
}

/** The four short lessons share their five-part frame, full blocks, route strip and navigation. */
export const LESSONS: readonly LessonCase[] = [
  {
    id: 'architecture',
    guideFile: 'guides/a1-architecture.html',
    resultFile: designFile,
    checkParts: checkArchitectureLesson,
    routeLabel: {
      ru: 'Разработка · Архитектура и дизайн',
      en: 'Development · Architecture and design',
      he: 'פיתוח · ארכיטקטורה ותכנון',
    },
    renderedPageFigure: false,
    figureNoScript: false,
    cyrillicScope: 'svg-and-tags',
    retiredNumber: /6в/u,
    strip: {
      prevHref: 's4-product.html',
      nextHref: DELIVERY_LINK,
      dotHref: 'a1-architecture.html',
      label: /title-text" tabindex="0">Архитектура и дизайн</u,
    },
    footer: {
      nextHref: DELIVERY_LINK,
      nextText: /^Разработка · Практика разработки по согласованным требованиям →$/u,
    },
  },
  {
    id: 'testing',
    guideFile: 'guides/t1-testing.html',
    resultFile: verificationFile,
    checkParts: checkTestingLesson,
    routeLabel: {
      ru: 'Проверка и выпуск · Тестирование и доказательства',
      en: 'Testing and release · Testing and evidence',
      he: 'בדיקות ושחרור · בדיקות והוכחות',
    },
    renderedPageFigure: true,
    figureNoScript: true,
    cyrillicScope: 'svg-and-tags',
    blocks: {
      ru: [testingExampleQuestion, testingTaskQuestion],
      en: [
        'Example question: which checks prove the amount boundaries',
        'Task question: what happens to the results',
      ],
      he: ['שאלת הדוגמה: אילו בדיקות מוכיחות', 'שאלת המשימה: מה קורה לתוצאות'],
    },
    strip: {
      prevHref: DELIVERY_LINK,
      nextHref: RELEASE_LINK,
      dotHref: TESTING_LINK,
      label: /Тестирование\s+· Тестирование и доказательства/u,
    },
    footer: {
      nextHref: RELEASE_LINK,
      nextText: /^Проверка и выпуск · Решение о выпуске →$/u,
    },
  },
  {
    id: 'release',
    guideFile: 'guides/r1-release.html',
    resultFile: releaseFile,
    checkParts: checkReleaseLesson,
    routeLabel: {
      ru: 'Проверка и выпуск · Решение о выпуске',
      en: 'Testing and release · Release decision',
      he: 'בדיקות ושחרור · החלטת שחרור',
    },
    renderedPageFigure: true,
    figureNoScript: true,
    cyrillicScope: 'visible',
    blocks: {
      ru: [releaseExampleQuestion, releaseTaskQuestion],
      en: [
        'Example question: which fields prove the release passed',
        'Task question: what to do if after release',
      ],
      he: ['שאלת הדוגמה: אילו שדות מוכיחים', 'שאלת המשימה: מה לעשות אם לאחר השחרור'],
    },
    strip: {
      prevHref: TESTING_LINK,
      nextHref: OBSERVATION_LINK,
      dotHref: RELEASE_LINK,
      label: /Выпуск\s+· Решение о выпуске/u,
    },
    footer: {
      nextHref: OBSERVATION_LINK,
      nextText: /^Проверка и выпуск · Наблюдение за результатом →$/u,
      prevHref: TESTING_LINK,
    },
  },
  {
    id: 'observation',
    guideFile: 'guides/o1-observation.html',
    resultFile: observationFile,
    checkParts: checkObservationLesson,
    routeLabel: {
      ru: 'Проверка и выпуск · Наблюдение за результатом',
      en: 'Testing and release · Observing the outcome',
      he: 'בדיקות ושחרור · ניטור התוצאה',
    },
    renderedPageFigure: true,
    figureNoScript: true,
    cyrillicScope: 'tags',
    blocks: {
      ru: [observationExampleQuestion, observationTaskQuestion],
      en: ['Example question:', 'Task question:'],
      he: ['שאלת הדוגמה:', 'שאלת המשימה:'],
    },
    strip: {
      nextHref: '../index.html#sdlc',
      prevHref: RELEASE_LINK,
      dotHref: OBSERVATION_LINK,
      label: /Наблюдение\s+· Наблюдение за результатом/u,
    },
    footer: {
      nextHref: '../index.html#sdlc',
      nextText: /^Карта этапов →$/u,
      prevHref: RELEASE_LINK,
    },
  },
];
