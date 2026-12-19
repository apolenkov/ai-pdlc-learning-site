// ESLint for the repository: the shared code standard (TypeScript checked by type, strict rules,
// security and Latin identifiers) applied to the example check.
import { defineConfig } from "eslint/config";

import { standardEslintConfig } from "./standards/eslint.ts";

export default defineConfig([...standardEslintConfig({ rootDir: import.meta.dirname })]);
