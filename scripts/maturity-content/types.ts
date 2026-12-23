export type StageMap = {
  /** Number of the stage: its name comes from the list of the course stages. */
  number: string;
  goal?: string;
  evidence: string;
  levels: {
    title: string;
    practice: string;
    ai: string;
    check: string;
    next: string;
  }[];
};
