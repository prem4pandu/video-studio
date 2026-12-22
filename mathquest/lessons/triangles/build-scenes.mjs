// Generates compositions/*.html and index.html for "Why do bridges love triangles?"
// Run: node build-scenes.mjs   (then npx --yes hyperframes@0.10.28 check --json)
// Scene timing comes from SCENES below; word times are from assets/vo/*.words.json (+V offset).
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const OUT = "compositions";
fs.mkdirSync(OUT, { recursive: true });

const V = 0.3; // voice starts 0.3 s into each scene
const w = (t) => +(t + V).toFixed(2);
const R = (n) => Math.round(n * 10) / 10;
const C = {
  sky: "#cfeaf7", grass: "#8fd16a", grassD: "#6fb04c", hill: "#b6e3a0", river: "#3fa9d6", wave: "#7cc6e8",
  ink: "#0f2a4a", acc: "#ffd54a", wood: "#e0a862", woodD: "#b9783a", red: "#e8574a", white: "#ffffff",
  table: "#f3d3a2", tableD: "#e2b97f", straw: "#ff7aa8",
};

const SCENES = [
  ["hook", 6.0], ["build", 7.0], ["squash", 5.5], ["push", 7.5], ["brace", 6.5], ["hold", 6.5],
  ["props", 7.5], ["cross", 5.5], ["world", 7.0], ["try", 7.5], ["end", 4.5],
];
let acc = 0;
const START = {};
for (const [id, d] of SCENES) { START[id] = +acc.toFixed(2); acc += d; }
const TOTAL = +acc.toFixed(2);

// ---------- shared drawing ----------
const css = (p) => `
#root{position:absolute;inset:0;overflow:hidden;background:${C.sky};font-family:Nunito,sans-serif}
#root svg.${p}-art{position:absolute;left:0;top:0;width:1920px;height:1080px;overflow:visible}
.${p}-se{stroke:${C.woodD};stroke-width:26;stroke-linecap:round}
.${p}-sw{stroke:${C.wood};stroke-width:15;stroke-linecap:round}
.${p}-title{position:absolute;left:0;top:70px;width:1920px;text-align:center;color:${C.ink};font-weight:900;font-size:96px;letter-spacing:-1px;opacity:0}
.${p}-lab{position:absolute;color:${C.ink};font-weight:900;font-size:80px;letter-spacing:-1px;opacity:0;white-space:nowrap}
.${p}-hl{background:${C.acc};padding:0 22px;border-radius:14px;box-shadow:0 6px 0 rgba(15,42,74,.18)}
.${p}-badge text{font:900 30px Nunito,sans-serif;fill:#fff;text-anchor:middle;dominant-baseline:central}
`;
const shadow = (p) => `<filter id="${p}-sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="6" stdDeviation="0" flood-color="${C.ink}" flood-opacity="0.18"/></filter>`;

function landscape(p, { river = true } = {}) {
  const clouds = [[300, 180, 1], [1500, 150, 1.2], [1080, 300, 0.8]]
    .map(([x, y, s]) => `<g transform="translate(${x},${y}) scale(${s})" filter="url(#${p}-sh)"><ellipse cx="0" cy="0" rx="90" ry="38" fill="#fff"/><ellipse cx="-55" cy="12" rx="60" ry="30" fill="#fff"/><ellipse cx="60" cy="10" rx="70" ry="32" fill="#fff"/></g>`).join("");
  const banks = river
    ? `<rect x="0" y="690" width="560" height="390" fill="${C.grass}"/><rect x="1360" y="690" width="560" height="390" fill="${C.grass}"/>
       <rect x="0" y="690" width="560" height="16" fill="${C.grassD}"/><rect x="1360" y="690" width="560" height="16" fill="${C.grassD}"/>
       <rect x="560" y="730" width="800" height="350" fill="${C.river}"/>
       <path d="M600 800 q40 -16 80 0 t80 0 t80 0" stroke="${C.wave}" stroke-width="10" fill="none" stroke-linecap="round"/>
       <path d="M900 900 q40 -16 80 0 t80 0 t80 0 t80 0" stroke="${C.wave}" stroke-width="10" fill="none" stroke-linecap="round"/>
       <path d="M700 1000 q40 -16 80 0 t80 0" stroke="${C.wave}" stroke-width="10" fill="none" stroke-linecap="round"/>`
    : `<rect x="0" y="880" width="1920" height="200" fill="${C.grass}"/><rect x="0" y="880" width="1920" height="16" fill="${C.grassD}"/>`;
  return `<ellipse cx="360" cy="700" rx="520" ry="150" fill="${C.hill}"/><ellipse cx="1560" cy="710" rx="620" ry="180" fill="${C.hill}"/>${clouds}${banks}`;
}

function stick(p, id, [x1, y1], [x2, y2], extra = "") {
  const a = `x1="${R(x1)}" y1="${R(y1)}" x2="${R(x2)}" y2="${R(y2)}"`;
  return `<g id="${id}" ${extra}><line class="${p}-se" ${a}/><line class="${p}-sw" ${a}/></g>`;
}
const joint = (id, [x, y], r = 8) => `<circle id="${id}" cx="${R(x)}" cy="${R(y)}" r="${r}" fill="${C.ink}"/>`;
const stickTw = (id, f1, f2, t1, t2, at, dur, ease = "power2.inOut") =>
  `tl.fromTo("#${id} line",{attr:{x1:${R(f1[0])},y1:${R(f1[1])},x2:${R(f2[0])},y2:${R(f2[1])}}},{attr:{x1:${R(t1[0])},y1:${R(t1[1])},x2:${R(t2[0])},y2:${R(t2[1])}},duration:${dur},ease:"${ease}",immediateRender:false},${at});`;
const jointTw = (id, f, t, at, dur, ease = "power2.inOut") =>
  `tl.fromTo("#${id}",{attr:{cx:${R(f[0])},cy:${R(f[1])}}},{attr:{cx:${R(t[0])},cy:${R(t[1])}},duration:${dur},ease:"${ease}",immediateRender:false},${at});`;
const pts = (a) => a.map(([x, y]) => `${R(x)},${R(y)}`).join(" ");

