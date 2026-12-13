export interface CopiesRoot {
  shared: string;
  video: string;
}
export const ROOT: CopiesRoot;
export function filmCopies(
  root?: CopiesRoot,
): { source: string; target: string; path: string; film: string }[];
export function copyDrift(root?: CopiesRoot): string[];
export function prepareCopies(root?: CopiesRoot): {
  written: number;
  kept: string[];
  total: number;
};
