// Moving marks and reading time from the v1 storage keys: the order table is frozen at v1 and never follows content edits.
import { isKnownLesson, type Marks, type Times } from './progress.ts';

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
  i1: [
    'problem-user-words',
    'outcome-describes-change',
    'impact-number',
    'measurement-method-deadline',
    'writer-and-approver',
  ],
  i2: [
    'affected-people-parts',
    'explicit-non-goals',
    'constraints-named',
    'open-question-addressee',
    'structure-vs-meaning',
  ],
  i3: [
    'standalone-changes',
    'no-calendar-promises',
    'change-identifiers',
    'meaningful-dependencies',
    'risk-response-plan',
    'plan-roles',
  ],
  i4: [
    'linter-structure',
    'meaning-checked',
    'comments-resolved',
    'single-approval',
    'handoff-recorded',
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

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const parseObject = (raw: string): Readonly<Record<string, unknown>> | null => {
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export type LegacyProgress = Readonly<{
  checked: Readonly<Record<string, readonly unknown[]>>;
  totals: Readonly<Record<string, unknown>>;
}>;

export const parseLegacyProgress = (raw: string): LegacyProgress | null => {
  const parsed = parseObject(raw);
  if (!parsed) return null;
  const keys = Object.keys(parsed);
  if (
    !Object.hasOwn(parsed, 'checked') ||
    !Object.hasOwn(parsed, 'totals') ||
    keys.some((key) => key !== 'checked' && key !== 'totals')
  )
    return null;
  const checkedValue = parsed.checked;
  const totalsValue = parsed.totals;
  if (!isRecord(checkedValue) || !isRecord(totalsValue)) return null;
  const checked: [string, readonly unknown[]][] = [];
  for (const [lesson, marks] of Object.entries(checkedValue)) {
    if (!isKnownLesson(lesson) || !Array.isArray(marks)) return null;
    checked.push([lesson, marks]);
  }
  if (checked.length === 0) return null;
  const totals: [string, unknown][] = [];
  for (const [lesson, total] of Object.entries(totalsValue)) {
    if (!isKnownLesson(lesson)) return null;
    totals.push([lesson, total]);
  }
  return { checked: Object.fromEntries(checked), totals: Object.fromEntries(totals) };
};

export const parseLegacyReading = (raw: string): Times | null => {
  const parsed = parseObject(raw);
  if (!parsed) return null;
  const entries: [string, number][] = [];
  for (const [lesson, seconds] of Object.entries(parsed)) {
    if (!isKnownLesson(lesson)) return null;
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) return null;
    entries.push([lesson, seconds]);
  }
  return entries.length > 0 ? Object.fromEntries(entries) : null;
};

export const convertLegacyProgress = (legacy: LegacyProgress): Marks => {
  const entries: [string, readonly string[]][] = [];
  for (const [lesson, rawIndexes] of Object.entries(legacy.checked)) {
    const order = LEGACY_ORDER[lesson];
    if (!order) continue;
    if (Object.hasOwn(legacy.totals, lesson)) {
      const total = legacy.totals[lesson];
      if (typeof total !== 'number' || total !== order.length) continue;
    }
    const names: string[] = [];
    for (const raw of rawIndexes) {
      if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw >= order.length)
        continue;
      const name = order[raw];
      if (name && !names.includes(name)) names.push(name);
    }
    if (names.length > 0) entries.push([lesson, names]);
  }
  return Object.fromEntries(entries);
};

export const convertLegacyReading = (legacy: Times): Times => legacy;
