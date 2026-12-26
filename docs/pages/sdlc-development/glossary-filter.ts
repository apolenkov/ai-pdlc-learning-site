// Glossary: narrows the list to the typed words. Without scripts the field stays hidden and every term is shown.

/** Case, the Russian yo, typeset apostrophes, hyphens and spaces and direction marks do not matter to a search. */
export const searchable = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll('\u0451', '\u0435')
    .replaceAll(/[\u2018\u2019]/gu, "'")
    .replaceAll(/[\u2011\u05BE]/gu, '-')
    .replaceAll(/[\u200E\u200F\u2066-\u2069]/gu, '')
    .replaceAll(/\s+/gu, ' ')
    .trim();

const WORD_START = /(?:^|[^\p{L}\p{N}])$/u;
/** Hebrew joins "the", "and", "in" and the like to the word that follows. */
const HEBREW_WORD_START = /(?:^|[^\p{L}\p{N}])[\u05D1\u05D4\u05D5\u05DB\u05DC\u05DE\u05E9]{0,3}$/u;

const WORD_END = /^(?:$|[^\p{L}\p{N}])/u;
const endsWord = (tail: string): boolean => WORD_END.test(tail);
/** The typed letters may stop in the middle of a word, so this end check accepts every tail. */
const endsAnywhere = (): boolean => true;

const wordStartFor = (word: string): RegExp =>
  /^\p{Script=Hebrew}/u.test(word) ? HEBREW_WORD_START : WORD_START;

/** The typed word begins a word of the text, so "CI" is not found inside "decision". */
const standsIn = (text: string, word: string, end: (tail: string) => boolean): boolean => {
  if (!/^[\p{L}\p{N}]/u.test(word)) return text.includes(word);
  const start = wordStartFor(word);
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1))
    if (start.test(text.slice(0, at)) && end(text.slice(at + word.length))) return true;
  return false;
};

/** Every word of the query begins some word of the text, or is that word when `whole` is set. */
export const matchesQuery = (text: string, query: string, whole = false): boolean => {
  const haystack = searchable(text);
  const end = whole ? endsWord : endsAnywhere;
  return searchable(query)
    .split(' ')
    .every((word) => standsIn(haystack, word, end));
};

/** The term and the English name from its address: "AI" finds the term in every language. */
const nameOf = (row: Element): string =>
  searchable(`${row.children[0]?.textContent ?? ''} ${row.id.replace(/^term-/u, '')}`);

const textOf = (row: Element): string =>
  [...Array.from(row.children, (cell) => cell.textContent), nameOf(row)].join(' ');

/** From three letters on, a part of a joined name counts too: "gpt" finds ChatGPT. */
const matchesRow = (row: Element, query: string, whole: boolean): boolean => {
  const name = nameOf(row);
  return searchable(query)
    .split(' ')
    .every(
      (word) => (word.length > 2 && name.includes(word)) || matchesQuery(textOf(row), word, whole),
    );
};

const rowsOf = (group: Element): HTMLElement[] =>
  Array.from(group.querySelectorAll<HTMLElement>('.reference-glossary-row'));

const ABBREVIATION = /(?<![\p{L}\p{N}])\p{Lu}{2}(?![\p{L}\p{N}])/gu;

/** Two letters are an abbreviation when the glossary writes them in capitals: "PR" is, "on" is not. */
const isAbbreviation = (groups: readonly Element[], query: string): boolean =>
  groups
    .flatMap(rowsOf)
    .flatMap((row) => Array.from(row.children, (cell) => cell.textContent))
    .flatMap((text) => text.match(ABBREVIATION) ?? [])
    .includes(searchable(query).toUpperCase());

/** Hide the rows of a section that do not match; return the number of rows left. */
const showRows = (group: Element, query: string, whole: boolean): number => {
  let shown = 0;
  for (const row of rowsOf(group)) {
    row.hidden = !matchesRow(row, query, whole);
    if (!row.hidden) shown += 1;
  }
  return shown;
};

/** Narrow every section and hide the empty ones; return the number of rows shown. */
const narrow = (section: Element, query: string): number => {
  const groups = Array.from(section.querySelectorAll<HTMLElement>('.reference-glossary-group'));
  const whole = isAbbreviation(groups, query);
  let found = 0;
  for (const group of groups) {
    const shown = showRows(group, query, whole);
    group.hidden = shown === 0;
    found += shown;
  }
  return found;
};

export const mountGlossaryFilter = (doc: Document): void => {
  const field = doc.querySelector<HTMLElement>('[data-glossary-filter]');
  const input = field?.querySelector('input');
  const empty = field?.querySelector<HTMLElement>('[data-glossary-empty]');
  const section = field?.closest('section');
  if (!field || !input || !empty || !section) return;
  const apply = (): void => {
    empty.hidden = narrow(section, input.value) > 0;
    section.toggleAttribute('data-filtering', searchable(input.value) !== '');
  };
  input.addEventListener('input', apply);
  // Only some browsers clear a search field on Escape by themselves.
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    input.value = '';
    apply();
  });
  field.hidden = false;
  apply();
};

if (typeof document !== 'undefined') mountGlossaryFilter(document);
