// Rules of module dependencies for dependency-cruiser: the app, scripts and tests layers.
import type { IConfiguration } from "dependency-cruiser";

const config: IConfiguration = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Layers depend only downwards, so modules form no cycle.",
      from: {},
      to: { circular: true },
    },
    {
      name: "browser-without-node",
      severity: "error",
      comment: "The browser app takes no Node module.",
      from: { path: "^src/" },
      to: { dependencyTypes: ["core"] },
    },
    {
      name: "app-local",
      severity: "error",
      comment: "The app imports only its own modules in src/.",
      from: { path: "^src/" },
      to: { pathNot: "^src/" },
    },
    {
      name: "scripts-without-tests-or-app",
      severity: "error",
      comment: "Repository scripts depend on Node and other scripts, not on the app or tests.",
      from: { path: "^scripts/" },
      to: { path: "^(src|test|e2e)/" },
    },
    {
      name: "code-without-tests",
      severity: "error",
      comment: "Working code does not import a test.",
      from: { pathNot: String.raw`\.(test|spec)\.ts$` },
      to: { path: String.raw`\.(test|spec)\.ts$` },
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.node.json" },
    // Exception: installed packages are not our modules; their own dependencies are not checked.
    doNotFollow: { path: "node_modules" },
  },
};

export default config;
