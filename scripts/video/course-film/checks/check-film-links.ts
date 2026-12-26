// Browser walk over a built site (PAGES_WITH_VIDEO=1 npm run build:site, then a static server on dist/site):
// every lesson film opens with one inline main player, and the extra films of a lesson stay in their slots. The pages
// of the stages list the lessons and show no film. For the intent films the gate also requires muted playback to
// advance, a loaded caption track with parsed cues, chapters and a loaded poster; no width may overflow horizontally.
//   node scripts/video/course-film/checks/check-film-links.ts [baseUrl=http://localhost:4194] [--course=all|analysis|intent]
// Needs the agent-browser CLI (AGENT_BROWSER_SESSION set by the caller); exits 1 when a page fails.
// --course=intent walks the intent lessons only; it needs their films in the build. A release runs the default both.
// The analysis pass only checks readiness and placement; it does not claim playback or track checks.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

import { STEPS_INTENT } from '../../../../docs/pages/sdlc-development/route-strip/steps.ts';
import { GUIDE_VIDEOS } from '../../player/guide-video/guide-video.ts';

const args = process.argv.slice(2);
const base = (args.find((arg) => !arg.startsWith('--')) ?? 'http://localhost:4194').replace(
  /\/$/u,
  '',
);
const course = args.find((arg) => arg.startsWith('--course='))?.split('=')[1] ?? 'all';
assert.ok(['all', 'analysis', 'intent'].includes(course), `unknown course: ${course}`);
const walkAnalysis = course !== 'intent';
const walkIntent = course !== 'analysis';
const VIEWPORTS: { width: number; height: number }[] = [
  { width: 1440, height: 900 },
  { width: 1024, height: 900 },
  { width: 390, height: 844 },
];

/** A caption track is usable only when the browser finished loading it and parsed real cues; 404 or a broken VTT is ERROR with cues null.
 * The player probe embeds this one function by `toString()`, so it must not call anything outside itself. */
export const trackOk = (element: unknown): boolean => {
  if (!element || typeof element !== 'object') return false;
  // An HTMLTrackElement carries readyState, while the parsed cues live on its TextTrack (Chrome has no TextTrack.readyState).
  const wrapped = 'track' in element ? element.track : undefined;
  const source = wrapped ?? element;
  if (typeof source !== 'object') return false;
  const ready = [element, source].filter(
    (where): where is object & Record<'readyState', unknown> => 'readyState' in where,
  );
  const holders = [source, element].filter(
    (where): where is object & Record<'cues', unknown> => 'cues' in where,
  );
  const cues = holders[0]?.cues;
  return (
    ready[0]?.readyState === 2 &&
    !!cues &&
    typeof cues === 'object' &&
    'length' in cues &&
    typeof cues.length === 'number' &&
    cues.length > 0
  );
};

const ab = (...command: string[]): string =>
  execFileSync('agent-browser', command, { encoding: 'utf8', timeout: 90_000 }).trim();
const evaluate = (js: string): unknown => {
  let value: unknown = ab('eval', js);
  while (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      break;
    }
  }
  return value;
};
const isProbeResult = (value: unknown): value is { ok: boolean; why: string } =>
  !!value &&
  typeof value === 'object' &&
  'ok' in value &&
  typeof value.ok === 'boolean' &&
  'why' in value &&
  typeof value.why === 'string';
const open = (path: string): void => {
  ab('open', `${base}${path}`);
  ab('wait', '2500');
};

/**
 * Player probe. With `withPlay` it loads the caption track (hidden mode), waits for its readyState, starts muted
 * playback, waits for time to advance and verifies the poster image really loads. `trackOk` is embedded by
 * `toString()` so this probe and the unit test enforce exactly the same caption contract.
 */
