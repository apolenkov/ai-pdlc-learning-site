// Configures knip: files, exports and packages that nothing uses (R12, decision-124).
import type { KnipConfig } from "knip";

const config: KnipConfig = {
  entry: ["**/*.test.ts"],
  project: ["**/*.ts"],
};

export default config;
