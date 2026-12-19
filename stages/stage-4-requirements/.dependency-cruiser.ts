// Rules of module dependencies for dependency-cruiser: source scripts and tests stay acyclic and
// working code never depends on test code or fixtures.
import type { IConfiguration } from "dependency-cruiser";

const config: IConfiguration = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Modules form no dependency cycle.",
      from: {},
      to: { circular: true },
    },
    {
      name: "code-without-tests",
      severity: "error",
      comment: "Working code does not import a test or a test fixture.",
      from: { path: "^scripts/" },
      to: { path: "^tests/" },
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
