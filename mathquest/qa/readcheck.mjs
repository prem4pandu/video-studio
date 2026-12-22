#!/usr/bin/env node
// Readcheck QA gate for HyperFrames lessons. Run from a lesson folder.
//
//   node ../../qa/readcheck.mjs page              before render: layout, overlap, contrast, blank/dead stretches
//   node ../../qa/readcheck.mjs video <file.mp4>  after render: the encoded file itself
//
// page   wraps `hyperframes check` with the stricter sampling we want for lessons: every tween
//        start/end (transient overlaps at scene seams) and the frame-edge check. Mark intended
//        cases in the source, not here: data-layout-allow-occlusion on an element meant to cover
//        text, data-layout-allow-overlap for deliberate layering, data-layout-ignore for decoration.
// video  probes what HyperFrames cannot see from the page: size, fps, length, audio stream, black
//        frames, frozen or silent stretches, loudness. Frozen/silent stretches are allowed inside
//        the lesson's think pauses (the gaps between segments in segments.json, if present).
//        Writes <file>.qa.json next to the video.
//
// Exit 1 on any failure. --strict also fails on warnings.
// page options: --samples-cap 6000
// video options: --width 1920 --height 1080 --fps 30 --lufs -15 --lufs-tol 1 --tp -1 --duration <s>
//          --freeze 3 (seconds of still picture worth reporting) --silence 4

import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const HF = ["--yes", "hyperframes@0.10.28"];
const argv = process.argv.slice(2);
const mode = argv[0];
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i > 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};
const strict = argv.includes("--strict");

if (mode === "page") page();
else if (mode === "video" && argv[1] && !argv[1].startsWith("--")) video(argv[1]);
else {
  console.error("usage: readcheck.mjs page [--strict] | video <file.mp4> [--strict] [options]");
  process.exit(2);
}

function page() {
  // HyperFrames samples at most 1000 transition seams by default; an 85 s lesson has ~3000, so lift the
  // cap or most seams go unchecked. --samples-cap to tune (costs ~2 min per 1000 on an M-series Mac).
  const cap = opt("samples-cap", "6000");
  const args = ["check", "--at-transitions", `--max-transition-samples=${cap}`, "--frame-check", ...(strict ? ["--strict"] : [])];
  console.log(`readcheck page: hyperframes ${args.join(" ")}`);
  const r = spawnSync("npx", [...HF, ...args], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}

function sh(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 << 20 });
  if (r.error) throw r.error;
  return (r.stdout || "") + (r.stderr || "");
}

