/** Labels that the page code puts together in the browser, so no dictionary can list them in full. */
type Lookup = (phrase: string) => string | undefined;
type Pattern = Readonly<{
  source: RegExp;
  hebrew: (parts: readonly string[], lookup: Lookup) => string | undefined;
}>;

const LABEL_PREFIXES: Readonly<Record<string, string>> = {
  Start: 'התחילו',
  Continue: 'המשיכו',
  Next: 'קדימה',
  Back: 'אחורה',
};

const STATUSES: Readonly<Record<string, string>> = {
  passed: 'הושלם',
  'you are here': 'אתם כאן',
  'self-check complete': 'הבדיקה העצמית הושלמה',
};

const duration = (value: string): string =>
  value.replace(/under a minute/giu, 'פחות מדקה').replace(/about\s*(\d+)\s*min/giu, 'כ־$1 דקות');

const minutes = (state: string, count: string, unit: string): string => {
  const verb = state === 'remaining' ? 'נותרו' : 'הושלמו';
  return `${verb} כ־${count} דקות${unit === ' videos' ? ' של סרטונים' : unit}`;
};

const addedItems = (count: string): string =>
  count === '1' ? 'נוסף פריט התקדמות אחד' : `נוספו ${count} פריטי התקדמות`;

const skippedItems = (count: string): string =>
  count === '1' ? 'דולג פריט אחד לא מוכר' : `דולגו ${count} פריטים לא מוכרים`;

const importResult = ([added = '', skipped = '']: readonly string[]): string =>
  skipped === '' ? addedItems(added) : `${addedItems(added)}; ${skippedItems(skipped)}`;

/** A stage name the page has already put into Hebrew, such as the one read from the menu, stays. */
const named = (phrase: string, lookup: Lookup): string | undefined =>
  lookup(phrase) ?? (/[\u0590-\u05ff]/u.test(phrase) ? phrase : undefined);

