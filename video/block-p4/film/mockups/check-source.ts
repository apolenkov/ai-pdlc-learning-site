import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { scene03, scene05 } from './scene-data.ts';
const base = fileURLToPath(new URL('.', import.meta.url));
const source = (path: string) => readFileSync(base + path, 'utf8');
interface Hold {
  id: string;
  stationaryHold: number;
  words: number;
}
interface Snapshots {
  'scene-03': { states: Hold[]; midpoints: number[] };
  'scene-05': { states: Hold[]; midpoints: number[] };
  'title-05': { times: number[] };
}
const isSnapshots = (value: unknown): value is Snapshots => {
  const record = (item: unknown): item is Record<string, unknown> =>
    typeof item === 'object' && item !== null;
  const numbers = (item: unknown) =>
    Array.isArray(item) && item.every((n) => typeof n === 'number');
  const hold = (item: unknown) =>
    record(item) &&
    typeof item.id === 'string' &&
    typeof item.stationaryHold === 'number' &&
    typeof item.words === 'number';
  if (!record(value)) return false;
  const scenes = ['scene-03', 'scene-05'].every((name) => {
    const scene = value[name];
    return (
      record(scene) &&
      Array.isArray(scene.states) &&
      scene.states.every(hold) &&
      numbers(scene.midpoints)
    );
  });
  const title = value['title-05'];
  return scenes && record(title) && numbers(title.times);
};
const manifest: unknown = JSON.parse(source('snapshot-times.json'));
assert.ok(isSnapshots(manifest), 'snapshot-times.json: неожиданная форма');
const guide = source('../../../../docs/pages/sdlc-development/guides/metarepository.md');
const text = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
assert.equal(scene05.length, 8);
assert.deepEqual([...new Set(scene03.map((s) => s.step))], [0, 1, 2, 3, 4, 5]);
for (const name of ['03', '05'] as const) {
  const html = source(`scene-${name}/index.html`);
  const timeline = source(`scene-${name}/timeline.js`);
  assert.match(html, /<script src="timeline\.js"><\/script>/);
  assert.match(html, /gsap\.timeline\(\{paused: true\}\)/);
  assert.match(html, new RegExp(`window.__timelines\\['p4-mock-${name}'\\] = tl`));
  assert.doesNotMatch(
    html + timeline,
    /<audio|S\.t\(|S\.end\(|Math\.random|Date\.now|fetch\(|setTimeout/,
  );
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const assetPath = match[1];
    assert.ok(assetPath !== undefined, 'asset reference must contain a path');
    assert.ok(!assetPath.includes('..') && !/^https?:/.test(assetPath), assetPath);
  }
  for (const state of manifest[`scene-${name}`].states)
    assert.ok(state.stationaryHold >= state.words / 3 + 1 - 1e-6, state.id);
}
const commandChecks: [id: string, ui: string, command: string][] = [
  ['branch', 'Create Branch', 'switch -c'],
  ['stage', 'Stage Changes', ' add '],
  ['commit', 'Commit', ' commit '],
  ['push', 'Publish Branch/Push', ' push '],
];
for (const [id, ui, command] of commandChecks) {
  const state = scene03.find((item) => item.id === id);
  assert.ok(state, `scene 03 is missing ${id}`);
  assert.ok(state.html.indexOf(`В GitLab: ${ui}`) < state.html.indexOf('В терминале:'));
  const commandHtml = /<pre class="command">(.*?)<\/pre>/.exec(state.html)?.[1];
  assert.ok(commandHtml, `scene ${id} is missing the command block`);
  const cmd = text(commandHtml);
  assert.ok(cmd.includes(command));
  assert.ok(guide.includes(cmd), cmd);
}
const registerState = scene03.find((s) => s.id === 'register');
assert.ok(registerState, 'scene 03 is missing register');
const register = registerState.html;
assert.ok(register.includes('В терминале:'));
assert.ok(!register.includes('В GitLab:'));
assert.equal(
  (
    scene03
      .map((s) => s.html)
      .join('')
      .match(/git pull/g) ?? []
  ).length,
  1,
);
assert.ok(scene03.findIndex((s) => s.id === 'mkdir') < scene03.findIndex((s) => s.id === 'config'));
assert.ok(scene03.findIndex((s) => s.id === 'config') < scene03.findIndex((s) => s.id === 'init'));
const joinState = scene05.find((s) => s.id === 'join');
assert.ok(joinState, 'scene 05 is missing join');
assert.ok(joinState.html.includes('Все MR кода и статусов слиты'));
const title = source('../compositions/scene-t5.html');
const leadMatch = /y: 670[^\n]*text: "([^"]+)"/.exec(title);
assert.ok(leadMatch, 'scene-t5.html: нет строки lead у y: 670');
const lead = leadMatch[1];
assert.ok(lead !== undefined, 'scene-t5.html: пустая группа захвата lead');
assert.equal(lead, 'Планирование · код и статусы · архив');
assert.match(title, /const DURATION = 2;/);
assert.match(title, /duration: 0\.3[^\n]*DURATION - 0\.3/);
const leadWords = lead.split(/\s+/).filter((s) => /[\p{L}\p{N}]/u.test(s)).length;
const titles = [...title.matchAll(/Kit\.kinetic\(S,[^\n]*text: "([^"]+)"/g)]
  .map((m) => m[1])
  .join(' ');
const allWords = titles.split(/\s+/).filter((s) => /[\p{L}\p{N}]/u.test(s)).length;
assert.equal(leadWords, 5);
assert.equal(allWords, 11);
const harness = source('title-05/index.html');
assert.match(harness, /data-composition-src="compositions\/scene-t5.html"/);
assert.ok(!harness.includes(lead));
assert.ok(!harness.includes('<audio'));
console.log(
  'PASS: source contracts, relative assets, command provenance, deterministic timeline, mock reading holds. Not a visual PASS.',
);
console.log(
  `STOP title-05 reading: exact lead «${lead}»; ${leadWords} words need ${(leadWords / 3 + 1).toFixed(3)}s; full ${allWords} words need ${(allWords / 3 + 1).toFixed(3)}s; static hold 1.700s. Duration stays 2s.`,
);
for (const name of ['scene-03', 'scene-05'] as const)
  console.log(`${name}: ${manifest[name].midpoints.join(',')}`);
console.log(`title-05: ${manifest['title-05'].times.join(',')}`);
