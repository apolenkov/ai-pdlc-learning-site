// Configures knip: files, exports and packages that nothing uses.
// Entry points are the commands in package.json, page scripts and standalone build tools.
import type { KnipConfig } from 'knip';

const config: KnipConfig = {
  entry: [
    // Browser scripts referenced by the course pages or bundled into page assets.
    'docs/pages/sdlc-development/analytics-process-sdd/*.js',
    'docs/pages/sdlc-development/course-motion.ts',
    'docs/pages/sdlc-development/examples/credit-calculator.ts',
    'docs/pages/sdlc-development/guides/assets/video/guide-video.ts',
    'docs/pages/sdlc-development/guides/assets/video/landing-captions.ts',
    'docs/pages/sdlc-development/guides/guide-data.ts',
    'docs/pages/sdlc-development/guides/guide-stages.ts',
    'docs/pages/sdlc-development/landing.js',
    'scripts/i18n/hebrew/runtime.ts',
    'scripts/i18n/runtime-entry.ts',

    // Standalone maintenance tools run by hand.
    'scripts/check-caption-timing.ts',
    'scripts/pilot-video-preview.ts',
    'scripts/pin-caption-delivery.ts',
    'scripts/render-course-film.ts',
    'scripts/sfx-course.ts',
    'scripts/sfx-motion.ts',
    'scripts/vo-levels.ts',

    // Film production tools, scene sources and browser kit loaded by film pages.
    'video/_shared/assets/gsap*/gsap.min.js',
    'video/_shared/fetch-rec.ts',
    'video/_shared/kit/*.js',
    'video/_shared/kit/parts/*.js',
    'video/_shared/pilot-en/*.ts',
    'video/_shared/tools/*.ts',
    'video/_shared/variants/**/*.ts',
    'video/*/film/assets/rec/*.ts',
    'video/*/film/kit/*.js',
    'video/*/film/mockups/*.ts',
    'video/*/film/mockups/scene-*/timeline.js',
    'video/*/film/tools/*.ts',
    'video/*/film/work/**/*.ts',
    'video/*/film/work/scenes/*.js',
    'video/*/pilot-en/*.ts',
    'video/voice-intent.ts',
    'video/voice-landing.ts',

    // Standard checks and CLI templates outside the root package scripts.
    'standards/sdlc-analysis-standard/examples/product-meta/tools/product-cli.ts',
    'standards/sdlc-analysis-standard/tools/*.ts',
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
  // Files being edited in parallel: their unused export keywords are noted in the task report.
  ignoreIssues: {
    'docs/pages/sdlc-development/guides/content/stage-i-overview.ts': ['types'],
    'docs/pages/sdlc-development/guides/content/intent-figure.ts': ['types'],
    'scripts/course-map.ts': ['exports'],
    'scripts/i18n/html.ts': ['types'],
    'scripts/i18n/hebrew/routes.ts': ['exports'],
    'scripts/i18n/runtime.ts': ['types'],
    'scripts/site-navigation-contract.ts': ['exports'],
  },
};

export default config;
