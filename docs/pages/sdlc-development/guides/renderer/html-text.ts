/** Splits rendered HTML into comments, tags and text runs, so a build step can edit one kind and keep the rest. */
const HTML_TOKEN = /<!--[\s\S]*?-->|<\/?[a-z](?:[^>"']+|"[^"]*"|'[^']*')*>|[^<]+|</giu;

export const htmlTokens = (html: string): string[] => html.match(HTML_TOKEN) ?? [];

/** Lower-case element name of a tag token; an empty string for text and comments. */
export const tagName = (token: string): string =>
  /^<\/?([a-z][^\s/>]*)/iu.exec(token)?.[1]?.toLowerCase() ?? '';

export const isClosingTag = (token: string): boolean => token.startsWith('</');

/** Add a class to an opening tag, next to the classes it already has. */
export const withClass = (tag: string, name: string): string =>
  /\sclass="/u.test(tag)
    ? tag.replace(/(\sclass="[^"]*)"/u, `$1 ${name}"`)
    : tag.replace(/>$/u, ` class="${name}">`);

export const escapeAttribute = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
