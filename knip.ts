// Configures knip: files, exports and packages that nothing uses.
import type { KnipConfig } from "knip";

const config: KnipConfig = {
  entry: ["src/app.ts", "scripts/*.ts", "test/**/*.test.ts", "e2e/**/*.test.ts"],
  project: ["**/*.ts"],
  // Exception: lychee and gitleaks are system programs called by package scripts; npm does not install them.
  ignoreBinaries: ["lychee", "gitleaks"],
};

export default config;
