// Moving marks and reading time from the v1 storage keys: the order table is frozen at v1 and never follows content edits.
import { isRecord, type Marks, parseObject, type Times } from './progress.ts';

/** Names of self-check items in v1 order. Do not edit when lesson content changes: v1 marks keep this numbering. */
export const LEGACY_ORDER: Readonly<Record<string, readonly string[]>> = {
  '0': [
    'goal-and-analysis-place',
    'intent-matches-request',
    'requirements-from-intent',
    'next-step-and-file',
  ],
  '0a': [
    'preview-heading-sections',
    'empty-result-disabled',
    'history-four-commits',
    'shared-part-merged',
  ],
  '1': [
    'intent-from-source',
    'personal-branch',
    'sections-and-scenarios',
    'resolved-question-removed',
    'version-published',
  ],
  '2': [
    'continues-step-one',
    'draft-five-questions',
    'scenarios-preserved',
    'mr-targets-previous-branch',
    'approval-renewed',
    'merged-after-approval',
    'comments-moved-to-file',
    'architect-condition',
  ],
  '3': [
    'continues-step-two',
    'openspec-initialized',
    'change-counts-traceable',
    'spec-removed-after-table',
    'validate-form-review-meaning',
    'mr-merged-after-approval',
    'handoff-without-implementation',
  ],
  '3-star': [
    'base-published-fork',
    'skill-prepared-pair',
    'versions-verified',
    'discussion-confirmed-fields',
    'scenarios-recounted',
    'independent-review',
    'handoff-without-transfer',
  ],
  '4-legacy': [
    'main-spec-not-edited',
    'discrepancies-resolved',
    'stale-defect-in-current-state',
    'review-roles',
    'next-request-new-change',
  ],
  '4-new': [
    'repository-files-present',
    'requirements-backed',
    'tasks-open-no-code',
    'independent-review',
    'approval-current-version',
    'main-spec-after-archive',
  ],
  '4-team': [
    'why-metarepository',
    'six-roles-review',
    'repository-layouts',
    'gitlab-checks-agreement',
    'next-step-five',
  ],
  delivery: [
    'code-merged-sha',
    'scenarios-linked-checks',
    'tasks-confirmed-merged',
    'archive-updated',
    'main-spec-matches',
  ],
  architecture: [
    'two-options-assessed',
    'design-check-boundaries',
    'adr-complete',
    'adr-links-revisit',
    'design-sections-kept',
  ],
  testing: [
    'verification-columns',
    'expected-from-requirement',
    'core-cases-checked',
    'failure-question-recorded',
    'intentional-code-error',
  ],
  release: [
    'release-fields',
    'verification-link-commit',
    'return-path-tested',
    'post-release-decision',
    'learning-environment-named',
  ],
  observation: [
    'observation-facts-filled',
    'baseline-not-invented',
    'other-explanation-named',
    'decision-and-owner',
    'new-intent-named',
  ],
  sdd: [
    'requirement-implementation-verification',
    'proposal-and-delta-purpose',
    'validate-form-review-meaning',
    'standard-rules-steps',
    'next-metarepository',
  ],
  metarepo: [
    'task-identifies-context',
    'contract-filled',
    'head-matches-agreed-sha',
    'store-doctor-and-push',
    'proposal-behavior-scenarios',
    'change-requests-linked',
    'active-specs-and-archive',
    'release-confirmed-separately',
    'external-source-pointer',
  ],
};

const LEGACY_PROGRESS_KEY = /^[a-z]+-course:v1$/u;
const LEGACY_READING_KEY = /^[a-z]+-course-time:v1$/u;

export const isLegacyProgressKey = (key: string): boolean => LEGACY_PROGRESS_KEY.test(key);
export const isLegacyReadingKey = (key: string): boolean => LEGACY_READING_KEY.test(key);

type LegacyOrder = Readonly<Record<string, readonly string[]>>;

const isLegacyLesson = (order: LegacyOrder, lesson: string): boolean =>
  Object.hasOwn(order, lesson);

export type LegacyProgress = Readonly<{
  checked: Readonly<Record<string, readonly unknown[]>>;
  totals: Readonly<Record<string, unknown>>;
}>;

