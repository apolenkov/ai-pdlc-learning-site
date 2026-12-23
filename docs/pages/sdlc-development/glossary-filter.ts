// Glossary: narrows the list to the typed words. Without scripts the field stays hidden and every term is shown.

/** Case, the Russian yo, typeset apostrophes, hyphens and spaces and direction marks do not matter to a search. */
export const searchable = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replaceAll(/[\u2018\u2019]/gu, "'")
    .replaceAll(/[\u2011\u05BE]/gu, '-')
    .replaceAll(/[\u200E\u200F\u2066-\u2069]/gu, '')
    .replaceAll(/\s+/gu, ' ')
    .trim();

/** Every word of the query stands somewhere in the text. */
export const matchesQuery = (text: string, query: string): boolean => {
  const haystack = searchable(text);
  return searchable(query)
    .split(' ')
    .every((word) => haystack.includes(word));
};

/** The cells of a row and the English name from its address: "AI" finds the term in every language. */
const textOf = (row: Element): string =>
  [...Array.from(row.children, (cell) => cell.textContent), row.id.replace(/^term-/u, '')].join(
    ' ',
  );

/** Hide the rows of a section that do not match; return the number of rows left. */
const showRows = (group: Element, query: string): number => {
  let shown = 0;
  for (const row of group.querySelectorAll<HTMLElement>('.reference-glossary-row')) {
    row.hidden = !matchesQuery(textOf(row), query);
    if (!row.hidden) shown += 1;
  }
  return shown;
};

/** Narrow every section and hide the empty ones; return the number of rows shown. */
const narrow = (section: Element, query: string): number => {
  let found = 0;
  for (const group of section.querySelectorAll<HTMLElement>('.reference-glossary-group')) {
    const shown = showRows(group, query);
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
