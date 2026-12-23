// Films in the voice-landing package: how many blocks, whose voice is reused, tempo and pauses.
export type Film = {
  name: string;
  blocks: number;
  sharedFrom: string | null;
  reuse?: Record<string, { film: string; block: string }>;
  tempo?: number;
  tail?: number;
  finalTail?: number;
  tails?: Record<string, number>;
  lead?: Record<string, number>;
};

export const FILMS: Film[] = [
  { name: 'landing-overview', blocks: 7, sharedFrom: null },
  // v2 — 6 scenes, 70 s. Block 4 is the overview 3 voice (shared text "requirements in Git … a human decides").
  {
    name: 'landing-before-after',
    blocks: 6,
    sharedFrom: 'landing-overview',
    reuse: { 4: { film: 'landing-overview', block: '3' } },
  },
  { name: 'landing-enabling', blocks: 7, sharedFrom: null },
  // Long films A (14 scenes) and B (13 scenes), scripts by Fable. Once a scene appears in scenes.json, the block gets voiced.
  { name: 'landing-team-long', blocks: 13, sharedFrom: null, tempo: 1.2 },
  { name: 'landing-hero', blocks: 6, sharedFrom: null, tempo: 1.2, tail: 1.0, finalTail: 2.0 }, // reference film for the main page: 45–60 s
  // v3 — overview film for the main page (4 phrases, 25–35 s), a separate file next to the accepted v2; v2 is left untouched.
  { name: 'landing-hero-team', blocks: 4, sharedFrom: null, tempo: 1.2, tail: 1.0, finalTail: 2.0 },
  // "One route": overview under the main page H1, 8 scenes, ≈3.5 min. Voice speed is unchanged (no tempo): the text sets the length. lead — 2 s of silence before the scene 1 speech (light intro).
  { name: 'landing-overview-long2', blocks: 8, sharedFrom: null, lead: { 1: 2.0 } },
  // Main page overview v4 (20.10): 6 scenes from the owner's text, Allan voice with no tempo, lead — light intro.
  { name: 'landing-overview-sections', blocks: 6, sharedFrom: null, lead: { 1: 2.0 } },
  // "What the development team does": film for the team page, 8 scenes, ≈3.5 min; voice without acceleration, lead — light intro.
  { name: 'et-film-long', blocks: 8, sharedFrom: null, lead: { 1: 2.0 } },
  // Overview film for the "Intent and Plan" course (intent-overview): 5 phrases, 30–45 s, for Fable's acceptance.
  { name: 'intent-overview', blocks: 5, sharedFrom: null, tempo: 1.2, tail: 1.0, finalTail: 2.0 },
  // Public main page film: title → PDLC strip → 01 → 02 → "Help", 5 scenes; voice without acceleration, lead — light intro.
  // tails — silence after the speech of a scene: 2 and 4 show places the voice does not name, 5 waits for the longer English voice.
  {
    name: 'landing-route',
    blocks: 5,
    sharedFrom: null,
    lead: { 1: 2.0 },
    tails: { 2: 3.2, 4: 3.6, 5: 3.0 },
  },
];