/** In order: a label takes the first pattern that fits it. */
const PATTERNS: readonly Pattern[] = [
  {
    source: /^Continue: ([\s\S]+?), self-check$/u,
    hebrew: ([label = ''], lookup) => {
      const translated = lookup(label);
      return translated === undefined ? undefined : `להמשיך: ${translated}, בדיקה עצמית`;
    },
  },
  {
    source: /^Continue: ([\s\S]+?)(?:,\s*section (\d+))?$/u,
    hebrew: ([label = '', section = ''], lookup) => {
      const translated = lookup(label);
      if (translated === undefined) return undefined;
      return `להמשיך: ${translated}${section ? `, חלק ${section}` : ''}`;
    },
  },
  {
    source: /^(\d+) of (\d+) steps passed$/u,
    hebrew: ([passed = '', total = '']) => `הושלמו ${passed} מתוך ${total} שלבים`,
  },
  {
    source: /^([\s\S]+?), self-check$/u,
    hebrew: ([label = ''], lookup) => {
      const translated = lookup(label);
      return translated === undefined ? undefined : `${translated}, בדיקה עצמית`;
    },
  },
  {
    source: /^([\s\S]+?), section (\d+)$/u,
    hebrew: ([label = '', section = ''], lookup) => {
      const translated = lookup(label);
      return translated === undefined ? undefined : `${translated}, חלק ${section}`;
    },
  },
  {
    source: /^Maturity level: (.+)$/u,
    hebrew: ([stage = ''], lookup) => {
      const translated = named(stage, lookup);
      return translated === undefined ? undefined : `רמת בשלות: ${translated}`;
    },
  },
  {
    source: /^Added (\d+) progress items?(?:; (\d+) unknown items? skipped)?$/u,
    hebrew: importResult,
  },
  {
    source: /^(Start|Continue|Next|Back):\s+([\s\S]+)$/u,
    hebrew: ([verb = '', label = ''], lookup) => {
      const prefix = LABEL_PREFIXES[verb];
      const translated = lookup(label);
      return prefix === undefined || translated === undefined
        ? undefined
        : `${prefix}: ${translated}`;
    },
  },
  {
    source: /^(.*?) · AI PDLC Learning$/u,
    hebrew: ([title = ''], lookup) => {
      const translated = lookup(title);
      return translated && `${translated} · AI PDLC Learning`;
    },
  },
  {
    source: /^Video (\d+:\d{2})(?: · (.+))?$/u,
    hebrew: ([time = '', title = ''], lookup) =>
      `סרטון ${time}${title ? ` · ${lookup(title) ?? title}` : ''}`,
  },
  {
    source: /^Copy: ([\s\S]*)$/u,
    hebrew: ([label = ''], lookup) => `העתקה: ${lookup(label) ?? label}`,
  },
  { source: /^([\d\s.,]+) months$/u, hebrew: ([count = '']) => `${count} חודשים` },
  {
    source: /^Show all · (\d+) lines?$/u,
    hebrew: ([count = '']) => `להציג את כל הקוד · ${count} שורות`,
  },
  {
    source: /^(completed|remaining) ≈ (\d+) min( videos| ·)?$/u,
    hebrew: ([state = '', count = '', unit = '']) => minutes(state, count, unit),
  },
  {
    source: /^(.*): passed — the dot on the route is marked$/u,
    hebrew: ([label = ''], lookup) => `${lookup(label) ?? label}: הושלם — הנקודה במסלול סומנה`,
  },
  {
    source: /^(\d+) steps and preparation: ≈ (\d+) min of video from intent to code\.$/u,
    hebrew: ([steps = '', count = '']) =>
      `${steps} שלבים והכנה: כ־${count} דקות של סרטונים, מהכוונה ועד הקוד.`,
  },
  {
    source:
      /^(\d+) steps and preparation: ≈ (\d+) min of video from problem to an accepted intent\.$/u,
    hebrew: ([steps = '', count = '']) =>
      `${steps} שלבים והכנה: כ־${count} דקות של סרטונים, מהבעיה ועד כוונה מאושרת.`,
  },
  {
    source: /^(\d+) steps and preparation: from intent to code\.$/u,
    hebrew: ([steps = '']) => `${steps} שלבים והכנה: מהכוונה ועד הקוד.`,
  },
  {
    source: /^(\d+) steps and preparation: from problem to an accepted intent\.$/u,
    hebrew: ([steps = '']) => `${steps} שלבים והכנה: מהבעיה ועד כוונה מאושרת.`,
  },
  {
    source: /^the full route ≈ (\d+) min videos$/u,
    hebrew: ([count = '']) => `המסלול כולו: כ־${count} דקות של סרטונים`,
  },
  {
    source: /^(.*) — (passed|you are here|self-check complete)$/u,
    hebrew: ([label = '', status = ''], lookup) => {
      // The label may end with a status of its own: a passed step with its self-check complete.
      const statusLabel = STATUSES[status];
      if (statusLabel === undefined) return undefined;
      return `${lookup(label) ?? hebrewDynamicText(label, lookup) ?? label} — ${statusLabel}`;
    },
  },
  {
    source: /^(\d+) of (\d+)( completed)?$/u,
    hebrew: ([index = '', total = '', completed]) =>
      `${index} מתוך ${total}${completed ? ' הושלמו' : ''}`,
  },
  {
    source:
      /^On this step, you spent (.+?); on the full route, (.+?)\. Time stays in this browser and is not sent anywhere; it counts while the tab is visible\.$/u,
    hebrew: ([step = '', route = '']) =>
      `הזמן שלכם בשלב הזה: ${duration(step)}. במסלול כולו: ${duration(route)}. הזמן נשמר רק בדפדפן הזה ואינו נשלח לשום מקום. הספירה פועלת רק כשהלשונית מוצגת.`,
  },
];

export const hebrewDynamicText = (value: string, lookup: Lookup): string | undefined => {
  const text = value.trim();
  for (const { source, hebrew } of PATTERNS) {
    const parts = source.exec(text)?.slice(1);
    const translated = parts && hebrew(parts, lookup);
    if (translated) return translated;
  }
  return undefined;
};
