// Configures knip: reports files, exports and packages that nothing uses.
import type { KnipConfig } from "knip";

const config: KnipConfig = {
  entry: ["**/*.test.ts"],
  project: ["**/*.ts"],
};

export default config;
