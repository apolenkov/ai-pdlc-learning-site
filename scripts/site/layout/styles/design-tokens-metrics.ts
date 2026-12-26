import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Design-token metrics of a stylesheet: the numbers may only go down. */
export type CoreMetrics = Readonly<{
  rawColors: number;
  radiusOffScale: number;
  /** Shadows whose geometry is spelled out in the rule instead of taken from a token. */
  literalShadows: number;
}>;

const COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b|\b(?:rgba?|hsla?)\([^)]*\)/giu;
const NAMED = /:[^;{}]*?(?<![\w-])(?:white|black)(?![\w-])/giu;
const COMMENT = /\/\*[^]*?\*\//gu;
const DEFINITION = /^\s*--[\w-]+\s*:/u;
const RADIUS = /border-radius\s*:\s*([^;}]+)/u;
const SHADOW = /box-shadow\s*:\s*([^;}]+)/u;
const IN_SCALE = /^(?:0|4px|8px|12px|999px|inherit|var\(.*\))$/u;
const QUIET_SHADOW = /^(?:none|inherit|var\(--)/u;

/** Colours spelled out as a value or as a name; the text comes without comments. */
const countColors = (css: string): number =>
  (css.match(COLOR)?.length ?? 0) + (css.match(NAMED)?.length ?? 0);

const cssOf = (file: string, text: string): string =>
  file.endsWith('.html')
    ? [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gu)].map(([, css]) => css).join('\n')
    : text;

/** The trimmed value of group 1 in the line; nothing when the pattern misses or the value is empty. */
const firstGroup = (pattern: RegExp, line: string): string | undefined => {
  const value = pattern.exec(line)?.[1]?.trim();
  return value === '' ? undefined : value;
};

const offScaleRadius = (line: string): boolean => {
  const radius = firstGroup(RADIUS, line);
  return radius !== undefined && !IN_SCALE.test(radius);
};

const literalShadow = (line: string): boolean => {
  const shadow = firstGroup(SHADOW, line);
  return shadow !== undefined && !QUIET_SHADOW.test(shadow);
};

/** Off-scale radii and spelled-out shadows, counted on the rule lines, not on token definitions. */
const countRules = (css: string): { radiusOffScale: number; literalShadows: number } => {
  const rules = css.split('\n').filter((line) => !DEFINITION.test(line));
  return {
    radiusOffScale: rules.filter(offScaleRadius).length,
    literalShadows: rules.filter(literalShadow).length,
  };
};

export const measure = (
  root: string,
  files: readonly string[],
): Readonly<Record<string, CoreMetrics>> =>
  Object.fromEntries(
    files.map((file) => {
      const css = cssOf(file, readFileSync(resolve(root, file), 'utf8')).replace(COMMENT, '');
      // A colour is raw inside a custom property too: only the token file may hold values.
      return [file, { rawColors: countColors(css), ...countRules(css) }];
    }),
  );

/** Raw colours of a stylesheet kept as text, for the sheets that the build generates. */
export const rawColorsOf = (css: string): number => countColors(css.replace(COMMENT, ''));

/** Custom properties of the first :root block, in order. */
export const rootTokens = (css: string): ReadonlyMap<string, string> => {
  const block = /:root\s*\{([\s\S]*?)\n\}/u.exec(css)?.[1] ?? '';
  const norm = (value: string): string =>
    value.replace(/"/gu, "'").replace(/\b0\./gu, '.').replace(/\s+/gu, ' ').trim();
  return new Map(
    // The regular expression makes both groups match, so these defaults stay out of reach.
    [...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/gu)].map(([, name = '', value = '']) => [
      name,
      norm(value),
    ]),
  );
};
