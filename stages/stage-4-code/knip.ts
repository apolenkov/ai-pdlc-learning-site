// Configures knip: files, exports and packages that nothing uses.
import type { KnipConfig } from "knip";

const config: KnipConfig = {
  entry: ["**/*.test.ts", "scripts/*.ts"],
  project: ["**/*.ts"],
  // Exception: programs from the system that package scripts call; the machine installs them.
  ignoreBinaries: ["gitleaks", "lychee"],
  // Exception: check-openspec-store.ts launches this CLI by its resolved node_modules path,
  // which knip cannot see as a package import.
  ignoreDependencies: ["@fission-ai/openspec"],
};

export default config;
