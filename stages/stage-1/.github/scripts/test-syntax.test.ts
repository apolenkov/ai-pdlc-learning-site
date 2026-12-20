import assert from "node:assert/strict";
import { test } from "node:test";

import { ESLint } from "eslint";

test("a registered test cannot mark itself as todo", async () => {
  const lint = new ESLint({ cwd: import.meta.dirname });
  const results = await lint.lintText(
    'import test from "node:test"; test("x", (t) => { t.todo(); });',
    { filePath: import.meta.filename },
  );
  assert.ok(
    results.some(({ messages }) =>
      messages.some(
        ({ ruleId, message }) =>
          ruleId === "no-restricted-syntax" && message.includes("only or todo"),
      ),
    ),
  );
});
