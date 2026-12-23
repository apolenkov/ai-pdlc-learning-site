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

export const protectedTokens = (text: string): string[] => {
  const occurrences = new Map<string, Set<number>>();
  const addMatches = (pattern: RegExp, wanted = /./u) => {
    for (const match of text.matchAll(pattern)) {
      if (!wanted.test(match[0])) continue;
      // Acronym plurals preserve the same named identifier: “MRs” is still MR.
      const token = match[0] === 'MRs' ? 'MR' : match[0];
      const positions = occurrences.get(token) ?? new Set<number>();
      positions.add(match.index);
      occurrences.set(token, positions);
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

const LABEL_NUMBER: Readonly<Record<string, string>> = {
  one: '1',
  two: '2',
  three: '3',
  four: '4',
  five: '5',
  six: '6',
  seven: '7',
  eight: '8',
  nine: '9',
  ten: '10',
};

const LETTER_ID: Readonly<Record<string, string>> = { а: 'a', б: 'b', a: 'a', b: 'b' };

export const labelIds = (text: string): string[] =>
  [
    ...text.matchAll(
      /(?<![\p{L}\p{N}])(?:\d+[aаbб]|(?:one|two|three|four|five|six|seven|eight|nine|ten)[\s-]*[aаbб])(?![\p{L}\p{N}])/giu,
    ),
  ].map((match) => {
    const value = match[0];
    const letter = (value.at(-1) ?? '').toLocaleLowerCase('ru-RU');
    const rawNumber = value.slice(0, -1).replace(/[\s-]/gu, '');
    return `${LABEL_NUMBER[rawNumber.toLowerCase()] ?? rawNumber}${LETTER_ID[letter] ?? letter}`;
  });
