// Shared types of the maintainer check.

export interface Row {
  name: string;
  input: string;
  expected: string;
}

export interface Repo {
  /** `owner/name` on GitHub; links to its own Actions pages are checked against local files. */
  slug: string;
  files: string[];
  read(path: string): string;
}

/** Check name → problems found. An empty list means the check passed. */
export type Report = Map<string, string[]>;

/** Network access, injected so the online checks are tested without a network. */
export interface Net {
  get(url: string): Promise<{ status: number; body: string }>;
  /** Branch → commit SHA for those of `branches` that exist; all branches when the list is empty. Throws for a missing repository. */
  heads(repoUrl: string, branches: string[]): Promise<Map<string, string>>;
}
