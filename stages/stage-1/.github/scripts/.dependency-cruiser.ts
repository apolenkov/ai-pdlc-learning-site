// Rules of module dependencies for dependency-cruiser: layers of the checker and its tests.
import type { IConfiguration } from "dependency-cruiser";

const config: IConfiguration = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "Modules form no cycle: lib is the lower layer, the entry script and tests are on top.",
      from: {},
      to: { circular: true },
    },
    {
      name: "code-without-tests",
      severity: "error",
      comment: "Working code does not import a test.",
      from: { pathNot: String.raw`\.(test|check)\.ts$` },
      to: { path: String.raw`\.(test|check)\.ts$` },
    },
    {
      name: "lib-without-entry",
      severity: "error",
      comment: "The library in lib/ depends on no entry script, test or tool config.",
      from: { path: "^lib/" },
      to: {
        path: String.raw`^(check-course|eslint\.config|prettier\.config|knip|\.dependency-cruiser|.*\.(test|check))\.ts$`,
      },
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
