#!/usr/bin/env node
// We check the header DOM and the animation commands; HyperFrames check verifies the geometry.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const current = readFileSync(`${root}/kit/kit.js`, 'utf8');
const original = readFileSync(resolve(root, '../../block-0a/film/kit/kit.js'), 'utf8');

function capture(code: string, options: object, manifest?: Scene) {
  const nodes: ElementStub[] = [],
    motion: unknown[][] = [];
  function element(tag: string): ElementStub {
    const el: ElementStub = {
      id: nodes.length,
      tag,
      style: {},
      children: [],
      attributes: {},
      innerHTML: '',
      appendChild(child) {
        this.children.push(child.id);
      },
      setAttribute(k, v) {
        this.attributes[k] = v;
      },
      querySelector(selector) {
        return (this.queries[selector] ||= element(selector));
      },
      queries: {},
      get firstChild() {
        return this.querySelector(':first-child');
      },
    };
    nodes.push(el);
    return el;
  }
  const record =
    (method: string) =>
    (target: ElementStub | ElementStub[], ...args: unknown[]) =>
      motion.push([method, Array.isArray(target) ? target.map((t) => t.id) : target.id, ...args]);
  const ctx: {
    window: {
      gsap: object;
      KIT_SCENES: { probe: Scene } | undefined;
      Kit?: { header(scene: object, options: object): void };
    };
    document: object;
    getComputedStyle: () => { getPropertyValue(key: string): string };
  } = {
    window: {
      gsap: { set: record('set') },
      KIT_SCENES: manifest ? { probe: manifest } : undefined,
    },
    document: { createElement: element },
    getComputedStyle: () => ({ getPropertyValue: (key) => (key.includes('dur') ? '0.5' : key) }),
  };
  vm.runInNewContext(code, ctx);
  const S = {
    id: 'probe',
    root: element('root'),
    tl: { set: record('tl.set'), to: record('to'), fromTo: record('fromTo') },
  };
  const kit = ctx.window.Kit;
  if (kit === undefined) throw new Error('kit.js не определил window.Kit');
  kit.header(S, options);
  return JSON.stringify({
    nodes: nodes.map(({ id, tag, style, children, attributes, innerHTML, className }) => ({
      id,
      tag,
      style,
      children,
      attributes,
      innerHTML,
      className,
    })),
    motion,
  });
}

await test('default step header keeps the current step wording and the block-0a animation commands', () => {
  // block-0a — hand-published copy (variant H in video/_shared/KIT.md): its header still uses
  // the old "Part N ·" and "parts a–b" labels. Other videos are built from the shared source, where
  // the step label is "Step N" or "Step N of T", groups are "steps a–b", and "Done" sometimes has a counter.
  // The copy's text is pinned by the sha of its body, so we check the DOM against the active contract, and the animation
  // commands — still byte-for-byte against block-0a: they did not change when the labels changed.
  for (const enter of [false, true]) {
    for (const step of Array.from({ length: 14 }, (_, i) => i + 1)) {
      const o = { step, total: 14, duration: 4, enter, progress: [0, 0] };
      const actual: Snapshot = JSON.parse(capture(current, o));
      const legacy: Snapshot = JSON.parse(capture(original, o));
      assert.deepEqual(
        actual.motion,
        legacy.motion,
        `step ${step}, enter ${String(enter)}: animation commands changed`,
      );
      const label = labelOf(actual.nodes);
      const left = step >= 14 ? 'последний шаг' : `осталось ${14 - step}`;
      assert.match(
        label,
        new RegExp(`^<b>Шаг ${step}(?: из 14)?</b><span> · ${left}</span>$`),
        `step ${step}, enter ${String(enter)}`,
      );
      const groups = actual.nodes.filter((n) => n.className === 'k-pl').map((n) => n.innerHTML);
      assert.deepEqual(
        groups,
        ['<b>На компьютере</b><span>шаги 1–7</span>', '<b>В GitLab</b><span>шаги 8–14</span>'],
        `step ${step}, enter ${String(enter)}: group labels`,
      );
      assert.equal(
        actual.nodes.filter((n) => n.className === 'k-sg').length,
        14,
        `step ${step}, enter ${String(enter)}: chips`,
      );
    }
    for (const mode of ['intro', 'done']) {
      const o = { step: null, mode, duration: 6, enter };
      const actual: Snapshot = JSON.parse(capture(current, o));
      const legacy: Snapshot = JSON.parse(capture(original, o));
      assert.deepEqual(
        actual.motion,
        legacy.motion,
        `${mode}, enter ${String(enter)}: animation commands changed`,
      );
      const label = labelOf(actual.nodes);
      if (mode === 'intro')
        assert.equal(
          label,
          '<b>14 шагов в двух частях</b>',
          `intro, enter ${String(enter)}: label`,
        );
      else
        assert.match(
          label,
          /^<b>Готово(?:: 14 из 14)?<\/b>$/,
          `done, enter ${String(enter)}: label`,
        );
    }
  }
});

await test('parts header reads manifest, shows one chip per part and the scene title without old groups', () => {
  const scenes = JSON.parse<Scene[]>(readFileSync(`${root}/scenes.json`, 'utf8')).filter(
    (s) => s.n && s.step,
  ); // parts only: the intro and the finale have their own header modes
  for (const scene of scenes) {
    const output = capture(current, {}, scene);
    const { nodes }: Snapshot = JSON.parse(output);
    const total = scene.header.total;
    assert.equal(nodes.filter((n) => n.className === 'k-sg').length, total);
    assert.equal(nodes.filter((n) => n.className === 'k-pr').length, 1);
    // Published part-label variants: "Part N of T" (A), "Part N ·" (B/D/F), "Part N" (C/E/G).
    assert(
      nodes.some((n) =>
        new RegExp(`^<b>Часть ${scene.n}(?: ·| из ${total})?</b>$`).test(n.innerHTML),
      ),
      `scene ${scene.n}: no part title`,
    );
    const chapter = nodes.find((n) => n.innerHTML === `<b>${scene.title}</b>`);
    assert(chapter, `scene ${scene.n}: no scene title`);
    const step = nodes.find((n) => n.className === 'k-step');
    if (step === undefined) throw new Error('снимок без чипа .k-step');
    assert(step.children.includes(chapter.id), 'chapter belongs to the part counter, not chip 1');
    assert.doesNotMatch(output, /На компьютере|В GitLab|Шаг|шагов|шаги/);
  }
});

interface ElementStub {
  id: number;
  tag: string;
  style: object;
  children: number[];
  attributes: Record<string, string>;
  innerHTML: string;
  className?: string;
  appendChild(child: ElementStub): void;
  setAttribute(k: string, v: string): void;
  querySelector(selector: string): ElementStub;
  queries: Record<string, ElementStub>;
  firstChild: ElementStub;
}
interface Snapshot {
  nodes: Pick<ElementStub, 'id' | 'className' | 'innerHTML' | 'children'>[];
  motion: unknown[][];
}

/** Header label (.k-hs) of a snapshot; fails with a clear message when the node is absent. */
const labelOf = (nodes: Snapshot['nodes']): string => {
  const hs = nodes.find((n) => n.className === 'k-hs');
  if (hs === undefined) throw new Error('снимок без узла шапки .k-hs');
  return hs.innerHTML;
};
interface Scene {
  n: number;
  step?: number;
  title: string;
  header: { total: number };
}

declare const JSON: { parse<T>(text: string): T; stringify: JSON['stringify'] };
