const TECH_TERMS = [
  'OpenSpec',
  'Markdown',
  'GitLab',
  'GitHub',
  'Git',
  'SDD',
  'PDLC',
  'MR',
  'ADR',
  'API',
  'URL',
  'JSON',
  'HTML',
  'CSS',
  'VTT',
  'MP4',
  'MP3',
  'VS Code',
  'Confluence',
  'Sentry',
  'Jira',
  'Word',
  'Store',
  'Intent',
  'Deepgram',
  'README',
  'AI',
  'main',
  'master',
  'develop',
] as const;

/** Acronym plurals preserve the same named identifier: “MRs” is still MR. */
const acronymToken = (matched: string): string => (matched === 'MRs' ? 'MR' : matched);

export const protectedTokens = (text: string): string[] => {
  const occurrences = new Map<string, Set<number>>();
  const addMatches = (pattern: RegExp, wanted = /./u) => {
    for (const match of text.matchAll(pattern)) {
      if (wanted.test(match[0])) {
        const token = acronymToken(match[0]);
        const positions = occurrences.get(token) ?? new Set<number>();
        positions.add(match.index);
        occurrences.set(token, positions);
      }
    }
  };
  // A compound name has a separator inside: `docs/a.md`, `snake_case`.
  addMatches(/\b\w+(?:[./-]\w+)*\b/gu, /.[./_-]./u);
  addMatches(/\b[A-Z]{2,}[A-Za-z0-9_-]*\b/gu);
  addMatches(/\b[A-Z][a-z]+[A-Z][A-Za-z0-9]+\b/gu);
  for (const term of TECH_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    addMatches(new RegExp(`(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])`, 'gu'));
  }
  return [...occurrences.entries()]
    .flatMap(([token, positions]) => Array.from(positions, () => token))
    .sort();
};

export const labelIds = (text: string): string[] =>
  [...text.matchAll(/(?<![\p{L}\p{N}])\d+[aаbб](?![\p{L}\p{N}])/giu)].map((match) =>
    match[0]
      .replace(/[аб]/giu, (letter) => (letter.toLocaleLowerCase('ru-RU') === 'а' ? 'a' : 'b'))
      .toLocaleLowerCase('en-US'),
  );
