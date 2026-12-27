import type { LearnerScreenshot } from '../../../../../../../scripts/learner-guide-types.ts';

export const planningDiscussionScreenshots = (
  alt: string,
  caption: string,
): LearnerScreenshot[] => [
  {
    src: 'assets/route-r4-kilo-grill-result-current.jpg',
    previews: [
      {
        src: 'assets/route-r4-kilo-grill-result-current-600.webp',
        width: 600,
      },
      {
        src: 'assets/route-r4-kilo-grill-result-current-1146.webp',
        width: 1146,
      },
    ],
    width: 1146,
    height: 603,
    alt,
    caption,
  },
];