const isArrayValue = (value: unknown): value is readonly unknown[] => Array.isArray(value);
const isStoredSeconds = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
/** Entries of a stored record whose lessons the v1 order table knows; an unknown lesson voids the record. */
const knownLessons = (
  order: LegacyOrder,
  source: Readonly<Record<string, unknown>>,
): [string, unknown][] | null => {
  const entries: [string, unknown][] = [];
  for (const [lesson, value] of Object.entries(source)) {
    if (!isLegacyLesson(order, lesson)) return null;
    entries.push([lesson, value]);
  }
  return entries;
};

/** Known-lesson entries whose values all pass the guard; one failing value voids the record. */
const lessonEntries = <V>(
  order: LegacyOrder,
  source: Readonly<Record<string, unknown>>,
  keep: (value: unknown) => value is V,
): [string, V][] | null => {
  const entries: [string, V][] = [];
  for (const [lesson, value] of Object.entries(source)) {
    if (!isLegacyLesson(order, lesson) || !keep(value)) return null;
    entries.push([lesson, value]);
  }
  return entries;
};

const PART_NAMES = new Set(['checked', 'totals']);
interface LegacyParts {
  checked: Readonly<Record<string, unknown>>;
  totals: Readonly<Record<string, unknown>>;
}

/** The two fields of a legacy progress record; any other field name voids it. */
const legacyParts = (parsed: Readonly<Record<string, unknown>>): LegacyParts | null => {
  if (![...PART_NAMES].every((name) => Object.hasOwn(parsed, name))) return null;
  if (Object.keys(parsed).some((key) => !PART_NAMES.has(key))) return null;
  const { checked, totals } = parsed;
  return isRecord(checked) && isRecord(totals) ? { checked, totals } : null;
};

export const parseLegacyProgress = (
  raw: string,
  order: LegacyOrder = LEGACY_ORDER,
): LegacyProgress | null => {
  const parsed = parseObject(raw);
  if (!parsed) return null;
  const parts = legacyParts(parsed);
  if (!parts) return null;
  const checked = lessonEntries(order, parts.checked, isArrayValue);
  if (checked === null || checked.length === 0) return null;
  const totals = knownLessons(order, parts.totals);
  if (totals === null) return null;
  return { checked: Object.fromEntries(checked), totals: Object.fromEntries(totals) };
};

export const parseLegacyReading = (raw: string): Times | null => {
  const parsed = parseObject(raw);
  if (!parsed) return null;
  const entries = lessonEntries(LEGACY_ORDER, parsed, isStoredSeconds);
  return entries !== null && entries.length > 0 ? Object.fromEntries(entries) : null;
};

const validIndex = (raw: unknown, length: number): number | undefined => {
  const index = typeof raw === 'number' && Number.isInteger(raw) ? raw : undefined;
  return index !== undefined && index >= 0 && index < length ? index : undefined;
};

/** Marked indexes that point inside the current check list, in their stored order, without repeats. */
const pushMarkedName = (
  names: string[],
  index: number | undefined,
  namesOrder: readonly string[],
): void => {
  const name = index === undefined ? undefined : namesOrder[index];
  if (name && !names.includes(name)) names.push(name);
};

const survivingNames = (
  rawIndexes: readonly unknown[],
  namesOrder: readonly string[],
): string[] => {
  const names: string[] = [];
  for (const raw of rawIndexes)
    pushMarkedName(names, validIndex(raw, namesOrder.length), namesOrder);
  return names;
};

const totalsMatch = (total: unknown, namesOrder: readonly string[]): boolean =>
  typeof total === 'number' && total === namesOrder.length;

/** One lesson of a legacy record as a lesson with names, or nothing when its totals or marks are broken. */
const marksOneLesson = (
  legacy: LegacyProgress,
  lesson: string,
  namesOrder: readonly string[] | undefined,
): [string, readonly string[]] | undefined => {
  if (namesOrder === undefined) return undefined;
  const storedTotal = Object.hasOwn(legacy.totals, lesson);
  if (storedTotal && !totalsMatch(legacy.totals[lesson], namesOrder)) return undefined;
  const names = survivingNames(legacy.checked[lesson] ?? [], namesOrder);
  return names.length > 0 ? [lesson, names] : undefined;
};

export const convertLegacyProgress = (
  legacy: LegacyProgress,
  order: LegacyOrder = LEGACY_ORDER,
): Marks => {
  const entries: [string, readonly string[]][] = [];
  for (const lesson of Object.keys(legacy.checked)) {
    const marked = marksOneLesson(legacy, lesson, order[lesson]);
    if (marked !== undefined) entries.push(marked);
  }
  return Object.fromEntries(entries);
};
