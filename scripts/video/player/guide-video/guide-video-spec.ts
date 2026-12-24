export type VideoSpec = Readonly<{
  page: string;
  manifest: string;
  vtt: string;
  chapters: string;
  aria: string;
  poster: string;
  steps: boolean;
  playerTitle?: string;
  extra?: Readonly<{ id: string; anchor: string; goal: string }>;
}>;
