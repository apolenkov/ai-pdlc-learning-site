import "../fixtures/git-fixtures.js";

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

import { root } from "../../scripts/config.js";
import { scanRepository } from "../../scripts/privacy-scan.js";

const run = promisify(execFile);

// The sensitive host is assembled at runtime, so this file itself passes the scan.
const host = ["build", "corp" + "-example", "com"].join(".");
const found = "host name under the example domain corp-example.com";

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === "string");
}

function parseFindings(text: string): string[] {
  const value: unknown = JSON.parse(text);
  assert.ok(isStringArray(value), "scan findings are a string array");
  return value;
}

async function scanFixture(files: Record<string, string | Buffer>): Promise<string[]> {
  const fixture = await mkdtemp(resolve(tmpdir(), "privacy-scan-"));
  try {
    await Promise.all(
      Object.entries(files).map(async ([path, content]) => {
        await mkdir(dirname(resolve(fixture, path)), { recursive: true });
        await writeFile(resolve(fixture, path), content);
      }),
    );
    return await scanRepository(fixture);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
}

async function scanInSubprocess(
  projectRoot: string,
  environment: NodeJS.ProcessEnv,
): Promise<string[]> {
  const moduleUrl = new URL("../../scripts/privacy-scan.ts", import.meta.url).href;
  const script = `const { scanRepository } = await import(${JSON.stringify(moduleUrl)});
process.stdout.write(JSON.stringify(await scanRepository(process.argv[1])));`;
  const { stdout } = await run(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "-e", script, projectRoot],
    { cwd: root, env: environment },
  );
  return parseFindings(stdout);
}

async function withQuietGit(
  body: (environment: NodeJS.ProcessEnv) => Promise<void>,
): Promise<void> {
  const quiet = await mkdtemp(resolve(tmpdir(), "privacy-scan-xdg-"));
  const environment = {
    ...process.env,
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    XDG_CONFIG_HOME: quiet,
  };
  try {
    await body(environment);
  } finally {
    await rm(quiet, { recursive: true, force: true });
  }
}

async function scanIgnoredFixture(
  pattern: string,
  expected: readonly string[],
  environment: NodeJS.ProcessEnv,
): Promise<void> {
  const fixture = await mkdtemp(resolve(tmpdir(), "privacy-scan-ignored-"));
  try {
    await run("git", ["init", "--quiet", fixture], { env: environment });
    await writeFile(resolve(fixture, ".gitignore"), `${pattern}\n`);
    await symlink(tmpdir(), resolve(fixture, "node_modules"), "dir");
    assert.deepEqual(await scanInSubprocess(fixture, environment), expected, pattern);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
}

test("privacy scan finds the example-domain host in any text file, including files without an extension", async () => {
  const findings = await scanFixture({
    ".githooks/pre-push": `curl https://${host}/hook\n`,
    "config.toml": `url = "${host}"\n`,
  });
  assert.deepEqual(findings, [`.githooks/pre-push: ${found}`, `config.toml: ${found}`]);
});

test("privacy scan ignores prose, binary files and dependency or snapshot folders", async () => {
  const findings = await scanFixture({
    "README.md": "Begin with a private key policy; never commit the key itself.\n",
    "docs/media/demo.gif": Buffer.concat([
      Buffer.from([0x47, 0x49, 0x46, 0x00]),
      Buffer.from(host),
    ]),
    "node_modules/pkg/index.js": host,
    ".workspace/services/app/.env": "SECRET=1\n",
  });
  assert.deepEqual(findings, []);
});

test("privacy scan forbids key and environment files by name", async () => {
  const findings = await scanFixture({
    ".env.local": "PORT=3000\n",
    "deploy/id_ed25519": "placeholder\n",
    "certs/server.pem": "placeholder\n",
  });
  assert.deepEqual(findings, [
    "forbidden file: .env.local",
    "forbidden file: certs/server.pem",
    "forbidden file: deploy/id_ed25519",
  ]);
});

test("privacy scan refuses symbolic links, which it cannot follow", async () => {
  const fixture = await mkdtemp(resolve(tmpdir(), "privacy-scan-link-"));
  try {
    await writeFile(resolve(fixture, "notes.md"), "plain text\n");
    await symlink(resolve(fixture, "notes.md"), resolve(fixture, "alias.md"));
    await symlink(tmpdir(), resolve(fixture, "elsewhere"), "dir");
    assert.deepEqual(await scanRepository(fixture), [
      "symbolic link: alias.md",
      "symbolic link: elsewhere",
    ]);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test("privacy scan lets a link through only when Git ignores it", async () => {
  // A worktree often links node_modules to a shared copy. "node_modules/" names directories only,
  // so Git would commit that link; "node_modules" without the slash hides it.
  // A global ignore file on the developer's machine would change the answer, so switch it off.
  await withQuietGit(async (environment) => {
    await Promise.all([
      scanIgnoredFixture("node_modules", [], environment),
      scanIgnoredFixture("node_modules/", ["symbolic link: node_modules"], environment),
    ]);
  });
});

test("privacy scan reads UTF-16 text with a byte order mark and still skips real binary data", async () => {
  const secret = `url = ${host}\n`;
  const little = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(secret, "utf16le")]);
  const big = Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(secret, "utf16le").swap16()]);
  const findings = await scanFixture({
    "notes/little.txt": little,
    "notes/big.txt": big,
    "notes/cut.txt": Buffer.concat([big, Buffer.from([0x00])]),
    "notes/quiet.txt": Buffer.concat([
      Buffer.from([0xff, 0xfe]),
      Buffer.from("plain prose\n", "utf16le"),
    ]),
    "media/clip.bin": Buffer.concat([Buffer.from([0x00, 0x01, 0x02]), Buffer.from(secret)]),
  });
  assert.deepEqual(findings, [
    `notes/big.txt: ${found}`,
    `notes/cut.txt: ${found}`,
    `notes/little.txt: ${found}`,
  ]);
});

test("privacy scan still runs when started through a symlinked path", async () => {
  const links = await mkdtemp(resolve(tmpdir(), "privacy-link-"));
  const scripts = resolve(links, "scripts");
  try {
    await symlink(resolve(root, "scripts"), scripts, "dir");
    const { stdout } = await run(
      process.execPath,
      ["--import", "tsx", resolve(scripts, "privacy-scan.ts")],
      { cwd: root },
    );
    assert.match(stdout, /privacy:scan: PASS/u);
  } finally {
    await unlink(scripts).catch(() => undefined);
    await rm(links, { recursive: true, force: true });
  }
});

test("a longer domain is not a host under the example domain", async () => {
  assert.deepEqual(await scanFixture({ "links.md": `https://${host}.example.org/` }), []);
  assert.deepEqual(await scanFixture({ "links.md": `https://${host.toUpperCase()}:443/` }), [
    `links.md: ${found}`,
  ]);
});
