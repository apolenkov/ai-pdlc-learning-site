/** UTF-16 code-unit order, the same on every machine and locale, unlike localeCompare. */
export function byCodeUnit(left: string, right: string): number {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}
