/**
 * Cue duration exceptions: frozen baseline from report 607. Tracks built by the generator keep
 * each cue within the 1.0–7.0 s tolerance; a cue shorter than 0.7 s is always an error (flicker),
 * even for a number in this list. Committed cues outside tolerance are listed here by number, each
 * with its own reason: short heading intros and long narrator phrases without a pause. The test
 * checks the list against the tracks: an exception without a violating cue (stale) fails the run,
 * as does a cue outside tolerance without an entry, so a new entry cannot loosen the threshold.
 */

/** Track cue numbers → reason why the cue is outside the 1.0–7.0 s tolerance. */
export type DurationReasons = Readonly<Record<number, string>>;

export const DURATION_EXCEPTIONS: Record<
  string,
  { short: DurationReasons; long: DurationReasons }
> = {
  'video/block-delivery/block-delivery.vtt': {
    short: {
      2: 'короткая голова-анонс «Вы узнаете,»: перечисление идёт в следующей реплике (0,83 с)',
    },
    long: {},
  },
  'video/block-team/block-team.vtt': {
    short: {
      2: 'короткая голова-анонс «Вы узнаете,»: перечисление идёт в следующей реплике (0,90 с)',
    },
    long: {},
  },
  'video/intent-overview/intent-overview.vtt': {
    short: { 3: 'короткая голова-заголовок «Шаги курса:» перед перечислением (0,85 с)' },
    long: {},
  },
};
