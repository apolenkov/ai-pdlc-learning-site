// ESLint for the maintainer scripts: the shared code standard (TypeScript checked by type, strict
// rules, security and Latin identifiers) plus this repository's stricter functional style and folder tree.
import { defineConfig } from "eslint/config";
import { createFolderStructure, projectStructurePlugin } from "eslint-plugin-project-structure";

import { standardEslintConfig } from "./standards/eslint.ts";

const KEBAB_TS = "{kebab-case}.ts";

const folderStructure = createFolderStructure({
  projectRoot: import.meta.dirname,
  structure: [
    { name: KEBAB_TS },
    { name: "{kebab-case}.test.ts" },
    { name: "{kebab-case}.config.ts" },
    { name: ".dependency-cruiser.ts" },
    { name: "check", children: [{ name: KEBAB_TS }] },
    { name: "check.test", children: [{ name: KEBAB_TS }] },
    { name: "standards", children: [{ name: KEBAB_TS }] },
  ],
  longPathsInfo: false,
});

// sonarjs looks for assertions only in some files, and only in the second argument.
const emptyTest = {
  selector:
    "CallExpression:matches([callee.name=/^(test|it)$/], [callee.property.name=/^(test|it)$/], [callee.callee.object.name=/^(test|it)$/][callee.callee.property.name=/^(each|for)$/]) > :function > BlockStatement[body.length=0]",
  message: "Do not leave a test body empty; assert the behaviour or remove the test.",
};
const standard = standardEslintConfig({ rootDir: import.meta.dirname });
// A later entry replaces the whole list, so repeat the standard selectors for tests.
const testSelectors = standard
  .filter(({ files }) => files?.includes("**/*.test.ts"))
  .flatMap(({ rules }) => {
    const entry = rules?.["no-restricted-syntax"];
    return Array.isArray(entry) ? entry.slice(1) : [];
  });

export default defineConfig([
  ...standard,
  {
    files: ["**/*.test.ts"],
    rules: { "no-restricted-syntax": ["error", ...testSelectors, emptyTest] },
  },
  {
    files: ["**/*.ts"],
    // The copied standard stays unchanged, so these extra rules cover only this repository's own code.
    ignores: ["standards/**"],
    rules: {
      // Stricter than the standard: no loops, no reassignment at all, no mutation.
      "functional/no-loop-statements": "error",
      "functional/no-let": "error",
      "functional/immutable-data": "error",
    },
  },
  {
    files: ["**/*.ts"],
    plugins: { "project-structure": projectStructurePlugin },
    rules: {
      // Fixed tree of folders that hold TypeScript; 12-file folders are checked by check-folder-files.ts.
      "project-structure/folder-structure": ["error", folderStructure],
    },
  },
]);
