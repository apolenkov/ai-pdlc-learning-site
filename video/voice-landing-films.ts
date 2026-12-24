// Films in the voice-landing package: how many blocks, whose voice is reused, tempo and pauses.
export type Film = {
  name: string;
  blocks: number;
  sharedFrom: string | null;
  reuse?: Record<string, { film: string; block: string }>;
  tempo?: number;
  tail?: number;
  finalTail?: number;
  lead?: Record<string, number>;
};

export const FILMS: Film[] = [
  // Overview film for the "Intent and Plan" course (intent-overview): 5 phrases, 30–45 s, for Fable's acceptance.
  { name: 'intent-overview', blocks: 5, sharedFrom: null, tempo: 1.2, tail: 1.0, finalTail: 2.0 },
  // Public main page film: title → PDLC strip → 01 → 02 → "Help", 5 scenes; voice without acceleration, lead — light intro.
  { name: 'landing-route', blocks: 5, sharedFrom: null, lead: { 1: 2.0 } },
];