export const PLAYER = (id: string, withPlay = false): string => `
(async()=>{
  const s=document.getElementById(${JSON.stringify(id)});
  if(!s)return {ok:false,why:'no #${id}'};
  const v=s.querySelector('video');
  if(!v)return {ok:false,why:'no video'};
  await new Promise(r=>{if(v.readyState>=1)return r();v.addEventListener('loadedmetadata',r,{once:true});setTimeout(r,6000)});
  const track=v.querySelector('track');
  let trackLive=(${trackOk.toString()})(track);
  let playOk=false;
  let posterLive=!!v.getAttribute('poster');
  if(${withPlay ? 'true' : 'false'}){
    if(track){try{(track.track??track).mode='hidden'}catch(e){};const until=Date.now()+3000;while(track.readyState<2&&Date.now()<until){await new Promise(r=>setTimeout(r,100));}}
    v.muted=true;try{await v.play()}catch(e){};await new Promise(r=>setTimeout(r,900));
    trackLive=(${trackOk.toString()})(track);
    playOk=!v.paused&&v.currentTime>0.2&&trackLive;
    const posterUrl=v.getAttribute('poster');
    posterLive=!!posterUrl&&await new Promise(r=>{try{const img=new Image();img.onload=()=>r(img.naturalWidth>0);img.onerror=()=>r(false);img.src=posterUrl}catch(e){r(false)}});
  }
  const chapters=s.querySelectorAll('button[data-chapter]').length;
  const top=Math.round(s.getBoundingClientRect().top);
  const ok=v.readyState>=1&&!v.error&&top>=0&&top<innerHeight*0.6&&(${withPlay ? '(playOk&&chapters>0&&posterLive)' : 'true'});
  return JSON.stringify({ok,why:'ready='+v.readyState+' top='+top+' dur='+Math.round(v.duration)+' play='+v.currentTime.toFixed(1)+' track='+trackLive+' chapters='+chapters+' poster='+posterLive});
})()`;

const ANALYSIS_PLACEMENT = `JSON.stringify({
  ok: document.querySelectorAll('.lesson-goal > #lesson-video').length === 1
    && document.querySelectorAll('[id="lesson-video"]').length === 1
    && !document.querySelector('.lesson-video a[href*=".mp4"]')
    && [...document.querySelectorAll('script[id^="guide-video-chapters"][data-slot]')].every(data =>
      document.getElementById(data.dataset.slot)?.contains(document.getElementById('lesson-video-' + data.dataset.id))),
  why: 'expected one inline primary player, extra players in their slots, and no video-file links'
})`;

const INTENT_STEP_PLACEMENT = `JSON.stringify({
  ok: document.querySelectorAll('.lesson-goal > #lesson-video').length === 1
    && document.querySelectorAll('[id="lesson-video"]').length === 1
    && !document.querySelector('.lesson-video a[href*=".mp4"]'),
  why: 'expected one inline main player in the lesson goal and no video-file links'
})`;

type Problems = { page: string; problems: string[] }[];
const fail = (problems: Problems, page: string, text: string): void => {
  const found = problems.find((item) => item.page === page);
  if (found) found.problems.push(text);
  else problems.push({ page, problems: [text] });
};
const overflow = (problems: Problems, page: string, label: string): void => {
  const value = evaluate(`JSON.stringify(document.documentElement.scrollWidth-innerWidth)`);
  assert.ok(typeof value === 'number', 'Horizontal overflow probe must return a number');
  if (value > 0) fail(problems, `${page} ${label}`, `horizontal overflow ${value}px`);
};
/** The route label must be visible and must not cover the recorded picture. */
interface RouteLabelCheck {
  problems: Problems;
  page: string;
  id: string;
  label: string;
}

const checkRouteLabel = ({ problems, page, id, label }: RouteLabelCheck): void => {
  const labels = evaluate(`JSON.stringify((() => {
    const section = document.getElementById(${JSON.stringify(id)});
    const video = section?.querySelector('video');
    if (!video) return { ok: false, why: 'no video for route-label geometry' };
    const recorded = video.getBoundingClientRect();
    const visible = [...section.querySelectorAll('.lesson-video__corner')]
      .filter(element => {
        const style = getComputedStyle(element);
        return element.getClientRects().length && !element.hidden
          && style.display !== 'none' && style.visibility === 'visible' && Number(style.opacity) > 0;
      });
    const covering = visible.find(element => {
      const box = element.getBoundingClientRect();
      return Math.min(box.right, recorded.right) - Math.max(box.left, recorded.left) > 1
        && Math.min(box.bottom, recorded.bottom) - Math.max(box.top, recorded.top) > 1;
    });
    return { ok: visible.length > 0 && !covering,
      why: !visible.length ? 'no visible route label'
        : covering ? 'route label covers recorded video pixels' : 'route label outside recorded frame' };
  })())`);
  assert.ok(isProbeResult(labels), 'Route-label geometry must return ok and why');
  if (!labels.ok) fail(problems, `${page} ${label}`, labels.why);
};