function pip(p, x, y, s = 1) {
  const arm = (id, sx, hx) => `<g id="${p}-${id}"><line x1="${sx}" y1="-110" x2="${hx}" y2="-55" stroke="${C.ink}" stroke-width="11" stroke-linecap="round"/><circle cx="${hx}" cy="-55" r="15" fill="#fff" stroke="${C.ink}" stroke-width="6"/></g>`;
  return `<g transform="translate(${x},${y}) scale(${s})"><g id="${p}-pip" filter="url(#${p}-sh)">
    <ellipse cx="0" cy="-14" rx="48" ry="16" fill="${C.ink}"/><rect x="-14" y="-42" width="28" height="30" fill="${C.ink}"/>
    ${arm("armL", -62, -128)}${arm("armR", 62, 128)}
    <circle cx="0" cy="-110" r="80" fill="#fff" stroke="${C.ink}" stroke-width="7"/>
    <rect x="-54" y="-152" width="108" height="76" rx="26" fill="${C.ink}"/>
    <g id="${p}-eye"><circle cx="0" cy="-114" r="23" fill="#fff"/><circle id="${p}-pupil" cx="5" cy="-114" r="10" fill="${C.ink}"/></g>
    <line x1="0" y1="-190" x2="0" y2="-226" stroke="${C.ink}" stroke-width="7"/><circle cx="0" cy="-234" r="13" fill="${C.red}" stroke="${C.ink}" stroke-width="5"/>
  </g></g>`;
}
function truck(p, x, y) {
  return `<g transform="translate(${x},${y})"><g id="${p}-truck" filter="url(#${p}-sh)">
    <path d="M-152 -44 L-152 -118 L30 -118 L30 -44 Z" fill="${C.red}" stroke="${C.ink}" stroke-width="5" stroke-linejoin="round"/>
    <rect x="30" y="-152" width="112" height="108" rx="16" fill="${C.red}" stroke="${C.ink}" stroke-width="5"/>
    <rect x="64" y="-138" width="60" height="42" rx="9" fill="${C.sky}" stroke="${C.ink}" stroke-width="4"/>
    <rect x="-158" y="-52" width="306" height="16" rx="7" fill="${C.ink}"/>
    <circle cx="-95" cy="-26" r="26" fill="${C.ink}"/><circle cx="-95" cy="-26" r="9" fill="#cfd8e0"/>
    <circle cx="92" cy="-26" r="26" fill="${C.ink}"/><circle cx="92" cy="-26" r="9" fill="#cfd8e0"/>
  </g></g>`;
}
const badge = (p, id, [x, y], n, fill = C.ink) => `<g id="${id}" class="${p}-badge" opacity="0"><circle cx="${R(x)}" cy="${R(y)}" r="28" fill="${fill}" stroke="#fff" stroke-width="4"/><text x="${R(x)}" y="${R(y) + 1}">${n}</text></g>`;
const pop = (sel, at, s0 = 0.4) => `tl.fromTo("${sel}",{opacity:0,scale:${s0}},{opacity:1,scale:1,duration:0.45,ease:"back.out(2)",transformOrigin:"50% 50%",immediateRender:true},${at});`;
const out = (sel, at, d = 0.25) => `tl.fromTo("${sel}",{opacity:1},{opacity:0,duration:${d},ease:"power1.in",immediateRender:false},${at});`;

// pip acting helpers
const bounce = (p, at) => `tl.fromTo("#${p}-pip",{scaleY:1,y:0},{keyframes:[{scaleY:0.9,duration:0.1},{scaleY:1.08,y:-30,duration:0.16},{scaleY:1,y:0,duration:0.2,ease:"bounce.out"}],transformOrigin:"50% 100%",immediateRender:false},${at});`;
const arm = (p, side, rot, at, dur = 0.3, from = 0) =>
  `tl.fromTo("#${p}-arm${side}",{rotation:${from}},{rotation:${rot},duration:${dur},ease:"back.out(1.6)",svgOrigin:"${side === "L" ? -62 : 62} -110",immediateRender:false},${at});`;
const blink = (p, at) => `tl.fromTo("#${p}-eye",{scaleY:1},{keyframes:[{scaleY:0.1,duration:0.07},{scaleY:1,duration:0.09}],transformOrigin:"50% 50%",immediateRender:false},${at});`;

// ---------- bridge geometry (4 hinged squares, side 200, across the river) ----------
const BX = 560, BY = 690, S = 200, N = 4;
function bridgeState(theta = 0, sag = 0) {
  const r = (theta * Math.PI) / 180, b = [], t = [];
  for (let i = 0; i <= N; i++) {
    const y = BY + sag * Math.sin((Math.PI * i) / N), x = BX + S * i;
    b.push([x, y]); t.push([x + S * Math.sin(r), y - S * Math.cos(r)]);
  }
  return { b, t };
}
function bridgeSVG(p, st, { diags = false, fills = false } = {}) {
  let s = "";
  for (let i = 0; i < N; i++) {
    s += `<polygon id="${p}-fa${i}" points="${pts([st.b[i], st.t[i], st.t[i + 1]])}" fill="${C.acc}" opacity="0"/>`;
    s += `<polygon id="${p}-fb${i}" points="${pts([st.b[i], st.b[i + 1], st.t[i + 1]])}" fill="${C.acc}" opacity="0"/>`;
  }
  if (diags) for (let i = 0; i < N; i++) s += stick(p, `${p}-d${i}`, st.b[i], st.t[i + 1], `opacity="0"`);
  for (let i = 0; i < N; i++) s += stick(p, `${p}-k${i}`, st.b[i], st.b[i + 1]) + stick(p, `${p}-u${i}`, st.t[i], st.t[i + 1]);
  for (let i = 0; i <= N; i++) s += stick(p, `${p}-v${i}`, st.b[i], st.t[i]);
  for (let i = 0; i <= N; i++) s += joint(`${p}-jb${i}`, st.b[i]) + joint(`${p}-jt${i}`, st.t[i]);
  return `<g id="${p}-br" filter="url(#${p}-sh)">${s}</g>`;
}
function bridgeTw(p, A, B, at, dur, ease) {
  let s = "";
  for (let i = 0; i < N; i++) {
    s += stickTw(`${p}-k${i}`, A.b[i], A.b[i + 1], B.b[i], B.b[i + 1], at, dur, ease);
    s += stickTw(`${p}-u${i}`, A.t[i], A.t[i + 1], B.t[i], B.t[i + 1], at, dur, ease);
  }
  for (let i = 0; i <= N; i++) {
    s += stickTw(`${p}-v${i}`, A.b[i], A.t[i], B.b[i], B.t[i], at, dur, ease);
    s += jointTw(`${p}-jb${i}`, A.b[i], B.b[i], at, dur, ease) + jointTw(`${p}-jt${i}`, A.t[i], B.t[i], at, dur, ease);
  }
  return s;
}

