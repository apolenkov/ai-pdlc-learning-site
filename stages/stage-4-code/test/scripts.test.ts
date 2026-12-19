import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { it, type TestContext } from "node:test";

import { declaredRoot } from "../scripts/check-openspec-store.ts";
import { installHooks } from "../scripts/install-hooks.ts";
import { findPrivacyIssues } from "../scripts/privacy-scan.ts";
import { gitEnvironment } from "../scripts/repository-files.ts";

// Tests run inside the pre-push hook too: without this, `git init` would reinitialise the real
// repository named by the inherited GIT_DIR.
const git = (root: string, ...args: string[]) =>
  execFileSync("git", args, { cwd: root, env: gitEnvironment, stdio: "ignore" });

async function writeTree(root: string, files: Record<string, string | Uint8Array>): Promise<void> {
  await Promise.all(
    Object.entries(files).map(async ([name, content]) => {
      await mkdir(dirname(join(root, name)), { recursive: true });
      await writeFile(join(root, name), content);
    }),
  );
}

async function fixture(
  t: TestContext,
  files: Record<string, string | Uint8Array>,
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "course-scripts-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeTree(root, files);
  return root;
}

const cleanPage = `<!doctype html>
<link rel="icon" href="data:image/svg+xml,%3Csvg%3E%3C/svg%3E" />
<link rel="stylesheet" href="./styles.css" />
<a href="https://example.org/course">Курс</a>
<script type="module" src="./src/app.ts"></script>`;

it("privacy scan: passes a clean tree, including binary files", async (t) => {
  const root = await fixture(t, {
    "index.html": cleanPage,
    "styles.css": "body { background: url(./bg.svg); }",
    "src/app.ts": "document.body.textContent = String(1 + 1);",
    "docs/demo.gif": new Uint8Array([71, 73, 70, 0, 1, 2]),
  });
  assert.deepEqual(findPrivacyIssues(root), []);
});

it("privacy scan: forbids .env, keys and .workspace, but allows .env.example", async (t) => {
  const root = await fixture(t, {
    ".env": "TOKEN=",
    id_ed25519: "not a real key",
    "tls/server.pem": "not a real key",
    ".env.example": "TOKEN=",
    "app/.env.example": "TOKEN=",
    ".workspace/.env.example": "TOKEN=",
  });
  assert.deepEqual(findPrivacyIssues(root).toSorted(), [
    "запрещённый файл: .env",
    "запрещённый файл: .workspace/.env.example",
    "запрещённый файл: id_ed25519",
    "запрещённый файл: tls/server.pem",
  ]);
});

async function projectWithGitignore(t: TestContext, gitignore: string): Promise<string> {
  const root = await fixture(t, {
    "pkg/.gitignore": gitignore,
    "pkg/.env": "LOCAL=1",
    "pkg/src/a.ts": "await fetch('/x');",
  });
  git(root, "init", "--quiet");
  return join(root, "pkg");
}

it("privacy scan: in a project subfolder still skips what .gitignore lists", async (t) => {
  const projectRoot = await projectWithGitignore(t, ".env\n");
  assert.deepEqual(findPrivacyIssues(projectRoot), ["src/a.ts: найден сетевой API"]);
});

it("privacy scan: scans every file of a folder for which git lists nothing", async (t) => {
  const root = await fixture(t, {
    ".gitignore": "dist/\n",
    "dist/unpacked/.env": "LOCAL=1",
    "dist/unpacked/src/a.ts": "await fetch('/x');",
  });
  git(root, "init", "--quiet");
  assert.deepEqual(findPrivacyIssues(join(root, "dist/unpacked")).toSorted(), [
    "src/a.ts: найден сетевой API",
    "запрещённый файл: .env",
  ]);
});

it("privacy scan: keeps a whitelist .gitignore of a project inside a checkout", async (t) => {
  const projectRoot = await projectWithGitignore(t, "*\n!.gitignore\n!src/\n!src/**\n");
  assert.deepEqual(findPrivacyIssues(projectRoot), ["src/a.ts: найден сетевой API"]);
});

it("privacy scan: in a git checkout skips ignored files but scans untracked ones", async (t) => {
  const root = await fixture(t, {
    ".gitignore": "coverage/\n.env\n",
    ".env": "LOCAL=1",
    "coverage/index.html": "<script>window.report = 1</script>",
    "src/new.ts": "await fetch('/x');",
  });
  git(root, "init", "--quiet");
  // A path still in the index but now a folder must not crash the scan.
  await writeTree(root, { "notes.txt": "plain" });
  git(root, "add", "notes.txt");
  await rm(join(root, "notes.txt"));
  await writeTree(root, { "notes.txt/inner.txt": "plain" });
  assert.deepEqual(findPrivacyIssues(root), ["src/new.ts: найден сетевой API"]);
});

