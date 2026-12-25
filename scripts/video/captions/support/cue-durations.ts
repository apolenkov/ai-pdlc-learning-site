const TIME = /(\d{2}):(\d{2}):(\d{2})\.(\d{3}) --> (\d{2}):(\d{2}):(\d{2})\.(\d{3})/u;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_MINUTE = 60;
const MS_PER_SECOND = 1000;

/** Track cues: time and duration in seconds. */
export const cuesOf = (track: string): { cue: number; duration: number }[] =>
  track
    .split('\n')
    .flatMap((line) => {
      const found = TIME.exec(line);
      if (found === null) return [];
      const start =
        Number(found[1]) * SECONDS_PER_HOUR +
        Number(found[2]) * SECONDS_PER_MINUTE +
        Number(found[3]) +
        Number(found[4]) / MS_PER_SECOND;
      const end =
        Number(found[5]) * SECONDS_PER_HOUR +
        Number(found[6]) * SECONDS_PER_MINUTE +
        Number(found[7]) +
        Number(found[8]) / MS_PER_SECOND;
      return [{ cue: 0, duration: end - start }];
    })
    .map((cue, index) => ({ ...cue, cue: index + 1 }));
