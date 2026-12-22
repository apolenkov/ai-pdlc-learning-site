import {
  attachHebrewPrefix,
  findTranslation,
  localizeHebrewText,
  type TranslationDictionary,
} from './core.ts';
import { englishDynamicText } from './dynamic-text.ts';

const PROTECTED_ELEMENTS = new Set(['code', 'pre', 'script', 'style', 'textarea']);
const TRANSLATABLE_ATTRIBUTES = [
  'alt',
  'aria-description',
  'aria-label',
  'content',
  'data-label',
  'placeholder',
  'title',
] as const;
type TranslationState = {
  text: WeakMap<Text, string>;
  literals: WeakMap<Element, string>;
  attributes: WeakMap<Element, Map<string, string>>;
  locale: string;
  translateDynamicText?: DynamicTextTranslator;
};
type DynamicTextTranslator = (value: string) => string | undefined;
export type RuntimeTranslationOptions = {
  locale?: string;
  translateDynamicText?: DynamicTextTranslator;
};
declare global {
  interface Window {
    courseEnglishDictionary?: TranslationDictionary;
  }
}

/**
 * Translate a marked prompt or template as one block. Page enhancements may split its text
 * into several nodes (for example, a span around `--`), so per-node lookup cannot find it.
 */
const translateLiteralBlock = (
  literal: Element,
  dictionary: TranslationDictionary,
  state: TranslationState,
): boolean => {
  const target = literal.matches('pre')
    ? (literal.querySelector(':scope > code') ?? literal)
    : literal;
  const text = target.textContent ?? '';
  if (state.literals.get(target) === text) return true;
  const found = findTranslation(text, dictionary);
  if (found === undefined) return false;
  const translation = state.locale === 'he' ? localizeHebrewText(found) : found;
  if (translation === text) return false;
  target.textContent = translation;
  state.literals.set(target, translation);
  return true;
};

const isSvgTextNode = (parent: Element): boolean =>
  parent.closest('text') !== null && parent.closest('svg') !== null;

const isBeforeCode = (node: Text): boolean => {
  let next = node.nextSibling;
  while (next && next.nodeType === Node.TEXT_NODE && !(next.textContent ?? '').trim())
    next = next.nextSibling;
  return next instanceof Element && next.localName === 'code';
};

const translateTextNode = (
  node: Text,
  dictionary: TranslationDictionary,
  state: TranslationState,
): void => {
  const parent = node.parentElement;
  if (!parent) return;
  const translatableLiteral = parent.closest(
    'pre[data-i18n-pre="prompt"], pre[data-i18n-pre="template"], code[data-i18n-inline="prompt"]',
  );
  const protectedAncestor = parent.closest([...PROTECTED_ELEMENTS].join(','));
  if (protectedAncestor && !translatableLiteral) return;
  if (translatableLiteral && translateLiteralBlock(translatableLiteral, dictionary, state)) return;
  if (state.text.get(node) === node.data) return;
  const found = findTranslation(node.data, dictionary) ?? state.translateDynamicText?.(node.data);
  let next = node.data;
  if (found !== undefined) {
    const translated =
      state.locale === 'he' ? localizeHebrewText(found, isSvgTextNode(parent)) : found;
    const leading = /^\s*/u.exec(node.data)?.[0] ?? '';
    const trailing = /\s*$/u.exec(node.data)?.[0] ?? '';
    next = leading + translated + trailing;
  } else if (state.locale === 'he') {
    next = localizeHebrewText(node.data, isSvgTextNode(parent));
  }
  if (state.locale === 'he' && isBeforeCode(node)) next = attachHebrewPrefix(next);
  if (next !== node.data) node.data = next;
  state.text.set(node, node.data);
};