// ---------- big close-up square (side 480) ----------
const Q0 = [720, 860], QS = 480;
function bigSq(theta) {
  const r = (theta * Math.PI) / 180, dx = QS * Math.sin(r), dy = QS * Math.cos(r);
  return { b0: Q0, b1: [Q0[0] + QS, Q0[1]], t0: [Q0[0] + dx, Q0[1] - dy], t1: [Q0[0] + QS + dx, Q0[1] - dy] };
}
function bigSqSVG(p, q, { diag = false, fills = false, diagShown = false, fixed = q } = {}) {
  const fa = `<polygon id="${p}-fa" points="${pts([fixed.b0, fixed.t0, fixed.t1])}" fill="${C.acc}" opacity="${fills ? 0.9 : 0}"/>`;
  const fb = `<polygon id="${p}-fb" points="${pts([fixed.b0, fixed.b1, fixed.t1])}" fill="${C.acc}" opacity="${fills ? 0.9 : 0}"/>`;
  const d = diag ? `<g id="${p}-dg" ${diagShown ? "" : 'opacity="0"'}>${stick(p, `${p}-d`, fixed.b0, fixed.t1)}</g>` : "";
  return `<g id="${p}-sq" filter="url(#${p}-sh)">${fa}${fb}${d}${stick(p, `${p}-sb`, q.b0, q.b1)}${stick(p, `${p}-sr`, q.b1, q.t1)}${stick(p, `${p}-st`, q.t0, q.t1)}${stick(p, `${p}-sl`, q.b0, q.t0)}
    ${joint(`${p}-j0`, q.b0, 11)}${joint(`${p}-j1`, q.b1, 11)}${joint(`${p}-j2`, q.t1, 11)}${joint(`${p}-j3`, q.t0, 11)}</g>`;
}
function bigSqTw(p, A, B, at, dur, ease) {
  return stickTw(`${p}-sr`, A.b1, A.t1, B.b1, B.t1, at, dur, ease) + stickTw(`${p}-st`, A.t0, A.t1, B.t0, B.t1, at, dur, ease) +
    stickTw(`${p}-sl`, A.b0, A.t0, B.b0, B.t0, at, dur, ease) + jointTw(`${p}-j2`, A.t1, B.t1, at, dur, ease) + jointTw(`${p}-j3`, A.t0, B.t0, at, dur, ease);
}
// Pip's long arm pushing in from the left
const mitt = (p, [x, y]) => `<g id="${p}-hand" filter="url(#${p}-sh)"><line id="${p}-arm" x1="-120" y1="${y + 80}" x2="${x}" y2="${y}" stroke="${C.ink}" stroke-width="22" stroke-linecap="round"/><circle id="${p}-mitt" cx="${x}" cy="${y}" r="34" fill="#fff" stroke="${C.ink}" stroke-width="8"/></g>`;
const mittTw = (p, f, t, at, dur, ease = "power2.inOut") =>
  `tl.fromTo("#${p}-arm",{attr:{x2:${R(f[0])},y2:${R(f[1])}}},{attr:{x2:${R(t[0])},y2:${R(t[1])}},duration:${dur},ease:"${ease}",immediateRender:false},${at});` +
  `tl.fromTo("#${p}-mitt",{attr:{cx:${R(f[0])},cy:${R(f[1])}}},{attr:{cx:${R(t[0])},cy:${R(t[1])}},duration:${dur},ease:"${ease}",immediateRender:false},${at});`;

const tag = (p, id, x, y, text) => `<g id="${id}" opacity="0" filter="url(#${p}-sh)"><rect x="${x - 120}" y="${y - 34}" width="240" height="68" rx="14" fill="#fff" stroke="${C.ink}" stroke-width="5"/><text x="${x}" y="${y + 2}" font-family="Nunito" font-weight="900" font-size="36" fill="${C.ink}" text-anchor="middle" dominant-baseline="central">${text}</text></g>`;

// ---------- scene files ----------
function scene(id, p, svg, html, tw) {
  const dur = SCENES.find((s) => s[0] === id)[1];
  const file = `<template>
  <style>${css(p)}</style>
  <div id="root" data-composition-id="${id}" data-width="1920" data-height="1080" data-duration="${dur}" data-layout-allow-overflow>
    <div id="${p}-cam" style="position:absolute;inset:0">
      <svg class="${p}-art" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg"><defs>${shadow(p)}</defs>${svg}</svg>
      ${html}
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${tw.join("\n    ")}
    tl.set({}, {}, ${dur});
    window.__timelines["${id}"] = tl;
  </script>
</template>
`;
  fs.writeFileSync(`${OUT}/${id}.html`, file);
}

// 1. hook
{
  const p = "s1";
  const dots = Array.from({ length: 13 }, (_, i) => {
    const t = (i + 1) / 14, x = (1 - t) ** 2 * 520 + 2 * (1 - t) * t * 960 + t * t * 1400, y = (1 - t) ** 2 * 640 + 2 * (1 - t) * t * 360 + t * t * 640;
    return `<circle class="${p}-dot" cx="${R(x)}" cy="${R(y)}" r="10" fill="${C.ink}" opacity="0"/>`;
  }).join("");
  scene("hook", p,
    landscape(p) + pip(p, 170, 690) + truck(p, 430, 690) + dots,
    `<div id="${p}-q" class="${p}-title">How do we get <span class="${p}-hl">across?</span></div>`,
    [
      `tl.fromTo("#${p}-cam",{scale:1.14},{scale:1,duration:1.6,ease:"power2.out",transformOrigin:"45% 70%",immediateRender:true},0);`,
      arm(p, "L", 55, 0.25, 0.25), arm(p, "L", 20, 0.5, 0.2, 55), arm(p, "L", 55, 0.7, 0.2, 20), arm(p, "L", 0, 0.9, 0.3, 55),
      bounce(p, w(0.55)),
      `tl.fromTo("#${p}-pupil",{attr:{cx:5}},{attr:{cx:13},duration:0.2,immediateRender:false},${w(1.91)});`,
      `tl.fromTo("#${p}-truck",{scaleY:1},{keyframes:[{scaleY:0.92,duration:0.1},{scaleY:1.04,duration:0.12},{scaleY:1,duration:0.15}],transformOrigin:"50% 100%",immediateRender:false},${w(2.16)});`,
      blink(p, 2.9),
      pop(`#${p}-q`, w(2.47), 0.7),
      arm(p, "R", -75, w(3.6), 0.35),
      `tl.fromTo(".${p}-dot",{opacity:0,scale:0},{opacity:1,scale:1,duration:0.25,ease:"back.out(3)",transformOrigin:"50% 50%",stagger:0.06,immediateRender:true},${w(3.92)});`,
    ]);
}

