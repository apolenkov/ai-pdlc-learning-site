// Markdown reading: prose without code, links, GitHub anchors and the scenario table.

import type { Row } from "./types.ts";

export const TABLE_HEADER = "| Сценарий | Вход | Ожидаемый результат |";

/** Collapses every kind of whitespace (including no-break spaces in amounts) and drops inline-code backticks. */
export const flat = (text: string): string => text.replace(/`/g, "").replace(/\s+/g, " ").trim();

export const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** decodeURIComponent that returns undefined for a malformed escape instead of throwing. */
export const decode = (text: string): string | undefined => {
  try {
    return decodeURIComponent(text);
  } catch {
    return undefined;
  }
};

/** Lines of the document with fenced code blanked, so commands and placeholders are not read as prose. */
function outsideFences(md: string): string[] {
  return md.split("\n").reduce<{ fenced: boolean; lines: string[] }>(
    (state, line) => {
      if (/^\s*(```|~~~)/.test(line)) return { fenced: !state.fenced, lines: [...state.lines, ""] };
      return { fenced: state.fenced, lines: [...state.lines, state.fenced ? "" : line] };
    },
    { fenced: false, lines: [] },
  ).lines;
}

const captured = (text: string, pattern: RegExp): string[] =>
  [...text.matchAll(pattern)].flatMap((match) => {
    const value = match[1];
    return value === undefined ? [] : [value];
  });

/** Targets of inline links, autolinks and reference definitions outside code; footnotes (`[^1]: text`) are not links. */
export function links(md: string): string[] {
  const text = outsideFences(md)
    .map((line) => line.replace(/`[^`]*`/g, ""))
    .join("\n");
  const inline = captured(text, /\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g);
  const auto = captured(text, /<(https?:\/\/[^>\s]+)>/g);
  const defined = captured(text, /^ {0,3}\[(?!\^)[^\]]+\]:\s*<?([^>\s]+)>?/gm);
  return [...inline, ...auto, ...defined];
}

/** GitHub heading anchor: lower case, punctuation removed, each space becomes a hyphen. */
export function githubSlug(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "")
    .replace(/ /g, "-");
}

export function headingSlugs(md: string): Set<string> {
  const counted = outsideFences(md).reduce<{ seen: Map<string, number>; slugs: string[] }>(
    (state, line) => {
      const heading = /^#{1,6}\s+(.+?)\s*#*\s*$/.exec(line)?.[1];
      if (heading === undefined) return state;
      const base = githubSlug(heading);
      const count = state.seen.get(base) ?? 0;
      const seen = new Map<string, number>([...state.seen, [base, count + 1] as const]);
      return { seen, slugs: [...state.slugs, count === 0 ? base : `${base}-${String(count)}`] };
    },
    { seen: new Map<string, number>(), slugs: [] },
  );
  return new Set(counted.slugs);
}

/** Rows of the scenario table; an empty list when the table is missing. */
export function scenarioRows(md: string): Row[] {
  const lines = md.split("\n");
  const start = lines.findIndex((line) => flat(line) === TABLE_HEADER);
  if (start < 0) return [];
  const body = lines.slice(start + 2);
  const end = body.findIndex((line) => !line.startsWith("|"));
  const tableLines = end < 0 ? body : body.slice(0, end);
  return tableLines.map((line) => {
    const [name = "", input = "", expected = ""] = line.split("|").slice(1, -1).map(flat);
    return { name, input, expected };
  });
}