const translateElementAttributes = (
  element: Element,
  dictionary: TranslationDictionary,
  state: TranslationState,
): void => {
  const attributes: string[] = [...TRANSLATABLE_ATTRIBUTES];
  if (element instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(element.type)) {
    attributes.push('value');
  }
  for (const name of attributes) {
    const value = element.getAttribute(name);
    if (value === null) continue;
    if (state.attributes.get(element)?.get(name) === value) continue;
    const found = findTranslation(value, dictionary) ?? state.translateDynamicText?.(value);
    if (found !== undefined || state.locale === 'he') {
      const translation =
        state.locale === 'he' ? localizeHebrewText(found ?? value) : (found ?? value);
      if (translation === value) continue;
      element.setAttribute(name, translation);
      let translatedValues = state.attributes.get(element);
      if (!translatedValues) {
        translatedValues = new Map();
        state.attributes.set(element, translatedValues);
      }
      translatedValues.set(name, translation);
    }
  }
};

const translateNode = (
  node: Node,
  dictionary: TranslationDictionary,
  state: TranslationState,
): void => {
  if (node instanceof Text) {
    translateTextNode(node, dictionary, state);
    return;
  }
  if (!(node instanceof Element)) return;
  const translatableLiteral = node.closest(
    'pre[data-i18n-pre="prompt"], pre[data-i18n-pre="template"], code[data-i18n-inline="prompt"]',
  );
  if (node.closest([...PROTECTED_ELEMENTS].join(',')) && !translatableLiteral) return;
  translateElementAttributes(node, dictionary, state);
  const walker = node.ownerDocument.createTreeWalker(
    node,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  // Collect first: translating a literal block replaces its text nodes, and a walker cannot
  // continue from a detached node.
  const descendants: Node[] = [];
  for (let next = walker.nextNode(); next; next = walker.nextNode()) descendants.push(next);
  for (const descendant of descendants) {
    if (descendant instanceof Text) translateTextNode(descendant, dictionary, state);
    else if (
      descendant instanceof Element &&
      (!descendant.closest([...PROTECTED_ELEMENTS].join(',')) ||
        descendant.matches(
          'pre[data-i18n-pre="prompt"], pre[data-i18n-pre="template"], code[data-i18n-inline="prompt"]',
        ))
    )
      translateElementAttributes(descendant, dictionary, state);
  }
};

/** Translate browser-rendered labels and keep later interactive UI in the selected language. */
export const installRuntimeTranslation = (
  dictionary?: TranslationDictionary,
  root: ParentNode = document,
  options: RuntimeTranslationOptions = {},
): MutationObserver | undefined => {
  const documentLocale =
    root instanceof Document ? root.documentElement.lang : root.ownerDocument?.documentElement.lang;
  const locale = options.locale ?? documentLocale ?? 'en';
  const translations =
    dictionary ?? (locale === 'en' ? (window.courseEnglishDictionary ?? {}) : {});
  if (documentLocale === 'ru' || locale === 'ru' || Object.keys(translations).length === 0)
    return undefined;
  const target = root instanceof Document ? root.documentElement : root;
  const dynamicText =
    options.translateDynamicText ??
    (locale === 'en' ? (value: string) => englishDynamicText(value, translations) : undefined);
  const state: TranslationState = {
    text: new WeakMap(),
    literals: new WeakMap(),
    attributes: new WeakMap(),
    locale,
    ...(dynamicText ? { translateDynamicText: dynamicText } : {}),
  };
  translateNode(target, translations, state);
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'characterData' && record.target instanceof Text)
        translateTextNode(record.target, translations, state);
      for (const node of record.addedNodes) translateNode(node, translations, state);
      if (record.type === 'attributes' && record.target instanceof Element) {
        if (record.attributeName === 'data-i18n-pre' || record.attributeName === 'data-i18n-inline')
          translateNode(record.target, translations, state);
        else translateElementAttributes(record.target, translations, state);
      }
    }
  });
  observer.observe(target, {
    attributes: true,
    attributeFilter: [...TRANSLATABLE_ATTRIBUTES, 'value', 'data-i18n-pre', 'data-i18n-inline'],
    characterData: true,
    childList: true,
    subtree: true,
  });
  return observer;
};
