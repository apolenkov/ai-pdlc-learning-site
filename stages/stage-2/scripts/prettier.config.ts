// Configures Prettier for the maintainer scripts from the shared standard (line width 100).
import type { Config } from "prettier";

import sharedPrettier from "./standards/prettier.json" with { type: "json" };

const config: Config = {
  ...sharedPrettier,
};

export default config;
