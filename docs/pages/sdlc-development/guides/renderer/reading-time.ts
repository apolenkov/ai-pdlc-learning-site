const FOLDED_OR_DRAWN = /<(details|svg|pre)\b[\s\S]*?<\/\1>/gu;
const WORDS_A_MINUTE = 180;
const STEP_MINUTES = 5;

/**
 * The line that tells how long the open text of a lesson takes to read: folded help, drawings and
 * code are left out. Rounded to five minutes, as a reader's pace is only a guess.
 */
export const readingTime = (html: string): string => {
  const words = html
    .replace(FOLDED_OR_DRAWN, ' ')
    .replace(/<[^>]*>/gu, ' ')
    .split(/\s+/u)
    .filter(Boolean).length;
  const steps = Math.round(words / WORDS_A_MINUTE / STEP_MINUTES);
  const minutes = Math.max(1, steps) * STEP_MINUTES;
  // The number stands apart, so that each language has one pair of phrases for all lessons.
  return `<p class="lesson-time">Reading takes about <span>${minutes}</span> min; practice takes extra.</p>`;
};
