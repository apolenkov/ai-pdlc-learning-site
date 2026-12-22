import type { Page } from 'puppeteer-core';

import { bundleTestScript } from '../../lib/browser-test-support.ts';
import type * as PhoneText from './phone-text-browser.ts';
import type { ScaleMode } from './phone-text-browser.ts';

export type { ScaleMode } from './phone-text-browser.ts';

declare global {
  var phoneText: typeof PhoneText;
}

const PHONE_HEIGHT = 740;

/** Give the page the checks of phone-text-browser.ts. Call it before the first navigation. */
export const installPhoneText = async (page: Page): Promise<void> => {
  const script = await bundleTestScript('scripts/site/layout/phone-text-browser.ts', 'phoneText');
  // The bundle declares a `var` inside the injected function scope, so it is published by name.
  await page.evaluateOnNewDocument(`${script}\nglobalThis.phoneText = phoneText;`);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
};

export const setPhoneWidth = (page: Page, width: number): Promise<void> =>
  page.setViewport({ width, height: PHONE_HEIGHT, isMobile: true, hasTouch: true });

/**
 * Three ways a phone enlarges text. `adjust`: Chrome multiplies every font size and the layout keeps its
 * lengths. `root`: the reader's default font size grows, and rem lengths grow with it. `frozen`: an in-app
 * browser grows the letters while the line boxes keep their height, the harshest of the three.
 */
export const applyTextScale = (page: Page, mode: ScaleMode, percent: number): Promise<void> =>
  page.evaluate((how, value) => phoneText.applyScale(how, value), mode, percent);

export const phoneProblems = (page: Page, mode: ScaleMode): Promise<string[]> =>
  page.evaluate((how) => {
    scrollTo(0, 0);
    return phoneText.findProblems(how);
  }, mode);

export const splitWords = (page: Page): Promise<string[]> =>
  page.evaluate(() => phoneText.findSplitWords());
