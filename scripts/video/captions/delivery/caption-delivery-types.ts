export const CAPTION_LANGUAGES = ['ru', 'en', 'he'] as const;
export type CaptionLanguage = (typeof CAPTION_LANGUAGES)[number];
export type CaptionFiles = Record<CaptionLanguage, string>;
export interface Cue {
  start: number;
  end: number;
  text: string;
}
export type ScreenCue = Omit<Cue, 'text'> & {
  id: string;
  en: string;
  he: string;
  source: string;
  ru: string;
};
export const TRANSLATED_LANGUAGES = ['en', 'he'] as const;
export type TranslatedLanguage = (typeof TRANSLATED_LANGUAGES)[number];
export interface SpeechEdit {
  before: string;
  text: string;
}
export type SpeechEdits = Record<string, Partial<Record<TranslatedLanguage, SpeechEdit>>>;
export interface Edits {
  screen: ScreenCue[];
  pairs: Record<string, { ru: string; en: string }>;
  speech: SpeechEdits;
}
export type Edition = Record<CaptionLanguage, { file: string; bytes: Buffer }>;
export interface SpeechTracks {
  readonly ru: Cue[];
  readonly en: Cue[];
  readonly he: Cue[];
}