it("privacy scan: finds network, storage and resource loading in src and public", async (t) => {
  const root = await fixture(t, {
    "src/a.ts": "await fetch('/x');",
    "src/b.ts": "localStorage.setItem('k', 'v');",
    "src/c.ts": "await import('./later.ts');",
    "src/d.ts": "new Image().src = '/pixel';",
    "src/e.ts": "window.open('https://example.org/?amount=' + amount);",
    "src/f.ts": "location.pathname = '/sent/' + amount;",
    "src/h.ts": "location.href += '?amount=' + amount;",
    "src/i.ts": "location.assign?.(url);",
    "public/probe.js": "navigator.sendBeacon('/collect', amount);",
    "src/g.ts":
      "const here = new URL(location.href); if (location.hash === '#x') here.hash = ''; items.map(location => location.id);",
    "test/e.ts": "await fetch('/allowed-outside-src');",
  });
  assert.deepEqual(findPrivacyIssues(root).toSorted(), [
    "public/probe.js: найден сетевой API",
    "src/a.ts: найден сетевой API",
    "src/b.ts: найдено хранилище браузера",
    "src/c.ts: найдена загрузка внешнего ресурса",
    "src/d.ts: найдена загрузка внешнего ресурса",
    "src/e.ts: найден переход на другой адрес",
    "src/f.ts: найден переход на другой адрес",
    "src/h.ts: найден переход на другой адрес",
    "src/i.ts: найден переход на другой адрес",
  ]);
});

it("privacy scan: finds external resources, inline scripts and form targets", async (t) => {
  const root = await fixture(t, {
    "a.html": '<script src="https://cdn.example.org/x.js"></script>',
    "b.html": "<script>console.log(1)</script>",
    "c.html": '<form action="/collect"></form>',
    "d.html": '<link rel="stylesheet" href="//fonts.example.org/f.css">',
    "e.css": "@import 'other.css';",
    "f.css": "body { background: url(https://example.org/bg.png); }",
  });
  assert.deepEqual(findPrivacyIssues(root).toSorted(), [
    "a.html: ресурс загружается с внешнего адреса",
    "b.html: встроенный скрипт",
    "c.html: форма отправляет данные",
    "d.html: ресурс загружается с внешнего адреса",
    "e.css: стиль загружает внешний ресурс",
    "f.css: стиль загружает внешний ресурс",
  ]);
});

// --local: a global core.hooksPath of the machine must not hide what the script wrote.
function localHooksPath(root: string): string | undefined {
  try {
    return execFileSync("git", ["config", "--local", "--get", "core.hooksPath"], {
      cwd: root,
      env: gitEnvironment,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
}

it("pre-push hook installation: enables .githooks at the top of a checkout", async (t) => {
  const root = await fixture(t, { "README.md": "# Checkout" });
  git(root, "init", "-q");
  assert.equal(installHooks(root), true);
  assert.equal(localHooksPath(root), ".githooks");
});

it("pre-push hook installation: does nothing in a folder without git", async (t) => {
  const root = await fixture(t, { "README.md": "# Archive" });
  assert.equal(installHooks(root), false);
});

it("pre-push hook installation: leaves the hooks of a larger checkout alone", async (t) => {
  const outer = await fixture(t, { "project/README.md": "# Nested" });
  git(outer, "init", "-q");
  assert.equal(installHooks(join(outer, "project")), false);
  assert.equal(localHooksPath(outer), undefined);
});

const store = "sdd-credit-calculator-product-meta";
const declared = { source: "declared", store_id: store, path: "/meta" };

it("OpenSpec Store pointer check: returns the root of the declared Store", () => {
  assert.equal(declaredRoot({ root: declared, changes: [] }, "list"), declared);
});

it("OpenSpec Store pointer check: names the command and the field that differs", () => {
  const cases: [Parameters<typeof declaredRoot>[0], string][] = [
    [{ root: { ...declared, source: "registered" }, changes: [] }, "list: root.source"],
    [{ root: { ...declared, store_id: "other-store" }, changes: [] }, "list: root.store_id"],
    [{ root: { ...declared, path: "" }, changes: [] }, "list: root.path"],
    [{ root: declared, changes: "none" }, "list: changes"],
    [{ changes: [] }, "list: root.source"],
  ];
  cases.forEach(([result, message]) => {
    assert.throws(
      () => declaredRoot(result, "list"),
      (error: Error) => error.message.startsWith(message),
    );
  });
});
