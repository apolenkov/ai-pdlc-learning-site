// Configures knip: files, exports and packages that nothing uses.
import type { KnipConfig } from "knip";

const config: KnipConfig = {
  entry: ["**/*.test.ts", "scripts/**/*.ts"],
  project: ["**/*.ts"],
  // Exception: gitleaks is a system binary called by the pre-push hook; npm does not install it.
  ignoreBinaries: ["gitleaks"],
};

export default config;
