// Rules of module dependencies for dependency-cruiser: browser boundary and clean layers.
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
      name: "browser-without-node",
      severity: "error",
      comment: "The page code in src/ runs in the browser and takes no Node module.",
      from: { path: "^src/" },
      to: { dependencyTypes: ["core"] },
    },
    {
      name: "scripts-without-src",
      severity: "error",
      comment: "Repository scripts stay independent of the application code in src/.",
      from: { path: "^scripts/" },
      to: { path: "^src/" },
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
    tsConfig: { fileName: "tsconfig.json" },
    // Exception: installed packages are not our modules; their own dependencies are not checked.
    doNotFollow: { path: "node_modules" },
  },
};

export default config;
