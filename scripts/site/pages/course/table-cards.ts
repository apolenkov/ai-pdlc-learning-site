// On a phone a row of a table is a card (site-nav-phone.css): each cell says its column above its value.

import { withoutTags } from '../../../lib/html-text.ts';

const TABLE = /<table\b[^>]*>[\s\S]*?<\/table>/gu;
const HEAD = /<thead\b[^>]*>([\s\S]*?)<\/thead>/u;
const BODY = /<tbody\b[^>]*>[\s\S]*?<\/tbody>/gu;
const ROW = /<tr\b[^>]*>[\s\S]*?<\/tr>/gu;
const CELL = /<(t[hd])\b([^>]*)>/gu;

const columnNames = (head: string): string[] =>
  [...head.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gu)].map(([, content = '']) =>
    withoutTags(content).replace(/\s+/gu, ' ').replaceAll('"', '&quot;').trim(),
  );

/** `display: block` takes the table roles away from screen readers: the markup says them itself. */
const withRole = (tag: string, attributes: string, role: string): string =>
  /\srole=/u.test(attributes) ? `<${tag}${attributes}>` : `<${tag} role="${role}"${attributes}>`;

const ROLES: Readonly<Record<string, string>> = {
  table: 'table',
  thead: 'rowgroup',
  tbody: 'rowgroup',
  tfoot: 'rowgroup',
  tr: 'row',
  th: 'rowheader',
  td: 'cell',
};

/** The cells of the head name the columns; a `th` anywhere else names its row. */
const addRoles = (table: string): string =>
  table
    .replace(HEAD, (head) =>
      head.replace(/<th\b([^>]*)>/gu, (_cell, attributes: string) =>
        withRole('th', attributes, 'columnheader'),
      ),
    )
    .replace(
      /<(table|thead|tbody|tfoot|tr|th|td)\b([^>]*)>/gu,
      (_found, tag: string, attributes: string) => withRole(tag, attributes, ROLES[tag] ?? 'cell'),
    );

const labelRow = (row: string, names: readonly string[]): string => {
  let column = 0;
  return row.replace(CELL, (cell, tag: string, attributes: string) => {
    const name = names[column++];
    return name && !attributes.includes('data-label=')
      ? `<${tag} data-label="${name}"${attributes}>`
      : cell;
  });
};

const cardTable = (table: string): string => {
  const head = HEAD.exec(table)?.[1];
  if (head === undefined) return table;
  const names = columnNames(head);
  const labelled = table
    .replace('<table', '<table data-cards')
    .replace(BODY, (body) => body.replace(ROW, (row) => labelRow(row, names)));
  return addRoles(labelled);
};

/** Name the column of every cell of the tables of a page that have a head. */
export const labelTableCells = (html: string): string => html.replace(TABLE, cardTable);
