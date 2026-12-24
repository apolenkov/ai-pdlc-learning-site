import type { TranslationDictionary } from '../core.ts';
import { findTranslation } from '../core.ts';
import { installRuntimeTranslation } from '../runtime.ts';
import { hebrewDynamicText } from './text/dynamic-text.ts';

declare global {
  interface Window {
    courseHebrewDictionary?: TranslationDictionary;
  }
}

const dictionary = window.courseHebrewDictionary ?? {};

installRuntimeTranslation(dictionary, document, {
  locale: 'he',
  translateDynamicText: (value) =>
    hebrewDynamicText(value, (phrase) => findTranslation(phrase, dictionary)),
});
