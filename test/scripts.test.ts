import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { devNull, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it, type TestContext } from "node:test";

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

async function projectWithGitignore(t: TestContext, gitignore: string): Promise<string> {
  const root = await fixture(t, {
    "pkg/.gitignore": gitignore,
    "pkg/.env": "LOCAL=1",
    "pkg/src/a.ts": "await fetch('/x');",
  });
  git(root, "init", "--quiet");
  return join(root, "pkg");
}

await describe("privacy scan", () => {
  it("passes a clean tree with a binary file in it", async (t) => {
    const root = await fixture(t, {
      "index.html": cleanPage,
      "styles.css": "body { background: url(./bg.svg); }",
      "src/app.ts": "document.body.textContent = String(1 + 1);",
      "docs/demo.gif": new Uint8Array([71, 73, 70, 0, 1, 2]),
    });
    assert.deepEqual(findPrivacyIssues(root), []);
  });

  it("forbids .env files, key files and .workspace/, but allows .env.example elsewhere", async (t) => {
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
});

await describe("privacy scan", () => {
  it("in a project kept as a subfolder of a checkout still skips what .gitignore lists", async (t) => {
    const project = await projectWithGitignore(t, ".env\n");
    assert.deepEqual(findPrivacyIssues(project), ["src/a.ts: найден сетевой API"]);
  });

  it("scans every file of a folder for which git lists nothing, such as an ignored one", async (t) => {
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
});

await describe("privacy scan", () => {
  it("keeps a whitelist .gitignore of a project kept inside a checkout", async (t) => {
    const project = await projectWithGitignore(t, "*\n!.gitignore\n!src/\n!src/**\n");
    assert.deepEqual(findPrivacyIssues(project), ["src/a.ts: найден сетевой API"]);
  });

  it("in a git checkout skips ignored files but scans untracked ones", async (t) => {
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
});

await describe("privacy scan", () => {
  it("finds network, storage and resource loading in src and public", async (t) => {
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
});

await describe("privacy scan", () => {
  it("finds external resources, inline scripts and form targets in pages and styles", async (t) => {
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
});

const INSTALL_HOOKS_URL = new URL("../scripts/install-hooks.ts", import.meta.url).href;

// The developer's own git configuration and the CI variable of a runner must not leak in.
const isolated = {
  ...gitEnvironment,
  CI: "",
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_SYSTEM: devNull,
};

const hooksPath = (root: string) => {
  try {
    return execFileSync("git", ["config", "--get", "core.hooksPath"], {
      cwd: root,
      env: isolated,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
};

async function repository(t: TestContext): Promise<string> {
  const root = await fixture(t, {});
  execFileSync("git", ["init", "-q"], { cwd: root, env: isolated });
  return root;
}

await describe("installHooks", () => {
  it("points a fresh checkout at .githooks", async (t) => {
    const root = await repository(t);
    assert.equal(installHooks(root, isolated), "installed");
    assert.equal(hooksPath(root), ".githooks");
  });

  it("keeps a hooks path the developer already set", async (t) => {
    const root = await repository(t);
    execFileSync("git", ["config", "core.hooksPath", "my-hooks"], { cwd: root, env: isolated });
    assert.equal(installHooks(root, isolated), "kept");
    assert.equal(hooksPath(root), "my-hooks");
  });
});

function installHooksInChild(root: string, env: NodeJS.ProcessEnv): string {
  const code = [
    `const { installHooks } = await import(${JSON.stringify(INSTALL_HOOKS_URL)});`,
    `console.log(installHooks(${JSON.stringify(root)}));`,
  ].join("\n");
  return execFileSync(process.execPath, ["--input-type=module", "-e", code], {
    cwd: root,
    env,
    encoding: "utf8",
  }).trim();
}

await describe("installHooks", () => {
  it("keeps a hooks path from GIT_CONFIG_GLOBAL in the process environment", async (t) => {
    const root = await repository(t);
    const home = await fixture(t, { gitconfig: "[core]\n\thooksPath = global-hooks\n" });
    const env = {
      ...isolated,
      CI: "",
      GIT_CONFIG_GLOBAL: join(home, "gitconfig"),
      GIT_CONFIG_SYSTEM: devNull,
    };
    assert.equal(installHooksInChild(root, env), "kept");
    assert.equal(hooksPath(root), "");
  });

  it("does nothing in CI, without .git and inside a larger checkout", async (t) => {
    const root = await repository(t);
    assert.equal(installHooks(root, { ...isolated, CI: "true" }), "skipped");
    assert.equal(hooksPath(root), "");

    const archive = await fixture(t, {});
    assert.equal(installHooks(archive, isolated), "skipped");

    await writeTree(root, { "project/README.md": "# Project" });
    assert.equal(installHooks(join(root, "project"), isolated), "skipped");
    assert.equal(hooksPath(root), "");
  });
});
