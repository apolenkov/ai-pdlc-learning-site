import assert from 'node:assert/strict';

import { checkSpeech } from './caption-delivery-edits.ts';
import {
  type CaptionLanguage,
  type Cue,
  type ScreenCue,
  type TranslatedLanguage,
} from './caption-delivery-types.ts';

const MS_PER_SECOND = 1000;
const MIN_SCREEN_MS = 1500;
const MAX_EN_LINE_CHARS = 42;
const MAX_CAPTION_LINES = 2;
const SCREEN_SPEED_FACTOR = 20;
const STAMP_START = 11;
const STAMP_END = 23;

const stamp = (value: number): string =>
  new Date(value).toISOString().slice(STAMP_START, STAMP_END);

const screenText = (language: TranslatedLanguage, caption: string): string =>
  `${language === 'en' ? 'On screen: ' : 'על המסך: '}${caption}`;

const rightToLeft = (text: string): string =>
  text
    .split('\n')
    .map((line) => {
      const firstLetter = /\p{L}/u.exec(line)?.[0];
      return firstLetter && !/\p{Script=Hebrew}/u.test(firstLetter) ? `\u200f${line}` : line;
    })
    .join('\n');

interface RenderRow {
  start: number;
  end: number;
  text: string;
  id: string;
  timing: string;
}

interface ScreenCheck {
  readonly speech: Cue[];
  readonly language: TranslatedLanguage;
  readonly duration: number;
  readonly ids: Set<string>;
  readonly previousEnd: number;
}

interface ScreenRowResult {
  readonly row: RenderRow;
  readonly nextEnd: number;
}

const assertScreenTiming = (screen: ScreenCue, previousEnd: number, duration: number): void => {
  const { start, end, id } = screen;
  assert.ok(
    Number.isInteger(start) &&
      Number.isInteger(end) &&
      start >= previousEnd &&
      end <= duration &&
      end - start >= MIN_SCREEN_MS,
    `Invalid screen time for ${id}`,
  );
};

const assertScreenSource = (screen: ScreenCue, ids: ReadonlySet<string>): void => {
  assert.ok(
    /^[a-z0-9-]+$/u.test(screen.id) &&
      !ids.has(screen.id) &&
      screen.source.trim() &&
      screen.ru.trim(),
    `Invalid screen source for ${screen.id}`,
  );
};

const assertScreenCaptionLayout = (
  screen: ScreenCue,
  language: TranslatedLanguage,
  text: string,
): void => {
  const caption = language === 'en' ? screen.en : screen.he;
  const lines = text.split('\n');
  assert.ok(
    caption.trim() &&
      lines.length <= MAX_CAPTION_LINES &&
      lines.every(
        (line) =>
          line.trim() && (language !== 'en' || Array.from(line).length <= MAX_EN_LINE_CHARS),
      ) &&
      Array.from(text).length * MS_PER_SECOND <= SCREEN_SPEED_FACTOR * (screen.end - screen.start),
    `Invalid screen caption layout or speed for ${screen.id}/${language}`,
  );
};

const screenTextParts = (
  screen: ScreenCue,
  language: TranslatedLanguage,
  speech: readonly Cue[],
): { text: string; timing: string } => {
  const caption = language === 'en' ? screen.en : screen.he;
  const text = screenText(language, caption);
  assertScreenCaptionLayout(screen, language, text);
  const overlaps = speech.some((cue) => screen.start < cue.end && screen.end > cue.start);
  return { text, timing: overlaps ? ' line:8%' : '' };
};

const screenRowFor = (screen: ScreenCue, check: ScreenCheck): ScreenRowResult => {
  assertScreenTiming(screen, check.previousEnd, check.duration);
  assertScreenSource(screen, check.ids);
  check.ids.add(screen.id);
  const { text, timing } = screenTextParts(screen, check.language, check.speech);
  return {
    row: { start: screen.start, end: screen.end, text, id: `screen-${screen.id}`, timing },
    nextEnd: screen.end,
  };
};

interface ScreenRenderRequest {
  readonly speech: Cue[];
  readonly screens: ScreenCue[];
  readonly language: TranslatedLanguage;
  readonly duration: number;
}

const screenRowsFor = (request: ScreenRenderRequest): RenderRow[] => {
  const rows: RenderRow[] = [];
  const ids = new Set<string>();
  let previousEnd = 0;
  for (const screen of request.screens) {
    const checked = screenRowFor(screen, {
      speech: request.speech,
      language: request.language,
      duration: request.duration,
      ids,
      previousEnd,
    });
    rows.push(checked.row);
    previousEnd = checked.nextEnd;
  }
  return rows;
};

const identity = (value: string): string => value;

const renderRow = (row: RenderRow, format: (text: string) => string): string =>
  `${row.id ? `${row.id}\n` : ''}${stamp(row.start)} --> ${stamp(row.end)}${row.timing}\n${format(row.text)}\n`;

interface RenderRequest {
  readonly speech: Cue[];
  readonly screens: ScreenCue[];
  readonly language: CaptionLanguage;
  readonly duration: number;
}

export function render(request: RenderRequest): Buffer {
  const { speech, screens, language, duration } = request;
  checkSpeech(speech, duration, language);
  const format = language === 'he' ? rightToLeft : identity;
  const rows: RenderRow[] = speech.map((cue) => ({ ...cue, id: '', timing: '' }));
  if (language !== 'ru') rows.push(...screenRowsFor({ speech, screens, language, duration }));
  rows.sort((a, b) => a.start - b.start);
  return Buffer.from(`WEBVTT\n\n${rows.map((row) => renderRow(row, format)).join('\n')}`);
}
