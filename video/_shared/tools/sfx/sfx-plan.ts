// Layout of a video's sound events: a pure function with no I/O so it can be tested.
export interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
}
/** Explicit event: time and pan are set by the mix author (v3.3+, video with music). */
export interface SfxEventConfig {
  kind: SfxKind;
  t: number;
  pan?: number;
  /** what caused the event — goes into the mix evidence table */
  note?: string;
  phraseStart?: number;
}
export interface SfxConfig {
  /** [scene number, phrase from the scene voiceover] — the highlight during which the tick sounds */
  hover?: [number, string][];
  /** seconds: exit from the poster, etc.; the tail (end − 2.3 s) is added automatically */
  sub?: number[];
  /**
   * Explicit event list. If set — the derived rules (swipe on change, hover, sub) are not applied.
   */
  events?: SfxEventConfig[];
}
/** scenes.json contains overlays that run over the following scene and add no timeline time. */
export interface SceneEntry {
  n?: number | string;
  duration: number;
  overlay?: boolean;
}
export interface SfxFileConfig {
  hover?: [number | string, string][];
  sub?: number[];
  events?: SfxEventConfig[];
}
export type SfxKind = 'swipe' | 'hover' | 'subdrop' | 'pop' | 'click' | 'keys';
export interface SfxEvent {
  kind: SfxKind;
  t: number;
  pan: number;
  /** for hover: the phrase start in the voiceover, the gate measures the offset from it */
  phraseStart?: number;
  /** what caused the event (explicit events only) */
  note?: string;
}

export const HOVER_DELAY = 0.2; // the tick is not on the first syllables: the phrase has already started
const TAIL_BEFORE_END = 2.3; // the subdrop on the tail covers the "dead air"
const SWIPE_LEAD = 0.18;

export function phraseStart(align: Alignment, phrase: string): number | null {
  const i = align.characters.join('').toLowerCase().indexOf(phrase.toLowerCase());
  return i < 0 ? null : (align.character_start_times_seconds[i] ?? null);
}

export function timelineScenes(scenes: SceneEntry[]): SceneEntry[] {
  return scenes.filter((scene) => !scene.overlay);
}

/** Resolve human scene ids after removing overlays; explicit events already use absolute time. */
export function hoverByScene(scenes: SceneEntry[], cfg: SfxFileConfig): SfxConfig {
  const timed = timelineScenes(scenes);
  return {
    ...(cfg.sub ? { sub: cfg.sub } : {}),
    ...(cfg.events ? { events: cfg.events } : {}),
    hover: (cfg.hover ?? []).map(([scene, phrase]) => {
      const index = timed.findIndex((entry) => String(entry.n) === String(scene));
      if (index < 0) throw new Error(`sfx: в scenes.json нет сцены «${scene}»`);
      return [index + 1, phrase];
    }),
  };
}

const at = <T>(rows: T[], i: number, what: string): T => {
  const value = rows[i];
  if (value === undefined) throw new Error(`sfx: нет ${what} ${i}`);
  return value;
};

/** Explicit events in one pass, sorted by time. */
const explicitEvents = (events: SfxEventConfig[]): SfxEvent[] =>
  events
    .map((e) => ({
      kind: e.kind,
      t: e.t,
      pan: e.pan ?? 0,
      ...(e.note !== undefined ? { note: e.note } : {}),
      ...(e.phraseStart !== undefined ? { phraseStart: e.phraseStart } : {}),
    }))
    .sort((a, b) => a.t - b.t);

export function planEvents(
  sceneDurations: number[],
  aligns: Alignment[],
  cfg: SfxConfig,
): SfxEvent[] {
  if (cfg.events) return explicitEvents(cfg.events);
  const starts = sceneDurations.reduce<number[]>((a, d) => [...a, (a.at(-1) ?? 0) + d], [0]);
  const total = starts.at(-1) ?? 0;
  const ev: SfxEvent[] = [];
  for (const t of [...(cfg.sub ?? []), total - TAIL_BEFORE_END])
    ev.push({ kind: 'subdrop', t, pan: 0 });
  for (let k = 1; k < sceneDurations.length; k++)
    ev.push({
      kind: 'swipe',
      t: at(starts, k, 'начала сцены') - SWIPE_LEAD,
      pan: k % 2 ? -0.5 : 0.5,
    });
  let last = -1;
  (cfg.hover ?? []).forEach(([scene, phrase], j) => {
    const p = phraseStart(at(aligns, scene - 1, 'alignment сцены'), phrase);
    if (p === null) throw new Error(`sfx: в озвучке сцены ${scene} нет фразы «${phrase}»`);
    const abs = at(starts, scene - 1, 'начала сцены') + p;
    if (Math.abs(abs - last) < 0.3) return; // two highlights on one word — one tick
    last = abs;
    ev.push({ kind: 'hover', t: abs + HOVER_DELAY, pan: j % 2 ? 0.35 : -0.35, phraseStart: abs });
  });
  return ev.sort((a, b) => a.t - b.t);
}
