export interface StageMap {
  /** Number of the stage: its name comes from the list of the course stages. */
  number: string;
  /** Where to start or what to look at, as one sentence of the introduction. */
  evidence: string;
  levels: {
    title: string;
    practice: string;
    ai: string;
    check?: string;
  }[];
}