function video(file) {
  if (!fs.existsSync(file)) { console.error(`readcheck video: no such file ${file}`); process.exit(2); }
  const checks = [];
  const check = (id, ok, detail, blocking = true) =>
    checks.push({ check: id, status: ok ? "pass" : blocking ? "fail" : "warn", detail });

  // Expected length: --duration, else the root composition in index.html.
  let want = opt("duration") && Number(opt("duration"));
  if (!want && fs.existsSync("index.html")) {
    const m = fs.readFileSync("index.html", "utf8").match(/id="root"[^>]*data-duration="([\d.]+)"/);
    if (m) want = Number(m[1]);
  }
  // Think pauses: gaps between consecutive app segments.
  const pauses = [];
  if (fs.existsSync("segments.json")) {
    const segs = JSON.parse(fs.readFileSync("segments.json", "utf8")).segments || [];
    for (let i = 1; i < segs.length; i++) if (segs[i].start > segs[i - 1].end) pauses.push([segs[i - 1].end, segs[i].start]);
  }
  const inPause = (s, e) => pauses.some(([ps, pe]) => s >= ps - 0.5 && e <= pe + 0.5);

  // 1. Delivery format.
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { encoding: "utf8" }));
  const v = probe.streams.find((s) => s.codec_type === "video");
  const a = probe.streams.filter((s) => s.codec_type === "audio");
  const W = Number(opt("width", 1920)), H = Number(opt("height", 1080)), FPS = opt("fps", "30");
  check("delivery.resolution", v && v.width === W && v.height === H, v ? `${v.width}x${v.height}, want ${W}x${H}` : "no video stream");
  check("delivery.fps", v && v.r_frame_rate === `${FPS}/1`, v ? `${v.r_frame_rate}, want ${FPS}/1` : "-");
  const dur = Number(probe.format.duration);
  if (want) check("delivery.duration", Math.abs(dur - want) <= 0.1, `${dur.toFixed(2)} s, composition ${want} s`);
  check("audio.present", a.length === 1, `${a.length} audio stream(s)`);

  // 2. Picture: black frames are always wrong in our lessons; still pictures only inside pauses.
  const black = [...sh("ffmpeg", ["-hide_banner", "-i", file, "-vf", "blackdetect=d=0.1:pix_th=0.08", "-an", "-f", "null", "-"])
    .matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
  check("visual.black_frames", black.length === 0, black.length ? `black at ${fmt(black)}` : "none");

  const freezeD = Number(opt("freeze", 3));
  const fz = sh("ffmpeg", ["-hide_banner", "-i", file, "-vf", `freezedetect=n=0.0005:d=${freezeD}`, "-an", "-f", "null", "-"]);
  const freezes = pair(fz, /freeze_start: ([\d.]+)/g, /freeze_end: ([\d.]+)/g, dur);
  const badFreeze = freezes.filter(([s, e]) => !inPause(s, e));
  check("visual.frozen_stretches", badFreeze.length === 0,
    badFreeze.length ? `picture still ≥${freezeD} s at ${fmt(badFreeze)} (outside think pauses)` : `none outside pauses (${freezes.length} inside)`, false);

  // 3. Sound: long silence outside pauses, loudness and true peak.
  if (a.length) {
    const silD = Number(opt("silence", 4));
    const sil = sh("ffmpeg", ["-hide_banner", "-i", file, "-af", `silencedetect=noise=-50dB:d=${silD}`, "-vn", "-f", "null", "-"]);
    const silences = pair(sil, /silence_start: ([\d.]+)/g, /silence_end: ([\d.]+)/g, dur);
    const badSil = silences.filter(([s, e]) => !inPause(s, e));
    check("audio.silent_stretches", badSil.length === 0,
      badSil.length ? `silent ≥${silD} s at ${fmt(badSil)} (outside think pauses)` : "none outside pauses", false);

    const ebu = sh("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"]);
    const summary = ebu.slice(ebu.lastIndexOf("Summary:"));
    const I = num(summary.match(/I:\s+(-?[\d.]+) LUFS/)), TP = num(summary.match(/Peak:\s+(-?[\d.]+) dBFS/));
    const L = Number(opt("lufs", -15)), tol = Number(opt("lufs-tol", 1)), maxTP = Number(opt("tp", -1));
    check("audio.loudness", I !== null && Math.abs(I - L) <= tol, `${I} LUFS integrated, want ${L} ± ${tol}`);
    check("audio.true_peak", TP !== null && TP <= maxTP + 0.05, `${TP} dBTP, want ≤ ${maxTP}`);
  }

  const failed = checks.filter((c) => c.status === "fail"), warned = checks.filter((c) => c.status === "warn");
  const ok = failed.length === 0 && (!strict || warned.length === 0);
  const report = { file: path.resolve(file), ok, strict, pauses, checks };
  const out = file.replace(/\.mp4$/i, "") + ".qa.json";
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");

  console.log(`readcheck video: ${path.basename(file)}`);
  for (const c of checks) console.log(`  ${{ pass: "✓", warn: "!", fail: "✗" }[c.status]} ${c.check.padEnd(24)} ${c.detail}`);
  console.log(`  ${ok ? "PASS" : "FAIL"}: ${failed.length} failed, ${warned.length} warning(s). Report: ${out}`);
  process.exit(ok ? 0 : 1);
}

function num(m) { return m ? Number(m[1]) : null; }
function fmt(list) { return list.map(([s, e]) => `${s.toFixed(1)}–${e.toFixed(1)} s`).join(", "); }
// Pair start/end markers; a stretch still open at the end of the file ends at the file's end.
function pair(text, reS, reE, end) {
  const s = [...text.matchAll(reS)].map((m) => +m[1]), e = [...text.matchAll(reE)].map((m) => +m[1]);
  return s.map((x, i) => [x, e[i] ?? end]);
}