// 2. build
{
  const p = "s2", st = bridgeState(0, 0);
  let sq = "";
  for (let i = 0; i < N; i++) {
    sq += `<g id="${p}-q${i}" filter="url(#${p}-sh)">${stick(p, `${p}-q${i}b`, st.b[i], st.b[i + 1])}${stick(p, `${p}-q${i}t`, st.t[i], st.t[i + 1])}${stick(p, `${p}-q${i}l`, st.b[i], st.t[i])}${stick(p, `${p}-q${i}r`, st.b[i + 1], st.t[i + 1])}${joint("", st.b[i]).replace('id=""', "")}${joint("", st.b[i + 1]).replace('id=""', "")}${joint("", st.t[i]).replace('id=""', "")}${joint("", st.t[i + 1]).replace('id=""', "")}</g>`;
  }
  const sides = [[[520, 590], 1], [[660, 450], 2], [[800, 590], 3], [[660, 730], 4]];
  const corners = [st.b[0], st.t[0], st.t[1], st.b[1]];
  const bad = sides.map(([xy, n]) => badge(p, `${p}-s${n}`, xy, n)).join("") +
    corners.map((xy, i) => `<circle id="${p}-c${i}" cx="${xy[0]}" cy="${xy[1]}" r="20" fill="${C.red}" stroke="#fff" stroke-width="5" opacity="0"/>`).join("");
  scene("build", p, landscape(p) + pip(p, 170, 690) + truck(p, 430, 690) + sq + bad,
    `<div id="${p}-q" class="${p}-title" style="top:110px">Strong enough?</div>`,
    [
      ...[0, 1, 2, 3].map((i) => `tl.fromTo("#${p}-q${i}",{y:-760,opacity:1},{y:0,opacity:1,duration:0.45,ease:"back.out(1.3)",immediateRender:true},${(1.1 + 0.3 * i).toFixed(2)});`),
      arm(p, "R", -60, 1.0, 0.3), arm(p, "R", 0, 2.4, 0.3, -60),
      ...[1, 2, 3, 4].map((n, i) => pop(`#${p}-s${n}`, (w(2.0) + 0.2 * i).toFixed(2))),
      ...[0, 1, 2, 3].map((i) => pop(`#${p}-c${i}`, (w(3.2) + 0.15 * i).toFixed(2), 0)),
      blink(p, 3.0),
      pop(`#${p}-q`, w(4.2), 0.7),
      arm(p, "R", -140, w(4.3), 0.35),
      bounce(p, w(4.4)),
    ]);
}

// 3. squash
{
  const p = "s3", A = bridgeState(0, 0), B = bridgeState(30, 60);
  scene("squash", p, landscape(p) + bridgeSVG(p, A) + pip(p, 170, 690) + truck(p, 430, 690),
    `<div id="${p}-q" class="${p}-title" style="top:90px;font-size:150px;color:${C.red};-webkit-text-stroke:4px ${C.ink}">SQUASH!</div>`,
    [
      `tl.fromTo("#${p}-truck",{x:0,y:0,rotation:0},{x:340,duration:1.15,ease:"power1.inOut",immediateRender:false},0.35);`,
      bridgeTw(p, A, B, 1.55, 0.45, "power3.in"),
      `tl.fromTo("#${p}-truck",{x:340,y:0,rotation:0},{x:370,y:46,rotation:11,duration:0.45,ease:"power3.in",svgOrigin:"0 0",immediateRender:false},1.55);`,
      `tl.fromTo("#${p}-eye",{scale:1},{scale:1.3,duration:0.15,transformOrigin:"50% 50%",immediateRender:false},1.75);`,
      arm(p, "L", 120, 1.75, 0.25), arm(p, "R", -120, 1.8, 0.25), bounce(p, 1.8),
      `tl.fromTo("#${p}-q",{opacity:0,scale:0.3,rotation:-14},{opacity:1,scale:1,rotation:-5,duration:0.4,ease:"back.out(2.5)",immediateRender:true},1.95);`,
      `tl.fromTo("#${p}-truck",{x:370,y:46,rotation:11},{x:0,y:0,rotation:0,duration:1.0,ease:"power2.inOut",svgOrigin:"0 0",immediateRender:false},3.7);`,
      `tl.fromTo("#${p}-eye",{scale:1.3},{scale:1,duration:0.3,transformOrigin:"50% 50%",immediateRender:false},4.4);`,
    ]);
}

// 4. push
{
  const p = "s4", A = bigSq(0), B = bigSq(30);
  scene("push", p, landscape(p, { river: false }) + `<rect x="720" y="380" width="480" height="480" fill="none" stroke="${C.ink}" stroke-width="6" stroke-dasharray="18 16" id="${p}-ghost" opacity="0"/>` +
    bigSqSVG(p, A) + mitt(p, [-200, 380]) +
    tag(p, `${p}-g1`, 640, 610, "same") + tag(p, `${p}-g2`, 1200, 370, "same") + tag(p, `${p}-g3`, 1340, 560, "same"),
    `<div id="${p}-l" class="${p}-lab" style="left:1300px;top:170px">new <span class="${p}-hl">shape!</span></div>`,
    [
      mittTw(p, [-200, 380], [688, 380], w(1.2), 0.45, "power2.out"),
      bigSqTw(p, A, B, w(1.75), 1.2, "power2.inOut"),
      mittTw(p, [688, 380], [928, 444], w(1.75), 1.2, "power2.inOut"),
      pop(`#${p}-g1`, w(3.95)), pop(`#${p}-g2`, w(4.15)), pop(`#${p}-g3`, w(4.35)),
      `tl.fromTo("#${p}-ghost",{opacity:0},{opacity:0.55,duration:0.3,immediateRender:true},${w(5.3)});`,
      pop(`#${p}-l`, w(5.52), 0.7),
    ]);
}

