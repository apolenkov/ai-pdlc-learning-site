// Rules of module dependencies for dependency-cruiser: no import cycles and test boundaries.
import type { IConfiguration } from "dependency-cruiser";

const config: IConfiguration = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Modules form no dependency cycles.",
      from: {},
      to: { circular: true },
    },
    {
      name: "code-without-tests",
      severity: "error",
      comment: "Working code does not import a test.",
      from: { pathNot: String.raw`\.test\.ts$` },
      to: { path: String.raw`\.test\.ts$` },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    doNotFollow: { path: "node_modules" },
  },
};

export default config;
