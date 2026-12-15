import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { test } from "node:test";

// The READMEs are public: every address in them must lead to a public course host and owner.
const owners = ["apolenkov", "your_login", "Fission-AI"];

// Any scheme, scheme-relative (//host) and scp-style (user@host:path) addresses.
function foreignAddresses(text: string): string[] {
  const found = [
    ...text.matchAll(/\/\/(?:[^@/\s)`'"<>]+@)?([^/:\s)`'"<>]+)(?::\d+)?(\/[^\s)`'"<>]*)?/gu),
    ...text.matchAll(/\b[\w.-]+@([\w-]+(?:\.[\w-]+)+):(\S*)/gu),
  ];
  return found.flatMap(([, host = "", path = ""]) => {
    const name = host.toLowerCase();
    const owner = path.replace(/^\//u, "").split("/")[0] ?? "";
    const open =
      name === "github.com"
        ? owners.includes(owner)
        : ["apolenkov.github.io", "127.0.0.1"].includes(name);
    return open ? [] : [`${name}/${path.replace(/^\//u, "")}`];
  });
}

test("a corporate address is reported in every spelling", () => {
  const text =
    "https://gitlab.example.com/a //wiki.example.com/b git@git.example.com:c/d https://github.com/acme/e";
  assert.equal(foreignAddresses(text).length, 4);
});

test("the READMEs link only to public course hosts and owners", async () => {
  await Promise.all(
    ["README.md", "README.en.md"].map(async (name) => {
      const text = await readFile(resolve(import.meta.dirname, "..", name), "utf8");
      assert.deepEqual(foreignAddresses(text), [], name);
    }),
  );
});
