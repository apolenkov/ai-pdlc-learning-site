/*
 * A long name in the text of a lesson (`.gitlab/merge_request_templates/Default.md`) wraps on a phone after a slash
 * or an underscore, as in the phone view of a diagram; after a hyphen the browser wraps by itself. Without these
 * places the browser cuts the name anywhere, also inside its extension. The page does it after the translation:
 * in the built HTML a `<wbr>` would split the phrase a dictionary looks for.
 */
const NAME_PART = /(?<=[\w>…-][/_])(?=[.<A-Za-z…])/gu;
/** A part of this length does not fit a line of a phone with enlarged text in letters of the usual size. */
const LONG_PART = 16;

export const nameParts = (text: string): string[] => text.split(NAME_PART);

const isLongName = (text: string): boolean =>
  !/\s/u.test(text) && text.split(/[/_-]/u).some((part) => part.length >= LONG_PART);

/** What is used of a `<code>` and of its parts, so a test gives plain objects for them. */
type NamePiece = Readonly<{
  nodeType: number;
  textContent: string | null;
  replaceWith: (...next: (Node | string)[]) => void;
}>;
export type NamedCode = Readonly<{
  textContent: string | null;
  childNodes: Iterable<NamePiece>;
  classList: Readonly<{ add: (name: string) => void }>;
  closest: (selectors: string) => unknown;
  ownerDocument: Readonly<{ createElement: (name: string) => Node | string }>;
}>;

const TEXT_NODE = 3;

const addBreaks = (code: NamedCode, node: NamePiece): void => {
  const [first, ...rest] = nameParts(node.textContent ?? '');
  if (first === undefined || rest.length === 0) return;
  node.replaceWith(
    first,
    ...rest.flatMap((part) => [code.ownerDocument.createElement('wbr'), part]),
  );
};

const breakName = (code: NamedCode): void => {
  if (isLongName(code.textContent ?? '')) code.classList.add('code--long');
  // The list is copied first: a replaced text changes it.
  const texts = [...code.childNodes].filter(({ nodeType }) => nodeType === TEXT_NODE);
  for (const node of texts) addBreaks(code, node);
};

/** Commands in `<pre>` scroll or wrap on their own, and the phone view of a diagram has its places already. */
export const breakNames = (codes: Iterable<NamedCode>): void => {
  for (const code of codes) if (!code.closest('pre, svg, .course-figure__flow')) breakName(code);
};
