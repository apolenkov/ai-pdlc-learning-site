// Configures knip: files, exports and packages that nothing uses.
// Entry points are the commands in package.json, page scripts and standalone build tools.
import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  entry: [
    // Browser scripts referenced by the course pages or bundled into page assets.
    'docs/pages/sdlc-development/analytics-process-sdd/*.js',
    'docs/pages/sdlc-development/course-motion.ts',
    'docs/pages/sdlc-development/examples/credit-calculator.ts',
    'docs/pages/sdlc-development/glossary-filter.ts',
    'docs/pages/sdlc-development/guides/assets/video/guide-video.ts',
    'docs/pages/sdlc-development/guides/assets/video/landing-captions.ts',
    'docs/pages/sdlc-development/guides/guide-data.ts',
    'docs/pages/sdlc-development/landing.ts',
    'docs/pages/sdlc-development/map-progress.ts',
    'docs/pages/sdlc-development/not-found.ts',
    'scripts/i18n/hebrew/runtime.ts',

    // Standalone maintenance tools run by hand.
    'scripts/video/captions/check-caption-timing.ts',
    'scripts/video/pilot/pilot-video-preview.ts',
    'scripts/video/captions/pin-caption-delivery.ts',
    'scripts/video/course-film/render-course-film.ts',
    'scripts/video/sound/sfx-course.ts',
    'scripts/video/sound/sfx-motion.ts',
    'scripts/video/sound/vo-levels.ts',

    // Film production tools, scene sources and browser kit loaded by film pages.
    // Only runnable files are listed: library modules are checked through their imports.
    'video/_shared/assets/gsap*/gsap.min.js',
    'video/_shared/fetch-rec.ts',
    'video/_shared/kit/*.js',
    'video/_shared/kit/parts/*.js',
    'video/_shared/pilot-en/{align-local-narration,mux-batch,prepare}.ts',
    'video/_shared/tools/{bb-probe,bed-loop,build-index,build-map,build-poster,build-sketches,duck,json2js,make-people,make-vtt,mix-ducked,scene,sfx-gate,sfx-mix,snap,sync-dur,synth-alignment,test-build,test-header,test-kit,test-sketch,test-vo-gaps,vo-gaps,vo-normalize,voice,voice-only,words,wrap-scene}.ts',
    'video/_shared/variants/block-0/tools/build-map.ts',
    'video/_shared/variants/et-film-long/mix-ducked.ts',
    'video/_shared/variants/et-film-long/tools/build-index.ts',
    'video/_shared/variants/intent-overview/tools/build-index.ts',
    'video/_shared/variants/landing-overview-sections/tools/build-index.ts',
    'video/_shared/variants/landing-team-long/tools/make-vtt.ts',
    'video/block-0/film/assets/rec/retime-scene-01.ts',
    'video/block-0a/film/assets/rec/retime-recordings.ts',
    'video/block-0a/film/assets/rec/retime-scene-01.ts',
    'video/block-0a/film/assets/rec/retime-scenes-02-03-04.ts',
    'video/block-0a/film/assets/rec/retime-scenes-05-14.ts',
    'video/block-map/film/assets/film/*.js',
    'video/block-dark-factory/film/kit/sketches.js',
    'video/landing-overview-sections/film/kit/pagewin.js',
    'video/landing-pdlc/film/kit/sketches.js',
    'video/landing-route/film/kit/pagewin.js',
    'video/landing-team-long/film/kit/team.js',
    'video/pdlc-guide-long/film/kit/guide.js',
    'video/block-p4/film/mockups/build.ts',
    'video/block-p4/film/mockups/check-source.ts',
    'video/block-p4/film/mockups/prepare-review.ts',
    'video/block-p4/film/mockups/scene-03/timeline.js',
    'video/block-p4/film/mockups/scene-05/timeline.js',
    'video/*/film/tools/{assemble,assemble-en,build,build-captions,build-head,build-index,build-pilot,build-poster,build-scenes,build-titles,build-vo,capture,check-film,check-speech,estimate-align,final-audio,lead,make-chapters,make-en-vtt,make-scenes,make-sfx,make-vo-input,make-vtt,mono,pin-media,scene,shoot-page,snap,snapall,synth-alignment,test-build,test-build-vo,test-kit,test-sketch,test-voice,voice-en,voice-only,voice-p4}.ts',
    'video/landing-overview-sections/film/work/section-removal/assemble.ts',
    'video/landing-overview-sections/film/work/section-removal/edit-sources.ts',
    'video/*/film/work/scenes/[0-9][0-9].js',
    'video/block-0/pilot-en/capture.ts',
    'video/block-0/pilot-en/prepare.ts',
    'video/block-r1/pilot-en/prepare.ts',
    'video/block-r1/pilot-en/retime.ts',
    'video/landing-route/pilot-en/capture.ts',
    'video/landing-route/pilot-en/prepare.ts',
    'video/voice-intent.ts',
    'video/voice-landing.ts',

    // Standard checks and CLI templates outside the root package scripts.
    'standards/sdlc-analysis-standard/examples/product-meta/tools/product-cli.ts',
    'standards/sdlc-analysis-standard/tools/*.ts',
    // Hash-pinned copies of the shared code standard; verify-hash runs from package.json, the ESLint
    // config imports only test-syntax.ts. See standards.local.json for the full preset.
    'standards/eslint.ts',
  ],
  // System programs used by the film and browser checks; npm does not install them.
  ignoreBinaries: [
    'agent-browser',
    'elevenlabs-key',
    'ffmpeg',
    'ffprobe',
    'rsvg-convert',
    'whisper-cli',
  ],
  // Each folder under stages/ was its own repository with its own package.json and checks.
  ignore: ['stages/**'],
  // One copied shared layout module exports a constant and a type used only inside that file.
  ignoreIssues: {
    'standards/layout.ts': ['exports', 'types'],
  },
};

export default config;