// 5. brace
{
  const p = "s5", A = bigSq(30), B = bigSq(0);
  scene("brace", p, landscape(p, { river: false }) + bigSqSVG(p, A, { diag: true, fixed: B }) + mitt(p, [928, 444]),
    `<div id="${p}-qm" class="${p}-lab" style="left:1330px;top:300px;font-size:200px">?</div>
     <div id="${p}-l" class="${p}-lab" style="left:1290px;top:520px;font-size:96px"><span class="${p}-hl">2 triangles!</span></div>`,
    [
      mittTw(p, [928, 444], [-220, 380], 0.15, 0.45, "power2.in"),
      bigSqTw(p, A, B, 0.3, 0.8, "elastic.out(1,0.5)"),
      `tl.fromTo("#${p}-dg",{y:-820,opacity:1},{y:0,opacity:1,duration:0.5,ease:"back.out(1.2)",immediateRender:true},${w(0.66)});`,
      pop(`#${p}-qm`, w(2.4), 0.3),
      out(`#${p}-qm`, w(3.7), 0.15),
      `tl.fromTo("#${p}-fa",{opacity:0},{opacity:0.9,duration:0.2,immediateRender:true},${w(3.82)});`,
      `tl.fromTo("#${p}-fb",{opacity:0},{opacity:0.9,duration:0.2,immediateRender:true},${w(4.04)});`,
      pop(`#${p}-l`, w(4.15), 0.6),
    ]);
}

// 6. hold
{
  const p = "s6", A = bigSq(0);
  const trace = (id, a, b) => `<line id="${id}" x1="${a[0]}" y1="${a[1]}" x2="${a[0]}" y2="${a[1]}" stroke="${C.ink}" stroke-width="12" stroke-linecap="round"/>`;
  const strain = [0, 1, 2].map((i) => `<line class="${p}-str" x1="${640 - i * 6}" y1="${300 + i * 34}" x2="${600 - i * 6}" y2="${280 + i * 34}" stroke="${C.ink}" stroke-width="8" stroke-linecap="round" opacity="0"/>`).join("");
  scene("hold", p, landscape(p, { river: false }) + bigSqSVG(p, A, { diag: true, fills: true, diagShown: true }) +
    trace(`${p}-t1`, A.b0, A.t0) + trace(`${p}-t2`, A.t0, A.t1) + trace(`${p}-t3`, A.t1, A.b0) + mitt(p, [-220, 380]) + strain,
    `<div id="${p}-stamp" class="${p}-lab" style="left:1300px;top:190px;color:${C.red};border:8px solid ${C.red};border-radius:18px;padding:0 26px;background:#fff">Won't budge!</div>
     <div id="${p}-l" class="${p}-lab" style="left:1270px;top:600px;font-size:64px;line-height:1.2">Sides fixed =<br><span class="${p}-hl">shape fixed</span></div>`,
    [
      mittTw(p, [-220, 380], [688, 380], 0.25, 0.35, "power2.out"),
      `tl.fromTo("#${p}-sq",{x:0},{keyframes:[{x:5,duration:0.06},{x:-4,duration:0.06},{x:5,duration:0.06},{x:-3,duration:0.06},{x:4,duration:0.06},{x:-2,duration:0.06},{x:0,duration:0.06}],immediateRender:false},0.65);`,
      `tl.fromTo(".${p}-str",{opacity:0},{opacity:1,duration:0.1,stagger:0.08,immediateRender:true},0.65);`,
      `tl.fromTo(".${p}-str",{opacity:1},{opacity:0,duration:0.2,immediateRender:false},1.6);`,
      `tl.fromTo("#${p}-stamp",{opacity:0,scale:2,rotation:-6},{opacity:1,scale:1,rotation:-6,duration:0.3,ease:"power4.in",immediateRender:true},${w(1.44)});`,
      mittTw(p, [688, 380], [-220, 380], 2.1, 0.4, "power2.in"),
      `tl.fromTo("#${p}-t1",{attr:{x2:${A.b0[0]},y2:${A.b0[1]}}},{attr:{x2:${A.t0[0]},y2:${A.t0[1]}},duration:0.3,immediateRender:false},${w(2.3)});`,
      `tl.fromTo("#${p}-t2",{attr:{x2:${A.t0[0]},y2:${A.t0[1]}}},{attr:{x2:${A.t1[0]},y2:${A.t1[1]}},duration:0.3,immediateRender:false},${w(2.6)});`,
      `tl.fromTo("#${p}-t3",{attr:{x2:${A.t1[0]},y2:${A.t1[1]}}},{attr:{x2:${A.b0[0]},y2:${A.b0[1]}},duration:0.3,immediateRender:false},${w(2.9)});`,
      pop(`#${p}-l`, w(4.2), 0.7),
    ]);
}

