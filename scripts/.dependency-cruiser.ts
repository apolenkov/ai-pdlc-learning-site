// Rules of module dependencies for dependency-cruiser: the layers of the maintainer scripts.
import type { IConfiguration } from "dependency-cruiser";

const config: IConfiguration = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Modules must not form an import cycle.",
      from: {},
      to: { circular: true },
    },
    {
      name: "library-without-entry",
      severity: "error",
      comment: "The check modules in check/ do not depend on the CLI entry point check.ts.",
      from: { path: "^check/" },
      to: { path: "^check\\.ts$" },
    },
    {
      name: "code-without-tests",
      severity: "error",
      comment: "Working code does not import a test.",
      from: { pathNot: String.raw`\.(test|check)\.ts$` },
      to: { path: String.raw`\.(test|check)\.ts$` },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    // Exception: installed packages are not our modules; their own dependencies are not checked.
    doNotFollow: { path: "node_modules" },
  },
};

export default config;
