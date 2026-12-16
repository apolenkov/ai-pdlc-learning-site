#!/usr/bin/env node
// Check and render a SINGLE scene without touching the shared index.html.
// node tools/scene.ts N check (N = scene number or intro id, e.g. t3)
//   node tools/scene.ts N snapshot [--at 2,6,12]        -> film/snapshots/scene-NN/
//   node tools/scene.ts N render                        -> film/renders/scene-NN.mp4
// Creates film/work/scene-NN/ (index.html for one scene + copies of assets, kit, compositions).
declare const JSON:Pick<typeof globalThis.JSON,"stringify"> & {parse<T=unknown>(text:string):T};
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, cpSync, rmSync, copyFileSync, existsSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { stripTypeScriptTypes } from "node:module";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [n, cmd, ...rest] = process.argv.slice(2);
const pad = /^\d+$/.test(n || "") ? String(n).padStart(2, "0") : n;
if (!/^((t)?\d+b?|0m)$/.test(n || "") || !["check", "snapshot", "render"].includes(cmd!)) {
  console.error("Использование: node tools/scene.ts <N> <check|snapshot|render> [аргументы hyperframes]");
  process.exit(1);
}
const manifest:{id?:string,n:number|string,kind?:string}[] = JSON.parse(readFileSync(`${root}/scenes.json`, "utf8"));
const entry = manifest.find((s:{id?:string,n:number|string}) => (s.id || String(s.n).padStart(2, "0")) === pad);
if (!entry) throw new Error(`Сцена ${pad} не найдена`);
const dir = `${root}/work/scene-${pad}`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
// Intros use only fonts, GSAP and kit.
const lean = (src:string) => !/\/compositions\/scene-/.test(src) || src.includes(`/compositions/scene-${pad}.`);
const leanAssets = (src:string) => !/\/assets\/(rec|vo[^/]*)(\/|$)/.test(src);
for (const d of ["assets", "kit", "compositions"]) cpSync(`${root}/${d}`, `${dir}/${d}`, { recursive: true, filter: entry.kind === "title" ? (src:string) => lean(src) && leanAssets(src) : (src:string) => lean(src) });
for (const f of ["hyperframes.json", "meta.json"]) copyFileSync(`${root}/${f}`, `${dir}/${f}`);
execFileSync("node", [`${root}/tools/build-index.ts`, "--only", n!, "--out", `${dir}/index.html`], { stdio: "inherit" });

const hf = ["--yes", "hyperframes@0.8.145"];
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1", HYPERFRAMES_SKIP_SKILLS: "1" };
let extra = rest;
if (cmd === "snapshot" && !rest.includes("-o") && !rest.includes("--output")) { mkdirSync(`${root}/snapshots`, { recursive: true }); extra = ["-o", `${root}/snapshots/scene-${pad}`, ...rest]; }
if (cmd === "render" && !rest.includes("-o") && !rest.includes("--output")) { mkdirSync(`${root}/renders`, { recursive: true }); extra = ["--output", `${root}/renders/scene-${pad}.mp4`, ...rest]; }
// screen-recording frames are extracted to PNG (no JPEG artifacts on UI text)
if (cmd === "render" && !extra.includes("--video-frame-format")) extra = [...extra, "--video-frame-format", "png"];
// Content bottom bound: the caption bar starts around y=867 (1080p), content no lower than 825 (550 at 720p).
// Built-in hyperframes --caption-zone check: text below the bound is an error; captions are marked data-layout-allow-caption-zone.
export const SAFE_BOTTOM = 825;
const SEEK = Array.from({ length: 40 }, (_, i) => ((i + 1) / 40).toFixed(3)).join(",");
if (cmd === "check" && !extra.includes("--caption-zone")) extra = [...extra, "--caption-zone", `x0=0;y0=${(SAFE_BOTTOM / 1080).toFixed(4)};x1=1;y1=1;severity=error;seek=${SEEK}`];
// Frames and backgrounds (not just text) also stay above SAFE_BOTTOM: during check an invisible probe is placed in every "box" (background, frame, crop)
// (tools/bb-probe.ts), and the built-in caption-zone check catches it along with the text. Exception — data-layout-allow-caption-zone.
if (cmd === "check") {
  writeFileSync(
    `${dir}/bb-probe.js`,
    stripTypeScriptTypes(readFileSync(`${root}/tools/bb-probe.ts`, "utf8")),
  );
  const idx = `${dir}/index.html`;
  writeFileSync(idx, readFileSync(idx, "utf8").replace("</body>", `<script src="bb-probe.js"></script></body>`));
}
// browser work lock (check/snapshot/render): one Chromium at a time across all video sessions; a dead lock (>20 min) is released
const lock = `${root}/work/.snaplock`;
const sleep = (ms:number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
{
  for (;;) {
    try { mkdirSync(lock); break; } catch {
      if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > 20 * 60 * 1000) rmSync(lock, { recursive: true, force: true });
      else sleep(3000);
    }
  }
}
try {
  execFileSync("nice", ["-n", "10", "npx", ...hf, cmd!, ...extra, dir], { stdio: "inherit", env });
} catch (e) { process.exitCode = (e! as {status?:number}).status || 1; } finally { rmSync(lock, { recursive: true, force: true }); }
