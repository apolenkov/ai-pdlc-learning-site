// Configures Prettier for the whole repository: width 100, shared by all course repositories.
import type { Config } from "prettier";

import sharedPrettier from "./standards/prettier.json" with { type: "json" };

const config: Config = {
  ...sharedPrettier,
  overrides: [
    {
      // README has wide Markdown tables: aligned columns grow the file over the 20 000 byte
      // commit guard, while proseWrap "never" prints them without alignment and keeps it smaller.
      files: "README.md",
      options: { proseWrap: "never" },
    },
  ],
};

export default config;
