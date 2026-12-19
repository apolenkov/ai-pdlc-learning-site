// Configures Prettier from the shared standard (width 100); indentation and line endings come from .editorconfig.
import type { Config } from "prettier";

import sharedPrettier from "./standards/prettier.json" with { type: "json" };

const config: Config = {
  ...sharedPrettier,
};

export default config;
