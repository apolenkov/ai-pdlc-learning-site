/*
 * A path in a Hebrew sentence starts or ends with a sign that has no direction of its own: a dot, a slash, an angle
 * bracket. The browser gives such a sign the direction of the sentence, and `.git/` is shown as `/git.`. The labels
 * of a diagram are plain text, without `<code>`, so the build puts every such path between two isolation marks.
 * The same happens to the key of a command (`--skip-specs`) and to the number of a merge request (`!1`).
 */
const LEFT_TO_RIGHT_ISOLATE = '\u2066';
const END_OF_ISOLATE = '\u2069';

const FIGURE = /<figure\b[^>]*\bcourse-figure\b[^>]*>[\s\S]*?<\/figure>/gu;
/** Elements that keep their text as it is, other tags, text. */
const PIECES = /<(code|pre|title|desc)\b[\s\S]*?<\/\1>|<[^>]*>|[^<]+/gu;
/** Latin letters, digits and signs of one path with placeholders such as `&lt;name&gt;`; the full stop of a sentence stays out. */
const PATH = /(?<![\w./:])(?:&lt;[^&\s]*&gt;|[\w./])(?:&lt;[^&\s]*&gt;|[\w./…-])*(?<![.-])/gu;
/** A key of a command and the number of a merge request begin with such a sign. */
const KEY = /(?<![\w-])--[A-Za-z][\w-]*|(?<![\w!])!\d+/gu;
const HEBREW = /\p{Script=Hebrew}/u;

/** A dot or a slash at the start, a slash at the end, a placeholder before a slash. */
const hasLooseEdge = (path: string): boolean =>
  /\w/u.test(path) && (/^[./]|\/$/u.test(path) || /^&lt;.*\//u.test(path));

const isolate = (part: string): string => LEFT_TO_RIGHT_ISOLATE + part + END_OF_ISOLATE;

const isolatePathsOfText = (text: string): string =>
  HEBREW.test(text)
    ? text
        .replace(KEY, isolate)
        .replace(PATH, (path) => (hasLooseEdge(path) ? isolate(path) : path))
    : text;

/** Keep the paths in the labels and captions of the course diagrams from turning over on a Hebrew page. */
export const isolateFigurePaths = (html: string): string =>
  html.replace(FIGURE, (figure) =>
    figure.replace(PIECES, (piece) => (piece.startsWith('<') ? piece : isolatePathsOfText(piece))),
  );