/** One player on the page that is open: it loads, and with `withPlay` it also plays and shows its label. */
interface PlayerCheck {
  problems: Problems;
  page: string;
  id: string;
  label: string;
  withPlay?: boolean;
}

const checkPlayer = ({ problems, page, id, label, withPlay = true }: PlayerCheck): void => {
  const result = evaluate(PLAYER(id, withPlay));
  assert.ok(isProbeResult(result), 'Player probe must return ok and why');
  if (!result.ok) fail(problems, `${page} ${label}`, result.why);
  checkRouteLabel({ problems, page, id, label });
};
/** Pages of the lessons that have a film of their own, by the course that holds the lesson. */
export const filmPages = (of: 'analysis' | 'intent'): string[] => {
  const intent = new Set(
    STEPS_INTENT.filter((step) => step.course === 'intent').map((step) => `guides/${step.href}`),
  );
  return GUIDE_VIDEOS.filter((spec) => !spec.extra)
    .map((spec) => spec.page)
    .filter((page) => intent.has(page) === (of === 'intent'));
};

/** The page that lists a course: it must show no film of its own. */
const COURSE_LIST = { analysis: 'guides/index.html', intent: 'guides/intent.html' } as const;
/** What a lesson page must look like before its player is probed. */
const PLACEMENT = { analysis: ANALYSIS_PLACEMENT, intent: INTENT_STEP_PLACEMENT } as const;

/** A lesson has its film; the page with the list of lessons has none. */
const walkCourse = (problems: Problems, label: string, of: 'analysis' | 'intent'): void => {
  const intent = of === 'intent';
  const pages = filmPages(of);
  for (const page of pages) {
    open(`/${page}`);
    const placement = evaluate(PLACEMENT[of]);
    assert.ok(isProbeResult(placement), 'Player placement probe must return ok and why');
    if (!placement.ok) fail(problems, `${page} ${label}`, placement.why);
    ab('eval', `document.getElementById('lesson-video')?.scrollIntoView({block:'start'});1`);
    ab('wait', '600');
    checkPlayer({
      problems,
      page,
      id: 'lesson-video',
      label: `${label} (inline player)`,
      withPlay: intent,
    });
    overflow(problems, page, label);
  }
  const list = COURSE_LIST[of];
  open(`/${list}`);
  const players = evaluate(
    `JSON.stringify(document.querySelectorAll('section.lesson-video').length)`,
  );
  if (players !== 0)
    fail(problems, `${list} ${label}`, `${String(players)} players, expected none`);
  overflow(problems, list, label);
  console.log(`${label}: ${pages.length} ${of} lessons with a film checked`);
};

/** One browser width at a time: every lesson film of each course it is asked to walk. */
const walkEveryWidth = (problems: Problems): void => {
  for (const { width, height } of VIEWPORTS) {
    const label = `${width}px`;
    ab('set', 'viewport', String(width), String(height));
    if (walkAnalysis) walkCourse(problems, label, 'analysis');
    if (walkIntent) walkCourse(problems, label, 'intent');
  }
};

const reportFailures = (problems: Problems): void => {
  if (!problems.length) return;
  for (const item of problems) console.error(`FAIL ${item.page}: ${item.problems.join('; ')}`);
  process.exit(1);
};

const run = (): void => {
  const problems: Problems = [];
  try {
    walkEveryWidth(problems);
  } finally {
    ab('close');
  }
  reportFailures(problems);
  const scope = course === 'all' ? 'both courses open' : `${course} course opens`;
  console.log(`film links: ${scope} a loaded player`);
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
