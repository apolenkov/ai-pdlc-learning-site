// Markdown reading for the course check: prose outside code, tables and sections.

export interface Scenario {
  name: string;
  input: string;
  expected: string;
}

interface FenceMark {
  raw: string;
  rest: string;
}

interface ProseLine {
  line: string;
  no: number;
}

interface ProseState {
  fence: string | null;
  lines: ProseLine[];
}

function fenceMark(line: string): FenceMark | null {
  const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
  if (!match) return null;
  const [, raw = "", rest = ""] = match;
  return { raw, rest };
}

function closesFence(mark: FenceMark, fence: string): boolean {
  return (
    mark.raw.slice(0, 1) === fence.slice(0, 1) &&
    mark.raw.length >= fence.length &&
    mark.rest.trim() === ""
  );
}

function nextProseState(state: ProseState, entry: ProseLine): ProseState {
  const mark = fenceMark(entry.line);
  if (!mark) {
    return state.fence === null ? { ...state, lines: [...state.lines, entry] } : state;
  }
  if (state.fence === null) return { ...state, fence: mark.raw };
  return closesFence(mark, state.fence) ? { ...state, fence: null } : state;
}

/** Lines outside fenced code blocks, with their 1-based numbers. A fence closes with the same character, at least as long. */
function proseLines(md: string): ProseLine[] {
  const initial: ProseState = { fence: null, lines: [] };
  return md
    .split("\n")
    .map((line, i) => ({ line, no: i + 1 }))
    .reduce(nextProseState, initial).lines;
}

/** Cells of a Markdown table row, or null for a non-row line. */
function cells(line: string): string[] | null {
  const l = line.trim();
  if (!l.startsWith("|")) return null;
  return l
    .slice(1, l.endsWith("|") ? -1 : undefined)
    .split("|")
    .map((c) => c.trim());
}

/** Rows of the first table whose header starts with `first`, outside code. */
export function tableRows(md: string, first: string): string[][] {
  const lines = proseLines(md).map((l) => l.line);
  const start = lines.findIndex((l) => cells(l)?.[0] === first);
  if (start < 0) return [];
  const after = lines.slice(start + 2);
  const end = after.findIndex((l) => cells(l) === null);
  return after.slice(0, end < 0 ? undefined : end).map((l) => cells(l) ?? []);
}

export function scenarios(md: string): Scenario[] {
  return tableRows(md, "Сценарий").map(([name = "", input = "", expected = ""]) => ({
    name,
    input,
    expected,
  }));
}

/** Body of a level-2 section outside code, without its heading. */
export function section(md: string, heading: string): string {
  const lines = proseLines(md);
  const start = lines.findIndex((l) => l.line.trim() === `## ${heading}`);
  if (start < 0) return "";
  const end = lines.findIndex((l, i) => i > start && l.line.startsWith("## "));
  return lines
    .slice(start + 1, end < 0 ? undefined : end)
    .map((l) => l.line)
    .join("\n")
    .trim();
}

/** Section text without table rows: where the rules of a specification live. */
export function rulesText(md: string): string {
  return section(md, "Требования и сценарии")
    .split("\n")
    .filter((l) => cells(l) === null)
    .join("\n");
}
