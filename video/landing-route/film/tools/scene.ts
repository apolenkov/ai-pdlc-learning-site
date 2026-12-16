#!/usr/bin/env node
// Check, frames and render of ONE video scene (TASK-602): working dir work/scene-NN with its own index.html (start at 0)
// node tools/scene.ts N check|snapshot|render [hyperframes args]
// snapshot: --at 1,5,9 (scene seconds) → snapshots/scene-NN/; render → renders/scene-NN.mp4 (no scene audio)
// Heavy work (snapshot, render) only via ~/work/handoffs/customdev-unify/heavy-slot.sh
declare const JSON:Pick<typeof globalThis.JSON,"stringify"> & {parse<T=unknown>(text:string):T};
import { execFileSync } from "node:child_process";
import { cpSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [n, cmd, ...rest] = process.argv.slice(2);
if (!/^\d+$/.test(n || "") || !["check", "snapshot", "render"].includes(cmd!)) { console.error("Использование: node tools/scene.ts <N> <check|snapshot|render> [аргументы hyperframes]"); process.exit(1); }
const pad = String(n).padStart(2, "0");
const entry = JSON.parse<{n:number}[]>(readFileSync(`${root}/scenes.json`, "utf8")).find((s:{id?:string,n:number|string}) => String(s.n) === String(Number(n)));
if (!entry) throw new Error(`Сцена ${pad} не найдена`);
const dir = `${root}/work/scene-${pad}`;
rmSync(dir, { recursive: true, force: true });
mkdirSync(`${dir}/assets/vo`, { recursive: true }); mkdirSync(`${dir}/compositions`, { recursive: true });
for (const d of ["kit"]) cpSync(`${root}/${d}`, `${dir}/${d}`, { recursive: true, dereference: true }); // kit/kit.js — link to the shared overview video file (new file size limit)
for (const f of ["gsap.min.js"]) copyFileSync(`${root}/assets/${f}`, `${dir}/assets/${f}`);
cpSync(`${root}/assets/fonts`, `${dir}/assets/fonts`, { recursive: true });
cpSync(`${root}/assets/sketches`, `${dir}/assets/sketches`, { recursive: true });
cpSync(`${root}/assets/page`, `${dir}/assets/page`, { recursive: true });
// no mp3 before voiceover (alignment — text estimate, tools/estimate-align.ts): scene has no sound
for (const f of [`scene-${pad}.mp3`, `scene-${pad}.alignment.js`]) if (existsSync(`${root}/assets/vo/${f}`)) copyFileSync(`${root}/assets/vo/${f}`, `${dir}/assets/vo/${f}`);
copyFileSync(`${root}/compositions/scene-${pad}.html`, `${dir}/compositions/scene-${pad}.html`);
for (const f of ["hyperframes.json", "terms.json"]) copyFileSync(`${root}/${f}`, `${dir}/${f}`);
writeFileSync(`${dir}/scenes.json`, JSON.stringify([entry]));
execFileSync("node", [`${root}/tools/build-index.ts`, dir], { stdio: "inherit" });
const env = { ...process.env, HYPERFRAMES_NO_TELEMETRY: "1", HYPERFRAMES_SKIP_SKILLS: "1" };
let extra = rest;
if (cmd === "snapshot" && !rest.includes("-o")) { mkdirSync(`${root}/snapshots`, { recursive: true }); extra = ["-o", `${root}/snapshots/scene-${pad}`, "--no-end", "--describe", "false", ...rest]; }
if (cmd === "render" && !rest.includes("-o") && !rest.includes("--output")) { mkdirSync(`${root}/renders`, { recursive: true }); extra = ["--output", `${root}/renders/scene-${pad}.mp4`, "-q", "standard", "-w", "1", ...rest]; }
// Content bottom limit 825 px of 1080 (player subtitle bar): text below — error
const SEEK = Array.from({ length: 40 }, (_, i) => ((i + 1) / 40).toFixed(3)).join(",");
if (cmd === "check" && !extra.includes("--caption-zone")) extra = [...extra, "--caption-zone", `x0=0;y0=${(825 / 1080).toFixed(4)};x1=1;y1=1;severity=error;seek=${SEEK}`];
if (cmd === "render" && !extra.includes("--video-frame-format")) extra = [...extra, "--video-frame-format", "png"];
try { execFileSync("npx", ["--yes", "hyperframes@0.8.172", cmd!, ...extra, dir], { stdio: "inherit", env }); } catch (e) { process.exit((e! as {status?:number}).status || 1); }
