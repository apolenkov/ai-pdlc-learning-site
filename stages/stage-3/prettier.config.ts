import type { Config } from "prettier";

import sharedPrettier from "./standards/prettier.json" with { type: "json" };

const config: Config = { ...sharedPrettier };

export default config;
