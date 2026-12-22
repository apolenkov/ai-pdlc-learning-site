// ESLint for the repository: the shared code standard (TypeScript checked by type, strict rules,
// security and Latin identifiers) applied to the example check.
import { defineConfig } from "eslint/config";

import { standardEslintConfig } from "./standards/eslint.ts";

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
]);