// 7. props
{
  const p = "s7", T = [[760, 220], [400, 880], [1120, 880]];
  const sides = [[0, 1], [1, 2], [2, 0]];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const cen = [760, 660];
  const outw = (m, d) => { const vx = m[0] - cen[0], vy = m[1] - cen[1], l = Math.hypot(vx, vy); return [m[0] + (vx / l) * d, m[1] + (vy / l) * d]; };
  const svg = landscape(p, { river: false }) +
    `<polygon id="${p}-fill" points="${pts(T)}" fill="${C.acc}" opacity="0"/>` +
    `<g filter="url(#${p}-sh)">` + sides.map(([a, b], i) => `<g id="${p}-g${i}">${stick(p, `${p}-k${i}`, T[a], T[a], 'opacity="0"')}</g>`).join("") + `</g>` +
    sides.map(([a, b], i) => badge(p, `${p}-b${i}`, outw(mid(T[a], T[b]), 70), i + 1)).join("") +
    T.map((v, i) => `<circle id="${p}-c${i}" cx="${v[0]}" cy="${v[1]}" r="22" fill="${C.red}" stroke="#fff" stroke-width="5" opacity="0"/>`).join("") +
    T.map((v, i) => badge(p, `${p}-cb${i}`, outw(v, 70), i + 1, C.red)).join("");
  scene("props", p, svg,
    `<div id="${p}-a" class="${p}-lab" style="left:1240px;top:260px">3 sides</div>
     <div id="${p}-b" class="${p}-lab" style="left:1240px;top:400px">3 corners</div>
     <div id="${p}-c" class="${p}-lab" style="left:1240px;top:560px"><span class="${p}-hl">only 1 shape</span></div>`,
    [
      ...sides.map(([a, b], i) => stickTw(`${p}-k${i}`, T[a], T[a], T[a], T[b], (w(0.91) + 0.3 * i).toFixed(2), 0.28, "power2.out") + `tl.set("#${p}-k${i}",{opacity:1},${(w(0.91) + 0.3 * i).toFixed(2)});`),
      ...sides.map((_, i) => pop(`#${p}-b${i}`, (w(1.0) + 0.3 * i).toFixed(2))),
      pop(`#${p}-a`, w(1.9), 0.7),
      ...T.map((_, i) => pop(`#${p}-c${i}`, (w(2.63) + 0.2 * i).toFixed(2), 0)),
      ...T.map((_, i) => pop(`#${p}-cb${i}`, (w(2.7) + 0.2 * i).toFixed(2))),
      pop(`#${p}-b`, w(3.3), 0.7),
      out(`.${p}-badge, #${p}-c0, #${p}-c1, #${p}-c2`, w(3.7)),
      ...sides.map(([a, b], i) => { const m = mid(T[a], T[b]), o = outw(m, 110); return `tl.fromTo("#${p}-g${i}",{x:0,y:0,rotation:0},{x:${R(o[0] - m[0])},y:${R(o[1] - m[1])},rotation:${[14, -10, 12][i]},duration:0.45,ease:"power2.out",svgOrigin:"${R(m[0])} ${R(m[1])}",immediateRender:false},${w(3.84)});`; }),
      ...sides.map(([a, b], i) => { const m = mid(T[a], T[b]), o = outw(m, 110); return `tl.fromTo("#${p}-g${i}",{x:${R(o[0] - m[0])},y:${R(o[1] - m[1])},rotation:${[14, -10, 12][i]}},{x:0,y:0,rotation:0,duration:0.5,ease:"power3.inOut",svgOrigin:"${R(m[0])} ${R(m[1])}",immediateRender:false},${w(4.7)});`; }),
      `tl.fromTo("#${p}-fill",{opacity:0},{opacity:0.9,duration:0.25,immediateRender:true},${w(5.3)});`,
      pop(`#${p}-c`, w(5.5), 0.7),
    ]);
}

// 8. cross
{
  const p = "s8", A = bridgeState(0, 0);
  scene("cross", p, landscape(p) + bridgeSVG(p, A, { diags: true }) + pip(p, 170, 690) + truck(p, 430, 690),
    `<div id="${p}-q" class="${p}-title" style="top:110px">Safe!</div>`,
    [
      ...[0, 1, 2, 3].map((i) => `tl.fromTo("#${p}-d${i}",{y:-600,opacity:1},{y:0,opacity:1,duration:0.4,ease:"back.out(1.3)",immediateRender:true},${(w(0.5) + 0.2 * i).toFixed(2)});`),
      ...[0, 1, 2, 3].map((i) => `tl.fromTo("#${p}-fa${i}, #${p}-fb${i}",{opacity:0},{opacity:0.85,duration:0.2,immediateRender:true},${(w(0.5) + 0.2 * i + 0.4).toFixed(2)});`),
      arm(p, "R", -70, 0.5, 0.3),
      `tl.fromTo("#${p}-truck",{x:0},{x:1210,duration:2.2,ease:"power1.inOut",immediateRender:false},${w(1.9)});`,
      `tl.fromTo("#${p}-br",{y:0},{keyframes:[{y:3,duration:0.1},{y:0,duration:0.1},{y:2,duration:0.1},{y:0,duration:0.1}],immediateRender:false},${w(2.3)});`,
      pop(`#${p}-q`, w(3.6), 0.6),
      arm(p, "L", 120, w(3.6), 0.25), arm(p, "R", -140, w(3.6), 0.25, -70), bounce(p, w(3.65)), bounce(p, w(4.2)),
      `tl.fromTo("#${p}-eye",{scaleY:1},{scaleY:0.45,duration:0.15,transformOrigin:"50% 50%",immediateRender:false},${w(3.6)});`,
    ]);
}

