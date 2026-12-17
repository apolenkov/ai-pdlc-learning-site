export type StageMap = {
  number: string;
  title: string;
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