// 9. world
{
  const p = "s9";
  const tri = (cls, a) => `<polygon class="${p}-t ${cls}" points="${pts(a)}" fill="${C.acc}" opacity="0"/>`;
  const L = (a, b, wd = 12, col = C.ink) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col}" stroke-width="${wd}" stroke-linecap="round"/>`;
  // house
  let house = `<rect x="300" y="620" width="300" height="260" fill="#fff3e0" stroke="${C.ink}" stroke-width="6"/><rect x="415" y="740" width="70" height="140" fill="${C.red}" stroke="${C.ink}" stroke-width="5"/>`;
  house += tri(`${p}-h`, [[260, 620], [450, 620], [450, 430]]) + tri(`${p}-h`, [[450, 620], [640, 620], [450, 430]]);
  house += L([260, 620], [640, 620], 16, C.woodD) + L([260, 620], [450, 430], 16, C.woodD) + L([640, 620], [450, 430], 16, C.woodD) + L([450, 430], [450, 620], 12, C.woodD);
  // bike
  const rh = [1080, 770], bb = [1240, 770], seat = [1200, 600], head = [1380, 610], fh = [1420, 770];
  let bike = `<circle cx="1080" cy="770" r="105" fill="none" stroke="${C.ink}" stroke-width="12"/><circle cx="1420" cy="770" r="105" fill="none" stroke="${C.ink}" stroke-width="12"/>`;
  bike += tri(`${p}-b`, [rh, seat, bb]) + tri(`${p}-b`, [bb, seat, head]);
  bike += L(rh, seat, 14, C.red) + L(rh, bb, 14, C.red) + L(bb, seat, 14, C.red) + L(seat, head, 14, C.red) + L(bb, head, 14, C.red) + L(head, fh, 14, C.red) + L([1160, 585], [1240, 585], 16) + L([1360, 575], [1410, 560], 14);
  // crane
  let crane = "";
  for (let k = 0; k < 6; k++) { const y0 = 880 - 80 * k, y1 = y0 - 80; if (k % 2 === 0) crane += tri(`${p}-c`, [[1990, y0], [2050, y0], [2050, y1]]); else crane += tri(`${p}-c`, [[1990, y0], [1990, y1], [2050, y1]]); crane += L([1990, y0], [2050, y1], 8); }
  for (let k = 0; k < 9; k++) { const x0 = 1900 + 50 * k; if (k % 2 === 0) crane += tri(`${p}-c`, [[x0, 440], [x0 + 50, 440], [x0 + 25, 400]]); crane += L([x0, 440], [x0 + 25, 400], 7) + L([x0 + 25, 400], [x0 + 50, 440], 7); }
  crane += L([1990, 880], [1990, 400], 12) + L([2050, 880], [2050, 400], 12) + L([1900, 440], [2350, 440], 10) + L([1900, 400], [2350, 400], 10) + L([2300, 440], [2300, 620], 5) + `<rect x="2270" y="620" width="60" height="50" fill="${C.red}" stroke="${C.ink}" stroke-width="5"/>`;
  // truss bridge
  let tb = `<rect x="2480" y="800" width="740" height="280" fill="${C.river}"/>`;
  const bn = [2520, 2680, 2840, 3000, 3160].map((x) => [x, 760]), tn = [2600, 2760, 2920, 3080].map((x) => [x, 600]);
  for (let i = 0; i < 4; i++) tb += tri(`${p}-r`, [bn[i], tn[i], bn[i + 1]]);
  for (let i = 0; i < 4; i++) tb += L(bn[i], tn[i], 12) + L(tn[i], bn[i + 1], 12);
  tb += L([2500, 760], [3180, 760], 18) + L(tn[0], tn[3], 14) + `<rect x="2480" y="760" width="40" height="120" fill="${C.grassD}"/><rect x="3160" y="760" width="40" height="120" fill="${C.grassD}"/>`;
  const labs = [["Roof", 450, "h"], ["Bike", 1250, "b"], ["Crane", 2050, "c"], ["Bridge", 2850, "r"]];
  const labsvg = labs.map(([t, x, k]) => `<g id="${p}-L${k}" opacity="0"><text x="${x}" y="960" font-family="Nunito" font-weight="900" font-size="64" fill="${C.ink}" text-anchor="middle">${t}</text></g>`).join("");
  const svg = `<rect x="0" y="880" width="1920" height="200" fill="${C.grass}"/><rect x="0" y="880" width="1920" height="16" fill="${C.grassD}"/>` +
    `<g id="${p}-strip"><rect x="0" y="880" width="3400" height="200" fill="${C.grass}"/><rect x="0" y="880" width="3400" height="16" fill="${C.grassD}"/><g filter="url(#${p}-sh)">${house}${bike}${crane}${tb}</g>${labsvg}</g>`;
  const on = [["h", 1.18], ["b", 1.64], ["c", 2.45], ["r", 3.28]];
  scene("world", p, svg, `<div id="${p}-q" class="${p}-title">Triangles <span class="${p}-hl">everywhere!</span></div>`,
    [
      `tl.fromTo("#${p}-strip",{x:0},{x:-1250,duration:2.3,ease:"power2.inOut",immediateRender:true},1.4);`,
      ...on.map(([k, t]) => `tl.fromTo(".${p}-${k}",{opacity:0},{opacity:0.9,duration:0.18,stagger:0.03,immediateRender:true},${w(t)});`),
      ...on.map(([k, t]) => pop(`#${p}-L${k}`, w(t), 0.5)),
      pop(`#${p}-q`, w(4.14), 0.7),
    ]);
}

// 10. try
{
  const p = "s10";
  const straw = (a, b) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${C.straw}" stroke-width="24" stroke-linecap="round"/><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#fff" stroke-width="8" stroke-dasharray="16 18" opacity="0.8"/>`;
  const sq = [[450, 790], [790, 790], [790, 450], [450, 450]], tr = [[1150, 790], [1490, 790], [1320, 450]];
  const tapeAt = ([x, y], r) => `<rect class="${p}-tape" x="${x - 26}" y="${y - 16}" width="52" height="32" rx="4" fill="#e6edf4" stroke="${C.ink}" stroke-width="3" opacity="0" transform="rotate(${r} ${x} ${y})"/>`;
  const finger = (id, x, y) => `<g id="${id}" filter="url(#${p}-sh)"><rect x="${x - 34}" y="${y - 260}" width="68" height="250" rx="34" fill="#f6c9a0" stroke="${C.ink}" stroke-width="6"/><rect x="${x - 20}" y="${y - 52}" width="40" height="30" rx="12" fill="#fbe3cf"/></g>`;
  const svg = `<rect width="1920" height="1080" fill="${C.table}"/>` + [220, 470, 720, 970].map((y) => `<rect x="0" y="${y}" width="1920" height="8" fill="${C.tableD}"/>`).join("") +
    `<g id="${p}-sq" filter="url(#${p}-sh)">${sq.map((v, i) => straw(v, sq[(i + 1) % 4])).join("")}</g>` +
    `<g id="${p}-tr" filter="url(#${p}-sh)">${tr.map((v, i) => straw(v, tr[(i + 1) % 3])).join("")}</g>` +
    sq.map((v, i) => tapeAt(v, [20, -25, 15, -10][i])).join("") + tr.map((v, i) => tapeAt(v, [-15, 20, 10][i])).join("") +
    finger(`${p}-f1`, 450, 440) + finger(`${p}-f2`, 1320, 440);
  scene("try", p, svg,
    `<div id="${p}-q" class="${p}-title" style="top:60px">Your turn!</div>
     <div id="${p}-m1" class="${p}-lab" style="left:575px;top:530px;font-size:160px">?</div>
     <div id="${p}-m2" class="${p}-lab" style="left:1280px;top:560px;font-size:160px">?</div>
     <div id="${p}-n" class="${p}-lab" style="left:0;width:1920px;text-align:center;top:880px;font-size:60px">Push each one. <span class="${p}-hl">Which squashes?</span></div>`,
    [
      pop(`#${p}-q`, w(0.05), 0.7),
      `tl.fromTo("#${p}-sq",{y:-80,opacity:0},{y:0,opacity:1,duration:0.4,ease:"back.out(2)",immediateRender:true},${w(0.87)});`, `tl.fromTo("#${p}-tr",{y:-80,opacity:0},{y:0,opacity:1,duration:0.4,ease:"back.out(2)",immediateRender:true},${w(1.53)});`,
      `tl.fromTo(".${p}-tape",{opacity:0},{opacity:0.95,duration:0.12,stagger:0.07,immediateRender:true},${w(2.66)});`,
      `tl.fromTo("#${p}-f1",{y:-700},{y:0,duration:0.45,ease:"power2.out",immediateRender:true},${w(3.3)});`,
      `tl.fromTo("#${p}-f2",{y:-700},{y:0,duration:0.45,ease:"power2.out",immediateRender:true},${w(3.6)});`,
      pop(`#${p}-m1`, w(4.3), 0.3), pop(`#${p}-m2`, w(4.55), 0.3),
      pop(`#${p}-n`, w(5.3), 0.8),
    ]);
}

// 11. end
{
  const p = "s11";
  const svg = landscape(p, { river: false }) +
    `<g id="${p}-tri" filter="url(#${p}-sh)"><polygon points="420,500 820,500 620,160" fill="${C.acc}" stroke="${C.woodD}" stroke-width="22" stroke-linejoin="round"/></g>` + pip(p, 620, 880, 1.3);
  scene("end", p, svg,
    `<div id="${p}-a" class="${p}-lab" style="left:1000px;top:330px;font-size:120px">Triangles</div>
     <div id="${p}-b" class="${p}-lab" style="left:1000px;top:480px;font-size:120px"><span class="${p}-hl">don't squash.</span></div>`,
    [
      `tl.fromTo("#${p}-pip",{y:400},{y:0,duration:0.5,ease:"back.out(1.4)",immediateRender:true},0);`,
      arm(p, "L", 130, 0.3, 0.3), arm(p, "R", -130, 0.3, 0.3),
      `tl.fromTo("#${p}-tri",{y:-600},{y:0,duration:0.55,ease:"back.out(1.5)",immediateRender:true},0.35);`,
      pop(`#${p}-a`, w(0.75), 0.7), pop(`#${p}-b`, w(1.37), 0.7), blink(p, 3.2),
    ]);
}

// ---------- root ----------
const sfx = [];
let n = 0;
const SFXLEN = { "click-soft": 0.36, click: 0.36, "impact-bass-1": 2.1, pop: 0.72, sparkle: 1.8, "whoosh-cinematic": 4.4, "whoosh-short": 0.57, whoosh: 0.57 };
const S_ = (file, t, vol = 0.5) => { const d = Math.min(SFXLEN[file], TOTAL - t); sfx.push(`<audio id="sfx${++n}" class="clip" src="assets/sfx/${file}.mp3" data-start="${(+t).toFixed(2)}" data-duration="${d.toFixed(2)}" data-track-index="${file === "whoosh-cinematic" ? 34 : 30 + (n % 3)}" data-volume="${vol}"></audio>`); };
const at = (id, t) => START[id] + t;
// cuts
[["push", "whoosh-short"], ["props", "whoosh"], ["cross", "whoosh-short"], ["world", "whoosh"], ["try", "whoosh-short"], ["end", "whoosh-cinematic"]]
  .forEach(([id, f]) => S_(f, START[id] - 0.12, 0.35));
// actions
[0, 1, 2, 3].forEach((i) => S_(i % 2 ? "click-soft" : "click", at("build", 1.1 + 0.3 * i + 0.4), 0.6));
S_("impact-bass-1", at("squash", 1.95), 0.6);
S_("click", at("brace", w(0.66) + 0.45), 0.6);
S_("sparkle", at("brace", w(3.82)), 0.4);
S_("pop", at("hold", w(1.44) + 0.25), 0.5);
[0, 1, 2].forEach((i) => S_(i % 2 ? "click-soft" : "click", at("props", w(0.91) + 0.3 * i + 0.25), 0.5));
S_("click", at("props", w(4.7) + 0.5), 0.6);
[0, 1, 2, 3].forEach((i) => S_(i % 2 ? "click-soft" : "click", at("cross", w(0.5) + 0.2 * i + 0.4), 0.55));
[1.18, 1.64, 2.45, 3.28].forEach((t) => S_("pop", at("world", w(t)), 0.4));
S_("sparkle", at("end", 0.85), 0.4);
n = n; // end sparkle overlaps the cinematic whoosh tail on purpose

const hosts = SCENES.map(([id, d], i) => `      <div id="${id}" data-composition-id="${id}" data-composition-src="compositions/${id}.html" data-start="${START[id]}" data-duration="${d}" data-track-index="${i % 2}" data-track-kind="graphics" data-width="1920" data-height="1080"></div>`).join("\n");
const voLen = (id) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `assets/vo/${id}.wav`]).toString().trim();
const vo = SCENES.map(([id]) => `      <audio id="vo-${id}" class="clip" src="assets/vo/${id}.wav" data-start="${(START[id] + V).toFixed(2)}" data-duration="${voLen(id).toFixed(2)}" data-track-index="20" data-volume="1"></audio>`).join("\n");

fs.writeFileSync("index.html", `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: ${C.sky}; }
      #root { width: 100%; height: 100%; position: relative; font-family: Nunito, sans-serif; }
    </style>
  </head>
  <body>
    <!-- Why do bridges love triangles? — MathQuest lesson. Generated by build-scenes.mjs -->
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
${hosts}
${vo}
      <audio id="bgm" class="clip" src="assets/bgm.wav" data-start="0" data-track-index="21" data-volume="0.14"></audio>
      ${sfx.join("\n      ")}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      tl.set({}, {}, ${TOTAL});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`);
console.log("scenes:", SCENES.length, "total:", TOTAL, "s; starts:", JSON.stringify(START));
