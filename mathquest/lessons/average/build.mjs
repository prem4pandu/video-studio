// MathQuest pilot: "Average: Fair Share at the canteen". See SPEC.md.
// node build.mjs → compositions/{canteen,log,end}.html, index.html, segments.json
import fs from "node:fs";
import { execFileSync } from "node:child_process";

fs.mkdirSync("compositions", { recursive: true });
const R = (n) => Math.round(n * 10) / 10;
const F = (n) => (+n).toFixed(2);
const dur = (f) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim();
const WORDS = {};
const words = (id) => {
  if (WORDS[id]) return WORDS[id];
  const d = JSON.parse(fs.readFileSync(`assets/vo/${id}.words.json`, "utf8")).transcription
    .map((s) => ({ w: s.text.trim(), t: s.offsets.from / 1000 })).filter((x) => x.w);
  const L = dur(`assets/vo/${id}.wav`);
  return (WORDS[id] = d.map((x, i) => ({ ...x, e: i + 1 < d.length ? d[i + 1].t : L - 0.05 })));
};

const C = {
  ink: "#17223b", wallTop: "#fde3b8", tile: "#bfe3d6", grout: "#f4fbf8", table: "#e8b878", tableHi: "#f2cc93", edge: "#b97b3f", edgeD: "#8f5a2b",
  board: "#1f4d44", boardD: "#173b34", frame: "#8a5a2b", chalk: "#f3efe4", ychalk: "#ffd54a", rchalk: "#ff8f7e",
  yellow: "#ffd54a", red: "#e0483e", eye: "#9ef3ff", pipRed: "#e8574a",
  dough: "#fff6e6", doughS: "#e9cfa6", paper: "#fbfaf4", rule: "#cfe0f5", margin: "#f19999", pen: "#2b3a55",
};

// ------------------------------------------------------------ voice schedule
// Each scene has its own clock; LINES gives each voice line's start in its scene.
const SCENES = {
  canteen: { s1: 0.3, l1: 2.2, l2: 7.3, l3: 11.2, l4: 19.6, l5: 22.6, l6: 25.0, l7: 30.2, l8: 34.6, l9: 41.0 },
  log: { l10: 0.8, l11: 8.4, l12: 16.5, l13: 22.4 },
  end: { l14: 0.9 },
};
const DUR = { canteen: 46.4, log: 30.0, end: 8.8 };
const START = { canteen: 0, log: DUR.canteen, end: DUR.canteen + DUR.log };
const TOTAL = +(DUR.canteen + DUR.log + DUR.end).toFixed(2);
const PAUSE = { p1: [15.8, 19.3], p2: [12.7, 16.2] }; // canteen-local, log-local
const atS = (scene) => (line, i) => +(SCENES[scene][line] + words(line)[i].t).toFixed(2);
// a voice line must end before the next one (or the pause card) starts: re-voicing can change lengths
for (const [scene, lines] of Object.entries(SCENES)) {
  const e = Object.entries(lines), stops = scene === "canteen" ? [PAUSE.p1[0]] : scene === "log" ? [PAUSE.p2[0]] : [];
  e.forEach(([id, t], i) => {
    const end = t + dur(`assets/vo/${id}.wav`), next = Math.min(...[e[i + 1]?.[1] ?? DUR[scene], ...stops.filter((s) => s > t)]);
    if (end > next - 0.15) console.warn(`WARN ${scene}/${id} ends ${end.toFixed(2)}s, next starts ${next}s`);
  });
}

// ------------------------------------------------------------ shared rig helpers
function lipSync(sel, lineStarts, open = (rx, ry) => `{attr:{rx:${rx},ry:${ry}}}`, rest = "{attr:{rx:13,ry:2.5}}") {
  const out = [];
  const shape = (v) => (/[ou]/.test(v) ? [11, 12] : /[ei]/.test(v) ? [19, 7] : [16, 12]);
  for (const [id, start] of lineStarts) {
    for (const x of words(id)) {
      const syl = x.w.toLowerCase().match(/[aeiouy]+/g) ?? ["a"];
      const span = Math.max(0.12, x.e - x.t), slot = span / syl.length;
      syl.forEach((v, k) => {
        const t0 = start + x.t + k * slot;
        const [rx, ry] = shape(v);
        out.push(`tl.set("${sel}",${open(rx, ry)},${F(t0)});`);
        out.push(`tl.set("${sel}",{attr:{rx:13,ry:${slot > 0.22 ? 5 : 3}}},${F(t0 + slot * 0.7)});`);
      });
    }
    out.push(`tl.set("${sel}",${rest},${F(start + words(id).at(-1).e + 0.05)});`);
  }
  return out;
}

// Pip: the MathQuest robot host (same design as triangles-v2). origin = ground point.
function pipDefs(p) {
  return `<linearGradient id="${p}-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.65" stop-color="#e9f0f6"/><stop offset="1" stop-color="#b9c8d8"/></linearGradient>
  <linearGradient id="${p}-visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#24476d"/><stop offset="1" stop-color="#0b1f38"/></linearGradient>
  <radialGradient id="${p}-ear" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="#ff8a7a"/><stop offset="1" stop-color="#c8423a"/></radialGradient>`;
}
function makePip(p, x, y, s) {
  const shoulder = [x - 60 * s, y - 128 * s];
  const rest = [shoulder[0] - 30 * s, shoulder[1] + 60 * s];
  let hand = rest;
  const art = `<g transform="translate(${x},${y}) scale(${s})">
  <ellipse cx="0" cy="0" rx="74" ry="13" fill="#000" opacity="0.22"/>
  <g id="${p}-pip"><g id="${p}-bob">
    <ellipse cx="0" cy="-24" rx="40" ry="12" fill="${C.ink}"/>
    <g id="${p}-armR"><path d="M58 -128 Q96 -110 104 -72" stroke="${C.ink}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M58 -128 Q96 -110 104 -72" stroke="#fff" stroke-width="11" fill="none" stroke-linecap="round"/><circle cx="104" cy="-68" r="19" fill="#fff" stroke="${C.ink}" stroke-width="6"/></g>
    <rect x="-62" y="-152" width="124" height="122" rx="52" fill="url(#${p}-body)" stroke="${C.ink}" stroke-width="6"/>
    <path d="M-20 -76 L20 -76 L0 -112 Z" fill="${C.yellow}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
    <g id="${p}-head">
      <circle cx="-100" cy="-236" r="19" fill="url(#${p}-ear)" stroke="${C.ink}" stroke-width="5"/><circle cx="100" cy="-236" r="19" fill="url(#${p}-ear)" stroke="${C.ink}" stroke-width="5"/>
      <line x1="0" y1="-312" x2="0" y2="-346" stroke="${C.ink}" stroke-width="7"/><circle cx="0" cy="-352" r="13" fill="${C.pipRed}" stroke="${C.ink}" stroke-width="5"/>
      <rect x="-96" y="-314" width="192" height="156" rx="72" fill="url(#${p}-body)" stroke="${C.ink}" stroke-width="6"/>
      <ellipse cx="-46" cy="-292" rx="34" ry="11" fill="#fff" opacity="0.9" transform="rotate(-14 -46 -292)"/>
      <rect x="-74" y="-290" width="148" height="100" rx="46" fill="url(#${p}-visor)"/>
      <g id="${p}-eyes"><ellipse cx="-31" cy="-246" rx="15" ry="20" fill="${C.eye}"/><ellipse cx="31" cy="-246" rx="15" ry="20" fill="${C.eye}"/>
        <circle cx="-26" cy="-254" r="5" fill="#fff"/><circle cx="36" cy="-254" r="5" fill="#fff"/></g>
      <rect id="${p}-browL" x="-46" y="-282" width="30" height="7" rx="3.5" fill="${C.eye}"/>
      <rect id="${p}-browR" x="16" y="-282" width="30" height="7" rx="3.5" fill="${C.eye}"/>
      <ellipse id="${p}-mouth" cx="0" cy="-210" rx="13" ry="2.5" fill="${C.eye}"/>
    </g>
  </g></g></g>`;
  const armSVG = () => {
    const a = `x1="${R(shoulder[0])}" y1="${R(shoulder[1])}" x2="${R(rest[0])}" y2="${R(rest[1])}"`;
    return `<g id="${p}-arm"><line ${a} stroke="${C.ink}" stroke-width="${R(25 * s)}" stroke-linecap="round"/><line ${a} stroke="#fff" stroke-width="${R(13 * s)}" stroke-linecap="round"/>
    <circle id="${p}-hand" cx="${R(rest[0])}" cy="${R(rest[1])}" r="${R(22 * s)}" fill="#fff" stroke="${C.ink}" stroke-width="${R(7 * s)}"/></g>`;
  };
  const api = {
    svg: () => `<g filter="url(#sh)">${armSVG()}${art}</g>`,
    // move the pointing hand; head leads by 0.1 s
    point(to, t, d = 0.45, ease = "power3.out") {
      const from = hand; hand = to;
      return `tl.fromTo("#${p}-arm line",{attr:{x2:${R(from[0])},y2:${R(from[1])}}},{attr:{x2:${R(to[0])},y2:${R(to[1])}},duration:${d},ease:"${ease}",immediateRender:false},${F(t)});` +
        `tl.fromTo("#${p}-hand",{attr:{cx:${R(from[0])},cy:${R(from[1])}}},{attr:{cx:${R(to[0])},cy:${R(to[1])}},duration:${d},ease:"${ease}",immediateRender:false},${F(t)});` +
        `tl.to("#${p}-head",{rotation:${to === rest ? 0 : to[0] < x ? -7 : 7},svgOrigin:"0 -160",duration:0.3,ease:"power2.inOut"},${F(t - 0.1)});`;
    },
    rest(t, d = 0.4) { return api.point(rest, t, d, "power2.inOut"); },
    blink: (t) => `tl.fromTo("#${p}-eyes",{scaleY:1},{keyframes:[{scaleY:0.08,duration:0.06},{scaleY:1,duration:0.1}],transformOrigin:"50% 50%",immediateRender:false},${F(t)});`,
    brows: (dy, rot, t, d = 0.18) => `tl.to("#${p}-browL",{y:${dy},rotation:${rot},transformOrigin:"50% 50%",duration:${d},ease:"back.out(2)"},${F(t)});tl.to("#${p}-browR",{y:${dy},rotation:${-rot},transformOrigin:"50% 50%",duration:${d},ease:"back.out(2)"},${F(t)});`,
    hop: (t, h = 26) => `tl.fromTo("#${p}-pip",{y:0,scaleY:1},{keyframes:[{scaleY:0.92,duration:0.09},{y:-${h},scaleY:1.05,duration:0.16,ease:"power2.out"},{y:0,scaleY:1,duration:0.22,ease:"bounce.out"}],transformOrigin:"50% 100%",immediateRender:false},${F(t)});`,
    // Arm pivots at the shoulder (58,-128) and is ~76 px long: past about -80° the hand disappears behind the head.
    wave: (t) => `tl.fromTo("#${p}-armR",{rotation:0},{keyframes:[{rotation:-75,duration:0.25,ease:"back.out(2)"},{rotation:-50,duration:0.18},{rotation:-75,duration:0.18},{rotation:-50,duration:0.18},{rotation:-70,duration:0.18}],svgOrigin:"58 -128",immediateRender:false},${F(t)});`,
    idle(total) { let o = ""; for (let t = 0; t < total; t += 1.6) o += `tl.fromTo("#${p}-bob",{y:0},{y:-6,duration:0.8,ease:"sine.inOut",yoyo:true,repeat:1,immediateRender:false},${F(t)});`; return o; },
    lips: (lines) => lipSync(`#${p}-mouth`, lines),
    // raise the free arm toward the board (keeps the long arm clear of the kids)
    raise: (t, hold) => `tl.to("#${p}-armR",{rotation:-70,svgOrigin:"58 -128",duration:0.3,ease:"back.out(2)"},${F(t)});tl.to("#${p}-armR",{rotation:0,svgOrigin:"58 -128",duration:0.25,ease:"power2.inOut"},${F(t + hold)});` + `tl.to("#${p}-head",{rotation:-8,svgOrigin:"0 -160",duration:0.3,ease:"power2.inOut"},${F(t - 0.1)});tl.to("#${p}-head",{rotation:0,svgOrigin:"0 -160",duration:0.3,ease:"power2.inOut"},${F(t + hold)});`,
  };
  return api;
}

// A seated kid behind the table. Head centre (x, 420).
const KIDS = {
  siti: { x: 430, skin: "#e9b48c", name: "Siti" },
  mei: { x: 860, skin: "#f3cfab", name: "Mei" },
  arjun: { x: 1290, skin: "#a86b45", name: "Arjun" },
};
function kidSVG(p, k) {
  const { x, skin } = KIDS[k], hy = 420, ink = C.ink;
  let back = "", hair = "";
  if (k === "siti") {
    back = `<path d="M${x - 118} 560 Q${x - 128} ${hy - 130} ${x} ${hy - 128} Q${x + 128} ${hy - 130} ${x + 118} 560 Q${x} 600 ${x - 118} 560 Z" fill="#8fc7e8" stroke="${ink}" stroke-width="4"/>`;
    hair = `<path d="M${x - 92} ${hy - 6} Q${x - 90} ${hy - 100} ${x} ${hy - 102} Q${x + 90} ${hy - 100} ${x + 92} ${hy - 6} Q${x + 70} ${hy - 72} ${x} ${hy - 74} Q${x - 70} ${hy - 72} ${x - 92} ${hy - 6} Z" fill="#8fc7e8" stroke="${ink}" stroke-width="4"/>
      <path d="M${x - 70} ${hy - 76} Q${x} ${hy - 96} ${x + 70} ${hy - 76}" stroke="#bfe0f2" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  } else if (k === "mei") {
    back = `<path d="M${x - 104} ${hy + 70} Q${x - 116} ${hy - 110} ${x} ${hy - 112} Q${x + 116} ${hy - 110} ${x + 104} ${hy + 70} Z" fill="#1d1b2b" stroke="${ink}" stroke-width="4"/>`;
    hair = `<path d="M${x - 92} ${hy - 10} Q${x - 92} ${hy - 104} ${x} ${hy - 104} Q${x + 92} ${hy - 104} ${x + 92} ${hy - 10} L${x + 74} ${hy - 32} L${x + 46} ${hy - 40} L${x + 14} ${hy - 34} L${x - 18} ${hy - 42} L${x - 50} ${hy - 34} L${x - 76} ${hy - 40} Z" fill="#1d1b2b" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M${x - 40} ${hy - 88} Q${x - 10} ${hy - 98} ${x + 24} ${hy - 92}" stroke="#3a3650" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  } else {
    hair = `<path d="M${x - 94} ${hy - 6} Q${x - 104} ${hy - 96} ${x - 30} ${hy - 110} Q${x + 10} ${hy - 124} ${x + 50} ${hy - 104} Q${x + 104} ${hy - 90} ${x + 94} ${hy - 6} Q${x + 80} ${hy - 50} ${x + 52} ${hy - 62} Q${x + 30} ${hy - 50} ${x + 6} ${hy - 64} Q${x - 22} ${hy - 50} ${x - 48} ${hy - 62} Q${x - 80} ${hy - 50} ${x - 94} ${hy - 6} Z" fill="#191826" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>`;
  }
  const ears = k === "siti" ? "" : `<circle cx="${x - 92}" cy="${hy + 8}" r="17" fill="${skin}" stroke="${ink}" stroke-width="4"/><circle cx="${x + 92}" cy="${hy + 8}" r="17" fill="${skin}" stroke="${ink}" stroke-width="4"/>`;
  const shirt = `<path d="M${x - 132} 780 L${x - 132} 600 Q${x - 130} 528 ${x - 54} 516 L${x + 54} 516 Q${x + 130} 528 ${x + 132} 600 L${x + 132} 780 Z" fill="#ffffff" stroke="${ink}" stroke-width="4"/>
    <path d="M${x - 46} 516 L${x} 560 L${x + 46} 516" fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M${x - 46} 516 L${x - 30} 580 L${x} 560 Z M${x + 46} 516 L${x + 30} 580 L${x} 560 Z" fill="#eef3f8" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="${x + 44}" y="600" width="46" height="30" rx="5" fill="#2f5aa8" stroke="${ink}" stroke-width="3"/>`;
  const neck = `<rect x="${x - 26}" y="${hy + 70}" width="52" height="40" fill="${skin}" stroke="${ink}" stroke-width="4"/>`;
  const face = `<g id="${p}-head">
    ${back}${neck}${ears}<circle cx="${x}" cy="${hy}" r="${k === "siti" ? 84 : 92}" fill="${skin}" stroke="${ink}" stroke-width="4"/>${hair}
    <circle cx="${x - 52}" cy="${hy + 34}" r="14" fill="#ff8b8b" opacity="0.35"/><circle cx="${x + 52}" cy="${hy + 34}" r="14" fill="#ff8b8b" opacity="0.35"/>
    <g id="${p}-eyes"><ellipse cx="${x - 32}" cy="${hy + 2}" rx="14" ry="16" fill="#fff" stroke="${ink}" stroke-width="3"/><ellipse cx="${x + 32}" cy="${hy + 2}" rx="14" ry="16" fill="#fff" stroke="${ink}" stroke-width="3"/>
      <g id="${p}-pupils"><circle cx="${x - 32}" cy="${hy + 4}" r="8" fill="${ink}"/><circle cx="${x + 32}" cy="${hy + 4}" r="8" fill="${ink}"/>
      <circle cx="${x - 29}" cy="${hy}" r="2.8" fill="#fff"/><circle cx="${x + 35}" cy="${hy}" r="2.8" fill="#fff"/></g></g>
    <rect id="${p}-browL" x="${x - 48}" y="${hy - 32}" width="30" height="7" rx="3.5" fill="${ink}"/>
    <rect id="${p}-browR" x="${x + 18}" y="${hy - 32}" width="30" height="7" rx="3.5" fill="${ink}"/>
    <path id="${p}-mSmile" d="M${x - 24} ${hy + 44} Q${x} ${hy + 66} ${x + 24} ${hy + 44}" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path id="${p}-mFrown" d="M${x - 20} ${hy + 58} Q${x} ${hy + 42} ${x + 20} ${hy + 58}" stroke="${ink}" stroke-width="5" fill="none" stroke-linecap="round" opacity="0"/>
    <ellipse id="${p}-mOpen" cx="${x}" cy="${hy + 52}" rx="13" ry="4" fill="#7a2630" stroke="${ink}" stroke-width="3" opacity="0"/>
  </g>`;
  return `<g id="${p}"><g id="${p}-body">${shirt}</g>${face}</g>`;
}
// forearms resting on the table top (drawn after the table)
function kidArms(p, k) {
  const { x, skin } = KIDS[k], ink = C.ink;
  const arm = (side) => {
    const sx = x + side * 118;
    return `<path d="M${sx} 640 Q${sx + side * 30} 700 ${sx - side * 6} 748" stroke="${ink}" stroke-width="58" fill="none" stroke-linecap="round"/>
    <path d="M${sx} 640 Q${sx + side * 30} 700 ${sx - side * 6} 748" stroke="#fff" stroke-width="50" fill="none" stroke-linecap="round"/>
    <ellipse cx="${sx - side * 24}" cy="760" rx="36" ry="22" fill="${skin}" stroke="${ink}" stroke-width="4"/>`;
  };
  return `<g id="${p}-armL">${arm(-1)}</g><g id="${p}-armR">${arm(1)}</g>`;
}
function kidApi(p) {
  const MOUTHS = ["mSmile", "mFrown", "mOpen"];
  return {
    // a take: anticipation, squash, new face, settle
    mood(state, t) {
      const show = { happy: "mSmile", cross: "mFrown", oh: "mOpen" }[state];
      const browY = { happy: 0, cross: 6, oh: -10 }[state], browR = { happy: 0, cross: 14, oh: -6 }[state];
      return `tl.fromTo("#${p}-head",{scaleY:1,y:0},{keyframes:[{scaleY:0.96,y:4,duration:0.08},{scaleY:1.03,y:-6,duration:0.12,ease:"power2.out"},{scaleY:1,y:0,duration:0.25,ease:"back.out(2)"}],svgOrigin:"${KIDS[p.split("-")[1]].x} 520",immediateRender:false},${F(t)});` +
        MOUTHS.map((m) => `tl.set("#${p}-${m}",{opacity:${m === show ? 1 : 0}},${F(t + 0.1)});`).join("") +
        (state === "oh" ? `tl.set("#${p}-mOpen",{attr:{ry:14}},${F(t + 0.1)});` : "") +
        `tl.to("#${p}-browL",{y:${browY},rotation:${browR},svgOrigin:"${KIDS[p.split("-")[1]].x - 33} ${420 - 28}",duration:0.18,ease:"back.out(2)"},${F(t + 0.08)});` +
        `tl.to("#${p}-browR",{y:${browY},rotation:${-browR},svgOrigin:"${KIDS[p.split("-")[1]].x + 33} ${420 - 28}",duration:0.18,ease:"back.out(2)"},${F(t + 0.08)});`;
    },
    look: (dx, dy, t, d = 0.25) => `tl.to("#${p}-pupils",{x:${dx},y:${dy},duration:${d},ease:"power2.inOut"},${F(t)});`,
    blink: (t) => `tl.fromTo("#${p}-eyes",{scaleY:1},{keyframes:[{scaleY:0.1,duration:0.06},{scaleY:1,duration:0.1}],transformOrigin:"50% 50%",immediateRender:false},${F(t)});`,
    breathe(total, phase) { let o = ""; for (let t = phase; t < total - 2.4; t += 2.4) o += `tl.fromTo("#${p}-body",{scaleY:1},{scaleY:1.015,duration:1.2,ease:"sine.inOut",yoyo:true,repeat:1,transformOrigin:"50% 100%",immediateRender:false},${F(t)});`; return o; },
  };
}

// A dumpling centred on its own origin; outer g is positioned by GSAP, inner .dj squashes.
const dumpling = (id) => `<g id="${id}"><g id="${id}-j" filter="url(#sh)">
  <path d="M-58 16 Q-62 -30 0 -34 Q62 -30 58 16 Q0 32 -58 16 Z" fill="${C.dough}" stroke="${C.ink}" stroke-width="3.5"/>
  <path d="M-50 12 Q0 26 50 12 Q40 24 0 27 Q-40 24 -50 12 Z" fill="${C.doughS}"/>
  <path d="M-34 -26 q5 9 0 17 M-12 -32 q5 10 0 19 M12 -32 q-5 10 0 19 M34 -26 q-5 9 0 17" stroke="${C.ink}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.65"/>
  <ellipse cx="-22" cy="-14" rx="12" ry="6" fill="#fff" opacity="0.8"/></g></g>`;

// ------------------------------------------------------------ the canteen set
const PLATE_Y = 900, STEP = 42;
const towerPos = (k, i) => [KIDS[k].x, PLATE_Y - 18 - i * STEP];
function canteenSet(p, { boardHTML = "" } = {}) {
  const tiles = [];
  for (let x = 0; x <= 1920; x += 96) tiles.push(`<line x1="${x}" y1="520" x2="${x}" y2="700" stroke="${C.grout}" stroke-width="6"/>`);
  for (let y = 520; y <= 700; y += 60) tiles.push(`<line x1="0" y1="${y}" x2="1920" y2="${y}" stroke="${C.grout}" stroke-width="6"/>`);
  const plates = Object.keys(KIDS).map((k) => `<g filter="url(#sh)"><ellipse cx="${KIDS[k].x}" cy="${PLATE_Y}" rx="150" ry="36" fill="#dfe8ee" stroke="${C.ink}" stroke-width="4"/><ellipse cx="${KIDS[k].x}" cy="${PLATE_Y - 4}" rx="112" ry="22" fill="#ffffff"/></g>`).join("");
  return `
    <rect width="1920" height="520" fill="${C.wallTop}"/>
    <rect y="520" width="1920" height="180" fill="${C.tile}"/>${tiles.join("")}
    <rect y="512" width="1920" height="12" fill="#e9c48f"/>
    <!-- wall clock and drinks stall sign: the canteen's own furniture -->
    <g transform="translate(200,170)"><circle r="78" fill="#fff" stroke="${C.ink}" stroke-width="8"/><circle r="6" fill="${C.ink}"/>
      <line x1="0" y1="0" x2="0" y2="-50" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/><line x1="0" y1="0" x2="36" y2="14" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>
      ${Array.from({ length: 12 }, (_, i) => `<line x1="0" y1="-64" x2="0" y2="-56" stroke="${C.ink}" stroke-width="5" transform="rotate(${i * 30})"/>`).join("")}</g>
    <g transform="translate(1530,90)"><rect width="300" height="110" rx="14" fill="${C.red}" stroke="${C.ink}" stroke-width="6"/>
      <text x="150" y="74" text-anchor="middle" style="font:800 58px 'Baloo 2';fill:#fff">DRINKS</text></g>
    <rect x="1560" y="200" width="12" height="320" fill="#d1a36b"/><rect x="1790" y="200" width="12" height="320" fill="#d1a36b"/>
    <!-- menu board -->
    <rect x="506" y="26" width="908" height="288" rx="10" fill="${C.frame}"/>
    <rect x="522" y="42" width="876" height="256" rx="4" fill="${C.board}"/>
    <rect x="522" y="42" width="876" height="256" fill="#fff" filter="url(#tex)"/>
    <!-- kids -->
    ${Object.keys(KIDS).map((k) => kidSVG(`${p}-${k}`, k)).join("")}
    <!-- table -->
    <rect y="700" width="1920" height="280" fill="${C.table}"/>
    <rect y="700" width="1920" height="14" fill="${C.tableHi}"/>
    <path d="M0 860 Q500 820 1100 880 T1920 850" stroke="#dca86a" stroke-width="5" fill="none" opacity="0.6"/>
    
    <rect y="975" width="1920" height="105" fill="${C.edge}"/><rect y="975" width="1920" height="8" fill="${C.edgeD}"/>
    ${Object.keys(KIDS).map((k) => kidArms(`${p}-${k}`, k)).join("")}
    ${plates}`;
}
const defs = (extra = "") => `<defs>
  <filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="8" stdDeviation="6" flood-color="#3b2410" flood-opacity="0.25"/></filter>
  <filter id="tex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.07 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  ${extra}</defs>`;

// chalk/pen lines (HTML), revealed left → right like writing
const line = (id, left, top, html, size, color, extra = "") => `<div id="${id}" class="hand" style="left:${left}px;top:${top}px;font-size:${size}px;color:${color};clip-path:inset(0 100% -20% 0);${extra}">${html}</div>`;
const write = (id, t, d = 0.6) => `tl.fromTo("#${id}",{clipPath:"inset(0 100% -20% 0)"},{clipPath:"inset(0 0% -20% 0)",duration:${d},ease:"none",immediateRender:true},${F(t)});`;
const show = (sel, t, d = 0.15) => `tl.fromTo("${sel}",{opacity:0},{opacity:1,duration:${d},ease:"power1.out",immediateRender:true},${F(t)});`;
const wipe = (sel, t) => `tl.fromTo("${sel}",{opacity:1,filter:"blur(0px)"},{opacity:0,filter:"blur(8px)",duration:0.18,ease:"power1.in",immediateRender:false},${F(t)});`;
const pop = (sel, t, from = 0.4) => `tl.fromTo("${sel}",{scale:${from},opacity:0},{scale:1,opacity:1,duration:0.4,ease:"back.out(2.2)",immediateRender:true},${F(t)});`;

// carry an element in an arc from a to b, landing with a squash
function carry(id, a, b, t, d = 0.55, lift = 120) {
  const peak = Math.min(a[1], b[1]) - lift;
  return `tl.fromTo("#${id}",{x:${R(a[0])}},{x:${R(b[0])},duration:${d},ease:"power1.inOut",immediateRender:false},${F(t)});` +
    `tl.fromTo("#${id}",{y:${R(a[1])}},{y:${R(peak)},duration:${d / 2},ease:"power2.out",immediateRender:false},${F(t)});` +
    `tl.fromTo("#${id}",{y:${R(peak)}},{y:${R(b[1])},duration:${d / 2},ease:"power2.in",immediateRender:false},${F(t + d / 2)});` +
    `tl.fromTo("#${id}-j",{scaleY:1,scaleX:1},{keyframes:[{scaleY:0.78,scaleX:1.12,duration:0.07},{scaleY:1,scaleX:1,duration:0.3,ease:"back.out(3)"}],transformOrigin:"50% 100%",immediateRender:false},${F(t + d)});`;
}
const slide = (id, a, b, t, d, ease = "power3.inOut") => `tl.fromTo("#${id}",{x:${R(a[0])},y:${R(a[1])}},{x:${R(b[0])},y:${R(b[1])},duration:${d},ease:"${ease}",immediateRender:false},${F(t)});`;

const SFX = [];
const sfx = (file, absT, vol = 0.5, peak = 0) => SFX.push({ file, t: +(absT - peak).toFixed(2), vol });
const PEAK = { pop: 0.117, "click-soft": 0.071, slap: 0.058, swish: 0.109, whoosh: 0.16, "whoosh-short": 0.16, page: 0.645, penclick: 0.259, sparkle: 0.025, boing: 0.036 };
const fx = (scene, name, t, vol = 0.45) => sfx(name, START[scene] + t + 1 / 30, vol, PEAK[name]);

// ============================================================ scene 1: canteen
{
  const S = "canteen", p = "c", at = atS(S), L = SCENES[S], D = DUR[S];
  const pip = makePip(`${p}-pip`, 1700, 1004, 0.95);
  const kid = Object.fromEntries(Object.keys(KIDS).map((k) => [k, kidApi(`${p}-${k}`)]));
  const towers = { siti: ["d0", "d1"], mei: ["d2", "d3", "d4", "d5", "d6", "d7", "d8"], arjun: ["d9", "d10", "d11", "d12", "d13", "d14"] };
  const pos = {}; // current position of each dumpling
  for (const k in towers) towers[k].forEach((id, i) => (pos[id] = towerPos(k, i)));
  const badgeY = (n) => PLATE_Y - 18 - (n - 1) * STEP - 150;
  const tw = [];
  // dumplings start in place
  for (const id in pos) tw.push(`tl.set("#${id}",{x:${pos[id][0]},y:${pos[id][1]}},0);`);

  const svg = `<svg class="art" viewBox="0 0 1920 1080">${defs(pipDefs(`${p}-pip`))}
    ${canteenSet(p)}
    <g id="c-level" opacity="0"><line x1="230" y1="${R(PLATE_Y - 18 - 4 * STEP - 40)}" x2="1490" y2="${R(PLATE_Y - 18 - 4 * STEP - 40)}" stroke="${C.yellow}" stroke-width="10" stroke-dasharray="26 18" stroke-linecap="round" id="c-levelLine"/></g>
    ${Array.from({ length: 15 }, (_, i) => dumpling(`d${i}`)).join("")}
    ${pip.svg()}
    <g id="c-book" opacity="0"><g filter="url(#sh)"><rect x="660" y="760" width="400" height="280" rx="12" fill="#3f6fd1" stroke="${C.ink}" stroke-width="6"/>
      <rect x="690" y="780" width="352" height="240" rx="6" fill="${C.paper}"/>
      ${Array.from({ length: 6 }, (_, i) => `<line x1="690" y1="${812 + i * 36}" x2="1042" y2="${812 + i * 36}" stroke="${C.rule}" stroke-width="4"/>`).join("")}
      <line x1="722" y1="780" x2="722" y2="1020" stroke="${C.margin}" stroke-width="4"/>
      ${Array.from({ length: 8 }, (_, i) => `<circle cx="${700 + i * 46}" cy="770" r="10" fill="#c9d2de" stroke="${C.ink}" stroke-width="4"/>`).join("")}
      <text x="866" y="842" text-anchor="middle" style="font:44px 'Patrick Hand';fill:${C.pen}">Mei's reading log</text></g></g>
  </svg>`;

  // badges (HTML so numbers can count)
  const badge = (k, n) => `<div id="c-b-${k}" class="badge" style="left:${KIDS[k].x - 46}px;top:0px;opacity:0"><span id="c-bn-${k}">${n}</span></div>`;
  const html = `
    ${badge("siti", 2)}${badge("mei", 7)}${badge("arjun", 6)}
    ${["siti", "mei", "arjun"].map((k) => `<div class="name" style="left:${KIDS[k].x - 100}px;top:986px;width:200px">${KIDS[k].name}</div>`).join("")}
    <div id="c-board" class="boardtext">
      ${line("c-today", 70, 60, 'Today: <span style="color:' + C.ychalk + '">dumplings!</span>', 88, C.chalk)}
      ${line("c-q", 50, 34, 'More than 7, or less?', 76, C.chalk)}
      <div id="c-opts" style="position:absolute;left:50px;top:146px;opacity:0"><span class="opt">More</span><span class="opt">Less</span></div>
      <div id="c-pz" style="position:absolute;left:664px;top:118px;width:150px;height:130px;opacity:0">
        <svg width="120" height="120" viewBox="0 0 120 120" style="position:absolute;left:15px;top:0"><circle cx="60" cy="60" r="48" stroke="#2c6b5f" stroke-width="12" fill="none"/>
        <circle id="c-ring" cx="60" cy="60" r="48" stroke="${C.ychalk}" stroke-width="12" fill="none" stroke-dasharray="301.6" stroke-dashoffset="0" transform="rotate(-90 60 60)" stroke-linecap="round"/></svg>
        <div class="hand" style="left:0;top:118px;width:150px;text-align:center;font-size:40px;color:${C.ychalk};clip-path:none">Pause &amp; think</div></div>
      <div id="c-ans" class="hand" style="left:360px;top:146px;font-size:66px;color:${C.ychalk};opacity:0;clip-path:none">✓ Less</div>
      ${line("c-avg1", 70, 40, 'average = <span style="color:' + C.ychalk + '">5</span>', 92, C.chalk)}
      ${line("c-avg2", 70, 150, 'the fair share', 72, C.chalk)}
      ${line("c-total", 70, 70, 'all together = <span id="c-cnt">0</span>', 92, C.chalk)}
      <div id="c-eq" class="hand" style="left:70px;top:56px;font-size:116px;color:${C.chalk};clip-path:none"><span id="c-e1" style="opacity:0">15</span> <span id="c-e2" style="opacity:0">÷</span> <span id="c-e3" style="opacity:0">3</span> <span id="c-e4" style="opacity:0">= <span style="color:${C.ychalk}">5</span></span></div>
      ${line("c-rule", 70, 82, '<span style="color:' + C.ychalk + '">average</span> = total ÷ how many', 70, C.chalk)}
    </div>`;

  // ---- hook: the slap
  tw.push(`tl.fromTo("#c-siti-armR",{y:0,rotation:0},{keyframes:[{y:-70,rotation:-10,duration:0.14,ease:"power2.out"},{y:0,rotation:0,duration:0.1,ease:"power3.in"}],svgOrigin:"548 640",immediateRender:false},0.16);`);
  for (const id in pos) tw.push(`tl.fromTo("#${id}-j",{y:0},{keyframes:[{y:-22,duration:0.12,ease:"power2.out"},{y:0,duration:0.24,ease:"bounce.out"}],immediateRender:false},${F(0.42 + (+id.slice(1) % 4) * 0.015)});`);
  tw.push(`tl.fromTo("#c-cam",{x:0},{keyframes:[{x:-7,duration:0.04},{x:6,duration:0.04},{x:-4,duration:0.04},{x:2,duration:0.04},{x:0,duration:0.04}],immediateRender:false},0.42);`);
  fx(S, "slap", 0.4, 0.6);
  tw.push(`tl.set("#c-siti-mFrown",{opacity:1},0);tl.set("#c-siti-mSmile",{opacity:0},0);tl.set("#c-siti-browL",{y:6,rotation:14,svgOrigin:"397 392"},0);tl.set("#c-siti-browR",{y:6,rotation:-14,svgOrigin:"463 392"},0);`);
  // Siti talks (s1): open mouth on each syllable
  for (const x of words("s1")) { const t0 = L.s1 + x.t; tw.push(`tl.set("#c-siti-mOpen",{opacity:1,attr:{ry:13}},${F(t0)});tl.set("#c-siti-mFrown",{opacity:0},${F(t0)});tl.set("#c-siti-mOpen",{attr:{ry:6}},${F(t0 + 0.12)});`); }
  tw.push(`tl.set("#c-siti-mOpen",{opacity:0},${F(L.s1 + 1.6)});tl.set("#c-siti-mFrown",{opacity:1},${F(L.s1 + 1.6)});`);
  tw.push(kid.mei.look(-10, 0, 0.5), kid.arjun.look(-12, 0, 0.6), kid.mei.mood("oh", 0.55), kid.arjun.mood("oh", 0.7));
  tw.push(`tl.set("#c-today",{clipPath:"inset(0 0% -20% 0)"},0);`);

  // ---- l1: name each pile, Pip points
  const named = [["siti", 3], ["mei", 7], ["arjun", 11]];
  for (const [k, i] of named) {
    const t = at("l1", i), n = towers[k].length;
    tw.push(`tl.set("#c-b-${k}",{y:${badgeY(n)}},0);`, pop(`#c-b-${k}`, t));
    tw.push(pip.point([KIDS[k].x + 60, badgeY(n) + 120], t - 0.35, 0.4));
    fx(S, "pop", t + 0.05, 0.35);
  }
  tw.push(kid.mei.mood("happy", at("l1", 7) - 0.2), kid.arjun.mood("happy", at("l1", 11) - 0.2));
  tw.push(kid.mei.look(0, 0, 2.4), kid.arjun.look(0, 0, 2.5));
  // ---- l2: make it fair, camera push
  tw.push(pip.rest(L.l2 + 0.2));
  tw.push(`tl.fromTo("#c-cam",{scale:1},{scale:1.06,duration:3.2,ease:"power2.inOut",transformOrigin:"860px 620px",immediateRender:false},${F(L.l2 + 0.2)});`);
  // ---- l3: the board becomes the question
  const p1a0 = PAUSE.p1[0];
  tw.push(wipe("#c-today", L.l3 + 1.5), write("c-q", at("l3", 6), 0.9), show("#c-opts", at("l3", 12) - 0.3, 0.2));
  tw.push(pip.point([1392, 302], L.l3 + 1.4, 0.5), pip.rest(p1a0 + 0.2));
  for (const k in KIDS) tw.push(kid[k].look(k === "siti" ? 8 : k === "mei" ? 0 : -8, -8, L.l3 + 1.7 + (k === "mei" ? 0.1 : k === "arjun" ? 0.2 : 0)));
  // ---- PAUSE 1
  const [p1a, p1b] = PAUSE.p1;
  tw.push(show("#c-pz", p1a, 0.2), `tl.fromTo("#c-ring",{attr:{"stroke-dashoffset":0}},{attr:{"stroke-dashoffset":301.6},duration:3,ease:"none",immediateRender:false},${F(p1a + 0.2)});`);
  tw.push(`tl.to("#${p}-pip-head",{rotation:-10,svgOrigin:"0 -160",duration:0.4,ease:"power2.inOut"},${F(p1a + 0.6)});`);
  tw.push(wipe("#c-pz", p1b - 0.1), `tl.to("#${p}-pip-head",{rotation:0,svgOrigin:"0 -160",duration:0.3},${F(p1b - 0.1)});`);
  // ---- l4/l5: Mei gives 2, Arjun gives 1
  tw.push(`tl.fromTo("#c-ans",{opacity:0,scale:0.6},{opacity:1,scale:1,duration:0.35,ease:"back.out(2)",immediateRender:true},${F(at("l4", 0))});`, `tl.to("#c-opts .opt:first-child",{opacity:0.3,duration:0.2},${F(at("l4", 0))});`, `tl.to("#c-opts .opt:last-child",{opacity:0,duration:0.15},${F(at("l4", 0))});`);
  fx(S, "click-soft", at("l4", 0), 0.4);
  const move = (from, to, t) => {
    const id = towers[from].pop(), b = towerPos(to, towers[to].length);
    tw.push(carry(id, pos[id], b, t)); pos[id] = b; towers[to].push(id);
    for (const k of [from, to]) {
      const n = towers[k].length;
      tw.push(`tl.to("#c-b-${k}",{y:${badgeY(n)},duration:0.35,ease:"power2.inOut"},${F(t + 0.3)});`, `tl.set("#c-bn-${k}",{innerText:${n}},${F(t + 0.55)});`);
    }
    fx(S, "swish", t + 0.05, 0.3); fx(S, ["pop", "click-soft"][towers[to].length % 2], t + 0.55, 0.35);
  };
  tw.push(pip.point([KIDS.mei.x + 50, badgeY(7) + 140], at("l4", 1) - 0.3, 0.4));
  tw.push(kid.mei.look(-12, 2, at("l4", 2)), kid.siti.look(10, 2, at("l4", 2)), kid.arjun.look(-14, 2, at("l4", 2)));
  move("mei", "siti", at("l4", 2));
  move("mei", "siti", at("l4", 2) + 0.42);
  tw.push(kid.siti.mood("oh", at("l4", 2) + 1.0));
  tw.push(pip.point([KIDS.arjun.x - 40, badgeY(6) + 140], at("l5", 0) - 0.3, 0.4));
  tw.push(kid.arjun.look(-16, 2, at("l5", 1) - 0.2));
  move("arjun", "siti", at("l5", 1));
  // ---- l6: level line, average = 5
  const tl6 = at("l6", 3);
  tw.push(pip.rest(L.l6), `tl.fromTo("#c-level",{opacity:0},{opacity:1,duration:0.1,immediateRender:true},${F(tl6)});`,
    `tl.fromTo("#c-levelLine",{scaleX:0},{scaleX:1,svgOrigin:"230 0",duration:0.6,ease:"power2.inOut",immediateRender:true},${F(tl6)});`);
  for (const k in KIDS) tw.push(`tl.to("#c-b-${k}",{backgroundColor:"${C.yellow}",color:"${C.ink}",duration:0.2},${F(tl6 + 0.4)});`);
  fx(S, "sparkle", tl6 + 0.1, 0.35);
  tw.push(kid.siti.mood("happy", tl6 + 0.2), kid.mei.mood("happy", tl6 + 0.35), kid.arjun.mood("happy", tl6 + 0.28));
  for (const k in KIDS) tw.push(kid[k].look(0, 0, tl6));
  tw.push(wipe("#c-q, #c-opts, #c-ans", L.l6 + 0.2), write("c-avg1", at("l6", 7) - 0.1, 0.7), write("c-avg2", at("l6", 10), 0.8), pip.hop(at("l6", 10)));
  // ---- l7: all together: a row of 15, counted
  const row = (i) => [190 + i * 96, 820];
  const tGather = at("l7", 4) - 0.1;
  tw.push(wipe("#c-avg1, #c-avg2", L.l7 + 0.1), `tl.to("#c-level",{opacity:0,duration:0.2},${F(L.l7 + 0.1)});`);
  for (const k in KIDS) tw.push(`tl.to("#c-b-${k}",{opacity:0,scale:0.6,duration:0.2,ease:"power3.in"},${F(tGather - 0.2)});`);
  const ids = Array.from({ length: 15 }, (_, i) => `d${i}`);
  ids.forEach((id, i) => { const t = tGather + i * 0.06; tw.push(slide(id, pos[id], row(i), t, 0.55)); pos[id] = row(i); });
  tw.push(write("c-total", tGather, 0.6), `tl.fromTo("#c-cnt",{innerText:0},{innerText:15,snap:{innerText:1},duration:1.4,ease:"none",immediateRender:false},${F(tGather + 0.1)});`);
  fx(S, "whoosh", tGather, 0.3);
  tw.push(`tl.fromTo("#c-cnt",{scale:1},{scale:1.25,duration:0.15,yoyo:true,repeat:1,transformOrigin:"50% 60%",immediateRender:false},${F(at("l7", 9))});`);
  tw.push(`tl.to("#c-cam",{scale:1,duration:0.8,ease:"power2.inOut"},${F(L.l7)});`);
  // ---- l8: deal round-robin, 15 ÷ 3 = 5
  const tDeal = L.l8 + 0.35;
  const dealt = { siti: [], mei: [], arjun: [] };
  ids.forEach((id, i) => {
    const k = ["siti", "mei", "arjun"][i % 3], b = towerPos(k, dealt[k].length); dealt[k].push(id);
    const t = tDeal + i * 0.16; tw.push(carry(id, pos[id], b, t, 0.42, 70)); pos[id] = b;
    if (i % 3 === 2) fx(S, ["pop", "click-soft"][(i / 3) % 2 | 0], t + 0.42, 0.28);
  });
  tw.push(wipe("#c-total", at("l8", 5) - 0.2));
  [[5, "#c-e1"], [6, "#c-e2"], [8, "#c-e3"], [10, "#c-e4"]].forEach(([wi, sel]) => tw.push(show(sel, at("l8", wi), 0.12)));
  fx(S, "penclick", at("l8", 10), 0.35);
  for (const k in KIDS) tw.push(`tl.set("#c-bn-${k}",{innerText:5},${F(tDeal)});`, `tl.set("#c-b-${k}",{y:${badgeY(5)}},${F(tDeal)});`, pop(`#c-b-${k}`, at("l8", 11) - 0.1 + (k === "mei" ? 0.08 : k === "arjun" ? 0.16 : 0)));
  tw.push(`tl.fromTo("#c-level",{opacity:0},{opacity:1,duration:0.2,immediateRender:false},${F(at("l8", 11))});`, pip.hop(at("l8", 11)));
  tw.push(pip.point([1392, 302], at("l8", 5) - 0.4, 0.4), pip.rest(at("l8", 11) - 0.2));
  // ---- l9: the rule
  tw.push(wipe("#c-eq", L.l9 - 0.1), write("c-rule", at("l9", 2) - 0.1, 1.5));
  fx(S, "penclick", at("l9", 2), 0.3);
  tw.push(pip.point([1392, 302], L.l9, 0.4), pip.rest(L.l9 + 3.4));
  // ---- notebook slides in, camera dives into its page
  const tB = 44.75;
  tw.push(`tl.fromTo("#c-book",{opacity:1,y:420},{opacity:1,y:0,duration:0.5,ease:"expo.out",immediateRender:true},${F(tB)});`);
  fx(S, "page", tB + 0.2, 0.4);
  for (const k in KIDS) tw.push(kid[k].look(k === "siti" ? 10 : k === "mei" ? 0 : -10, 10, tB + 0.1));
  tw.push(`tl.to("#c-cam",{scale:7.2,duration:0.95,ease:"power3.in",transformOrigin:"866px 920px"},${F(tB + 0.55)});`);
  fx(S, "whoosh-short", tB + 1.0, 0.35);
  tw.push(`tl.fromTo("#c-flash",{opacity:0},{opacity:1,duration:0.3,ease:"power2.in",immediateRender:true},${F(D - 0.42)});`);
  // ---- life: blinks, breaths, Pip idle and lips
  const blinks = { siti: [2.0, 8.1, 14.3, 21.9, 28.0, 33.7, 40.2], mei: [3.4, 9.7, 17.0, 26.2, 31.8, 38.9, 43.1], arjun: [1.4, 6.6, 12.9, 19.1, 27.4, 36.0, 42.2] };
  for (const k in blinks) for (const t of blinks[k]) tw.push(kid[k].blink(t));
  tw.push(kid.siti.breathe(D, 0.2), kid.mei.breathe(D, 1.0), kid.arjun.breathe(D, 1.7));
  for (const t of [2.9, 9.1, 15.0, 23.9, 31.0, 38.4]) tw.push(pip.blink(t));
  tw.push(pip.idle(D), ...pip.lips(Object.entries(L).filter(([k]) => k !== "s1")));
  writeScene(S, D, svg, html + `<div id="c-flash" data-layout-allow-occlusion style="position:absolute;inset:0;background:${C.paper};opacity:0"></div>`, tw);
}

// ============================================================ scene 2: Mei's reading log
{
  const S = "log", p = "g", at = atS(S), L = SCENES[S], D = DUR[S];
  const pip = makePip(`${p}-pip`, 1800, 1050, 0.72);
  const DAYS = [["Mon", 6], ["Tue", 8], ["Wed", 0], ["Thu", 10]];
  const colX = (i) => 320 + i * 270, BASE = 860, SSTEP = 34;
  const sheetPos = (i, h) => [colX(i), BASE - h * SSTEP];
  const stacks = DAYS.map(() => []);
  let n = 0;
  const sheets = [];
  DAYS.forEach(([, c], i) => { for (let h = 0; h < c; h++) { const id = `s${n++}`; stacks[i].push(id); sheets.push(id); } });
  const pos = {};
  stacks.forEach((st, i) => st.forEach((id, h) => (pos[id] = sheetPos(i, h))));
  const sheet = (id, k) => `<g id="${id}"><g id="${id}-j"><rect x="-100" y="-15" width="200" height="30" rx="4" fill="#ffffff" stroke="#7f8ea6" stroke-width="3" transform="rotate(${k % 2 ? 1.4 : -1.2})"/>
    <line x1="-72" y1="0" x2="${36 + (k % 3) * 14}" y2="0" stroke="#c4cfdd" stroke-width="3" transform="rotate(${k % 2 ? 1.4 : -1.2})"/></g></g>`;
  const rules = Array.from({ length: 18 }, (_, i) => `<line x1="0" y1="${170 + i * 56}" x2="1920" y2="${170 + i * 56}" stroke="${C.rule}" stroke-width="3"/>`).join("");
  const svg = `<svg class="art" viewBox="0 0 1920 1080">${defs(pipDefs(`${p}-pip`))}
    <rect width="1920" height="1080" fill="${C.paper}"/>${rules}
    <line x1="150" y1="0" x2="150" y2="1080" stroke="${C.margin}" stroke-width="4"/>
    <g id="g-wedslot"><rect x="${colX(2) - 106}" y="${BASE - 20}" width="212" height="40" rx="6" fill="none" stroke="#7f8ea6" stroke-width="4" stroke-dasharray="14 10" opacity="0" id="g-wedbox"/></g>
    ${sheets.map((id, k) => sheet(id, k)).join("")}
    <g id="g-level" opacity="0"><line id="g-levelLine" x1="180" y1="${BASE - 5 * SSTEP - 34}" x2="1260" y2="${BASE - 5 * SSTEP - 26}" stroke="#e0a800" stroke-width="9" stroke-dasharray="24 16" stroke-linecap="round"/></g>
    <path id="g-strike" d="M1338 604 Q1560 590 1790 610" stroke="${C.red}" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="470" stroke-dashoffset="470"/>
    ${pip.svg()}
  </svg>`;
  const ticks = DAYS.map((_, i) => `<div id="g-tick${i}" class="hand" style="left:${colX(i) - 22}px;top:972px;font-size:48px;color:${C.red};opacity:0;clip-path:none">✓</div>`).join("");
  const html = `
    <div class="hand" style="left:210px;top:56px;font-size:84px;color:${C.pen};clip-path:none">Mei's reading log <span style="font-size:52px;color:#6b7a93">(pages a day)</span></div>
    ${DAYS.map(([d], i) => `<div class="hand" style="left:${colX(i) - 70}px;top:${BASE + 30}px;width:140px;text-align:center;font-size:58px;color:${C.pen};clip-path:none">${d}</div>`).join("")}
    ${DAYS.map(([, c], i) => `<div id="g-c${i}" class="hand cnt" style="left:${colX(i) - 70}px;top:0px;width:140px;text-align:center;font-size:72px;color:${C.pen};opacity:0;clip-path:none"><span id="g-cn${i}">${c}</span></div>`).join("")}
    ${ticks}
    ${line("g-total", 1330, 230, 'total = 24 pages', 64, C.pen)}
    <div id="g-opts" style="position:absolute;left:1330px;top:350px;opacity:0"><span id="g-o3" class="opt pen">÷ 3</span><span id="g-o4" class="opt pen">÷ 4</span></div>
    <div id="g-pz" style="position:absolute;left:1640px;top:330px;opacity:0;width:150px">
      <svg width="110" height="110" viewBox="0 0 120 120" style="position:absolute;left:20px;top:0"><circle cx="60" cy="60" r="48" stroke="#dfe6f0" stroke-width="12" fill="none"/>
      <circle id="g-ring" cx="60" cy="60" r="48" stroke="#6c5ce7" stroke-width="12" fill="none" stroke-dasharray="301.6" stroke-dashoffset="0" transform="rotate(-90 60 60)" stroke-linecap="round"/></svg>
      <div class="hand" style="left:0;top:112px;width:150px;text-align:center;font-size:40px;color:#6c5ce7;clip-path:none">Pause &amp; think</div></div>
    ${line("g-wrong", 1340, 540, '24 ÷ 3 = 8', 84, C.red)}
    ${line("g-still", colX(2) - 120, BASE - 300, 'still a day!', 52, C.red)}
    <div id="g-right" class="hand" style="left:1340px;top:690px;font-size:96px;color:${C.pen};clip-path:none"><span id="g-r1" style="opacity:0">24</span> <span id="g-r2" style="opacity:0">÷</span> <span id="g-r3" style="opacity:0">4</span> <span id="g-r4" style="opacity:0">= <span style="background:linear-gradient(transparent 45%, ${C.yellow} 45%, ${C.yellow} 90%, transparent 90%);padding:0 6px">6</span></span></div>
    ${line("g-perday", 1340, 830, '6 pages a day', 64, C.pen)}`;
  const tw = [];
  for (const id in pos) tw.push(`tl.set("#${id}",{x:${pos[id][0]},y:${pos[id][1]}},0);`);
  const cntY = (h) => BASE - Math.max(h, 1) * SSTEP - 112;
  // ---- l10: days fill as named
  const dayWord = [[4, 5], [7, 8], [9, 10], [11, 12]]; // [day name word, number word]
  DAYS.forEach(([, c], i) => {
    const t = at("l10", dayWord[i][0]) + 0.1;
    stacks[i].forEach((id, h) => tw.push(`tl.fromTo("#${id}-j",{y:-60,opacity:0},{y:0,opacity:1,duration:0.3,ease:"power3.out",immediateRender:true},${F(t + h * 0.07)});`));
    tw.push(`tl.set("#g-c${i}",{y:${cntY(c)}},0);`, pop(`#g-c${i}`, at("l10", dayWord[i][1])));
    if (c === 0) tw.push(show("#g-wedbox", t, 0.2));
    fx(S, "page", t, 0.18);
    tw.push(pip.point([colX(i) + 60, cntY(Math.max(c, 1)) + 60], t - 0.3, 0.4));
  });
  tw.push(pip.rest(L.l11 - 0.3));
  // ---- l11: total, options
  tw.push(write("g-total", at("l11", 1), 0.8), show("#g-opts", at("l11", 7) - 0.2, 0.01));
  tw.push(`tl.fromTo("#g-o3",{opacity:0,scale:0.6},{opacity:1,scale:1,duration:0.3,ease:"back.out(2)",immediateRender:true},${F(at("l11", 7))});`);
  tw.push(`tl.fromTo("#g-o4",{opacity:0,scale:0.6},{opacity:1,scale:1,duration:0.3,ease:"back.out(2)",immediateRender:true},${F(at("l11", 10))});`);
  fx(S, "penclick", at("l11", 1), 0.3);
  // ---- PAUSE 2
  const [p2a, p2b] = PAUSE.p2;
  tw.push(show("#g-pz", p2a, 0.2), `tl.fromTo("#g-ring",{attr:{"stroke-dashoffset":0}},{attr:{"stroke-dashoffset":301.6},duration:3,ease:"none",immediateRender:false},${F(p2a + 0.2)});`, wipe("#g-pz", p2b - 0.1));
  // ---- l12: the mistake, then why
  const tThree = at("l12", 4);
  tw.push(`tl.to("#g-o3",{backgroundColor:"#ffe1dd",duration:0.2},${F(tThree)});`, write("g-wrong", tThree + 0.1, 0.7));
  fx(S, "penclick", tThree + 0.1, 0.3);
  tw.push(`tl.to("#g-wedbox, #g-c2",{opacity:0.2,duration:0.3},${F(at("l12", 6))});`);
  const tBut = at("l12", 9);
  tw.push(`tl.to("#g-strike",{attr:{"stroke-dashoffset":0},duration:0.35,ease:"power2.out"},${F(tBut)});`, `tl.to("#g-wrong",{opacity:0.55,duration:0.3},${F(tBut + 0.35)});`);
  fx(S, "swish", tBut, 0.35);
  tw.push(`tl.to("#g-wedbox, #g-c2",{opacity:1,duration:0.25},${F(at("l12", 11))});`, `tl.fromTo("#g-wedbox",{attr:{"stroke-width":4}},{attr:{"stroke-width":8},duration:0.2,yoyo:true,repeat:1,immediateRender:false},${F(at("l12", 11))});`, write("g-still", at("l12", 11), 0.6));
  tw.push(`tl.to("#g-o3",{opacity:0.35,duration:0.2},${F(at("l12", 14))});`, `tl.to("#g-o4",{backgroundColor:"${C.yellow}",duration:0.2},${F(at("l12", 14))});`);
  DAYS.forEach((_, i) => tw.push(pop(`#g-tick${i}`, at("l12", 14) - 0.2 + i * 0.14, 0.5)));
  fx(S, "pop", at("l12", 14), 0.3);
  tw.push(pip.point([colX(2) + 50, BASE - 100], at("l12", 6) - 0.3, 0.4), pip.brows(-10, 0, tBut), pip.rest(L.l13 - 0.4), pip.brows(0, 0, L.l13));
  // ---- l13: 24 ÷ 4 = 6, then the stacks level at 6
  [[0, "#g-r1"], [1, "#g-r2"], [3, "#g-r3"], [5, "#g-r4"]].forEach(([wi, sel]) => tw.push(show(sel, at("l13", wi), 0.12)));
  fx(S, "penclick", at("l13", 5), 0.3);
  tw.push(wipe("#g-still", at("l13", 3)));
  let tm = at("l13", 6) - 0.1;
  const moveSheet = (from, to) => {
    const id = stacks[from].pop(), b = sheetPos(to, stacks[to].length);
    tw.push(carry(id, pos[id], b, tm, 0.45, 60)); pos[id] = b; stacks[to].push(id);
    for (const k of [from, to]) { const h = stacks[k].length; tw.push(`tl.to("#g-c${k}",{y:${cntY(h)},duration:0.3,ease:"power2.inOut"},${F(tm + 0.2)});`, `tl.set("#g-cn${k}",{innerText:${h}},${F(tm + 0.45)});`); }
    tm += 0.3;
  };
  tw.push(`tl.to("#g-wedbox",{opacity:0,duration:0.2},${F(tm)});`);
  moveSheet(1, 2); moveSheet(1, 2); moveSheet(3, 2); moveSheet(3, 2); moveSheet(3, 2); moveSheet(3, 2);
  fx(S, "swish", at("l13", 6) - 0.1, 0.3); fx(S, "swish", at("l13", 6) + 0.5, 0.25); fx(S, "swish", at("l13", 6) + 1.1, 0.25);
  const tLvl = tm + 0.35;
  tw.push(`tl.fromTo("#g-level",{opacity:0},{opacity:1,duration:0.1,immediateRender:true},${F(tLvl)});`, `tl.fromTo("#g-levelLine",{scaleX:0},{scaleX:1,svgOrigin:"180 0",duration:0.5,ease:"power2.inOut",immediateRender:true},${F(tLvl)});`);
  DAYS.forEach((_, i) => tw.push(`tl.to("#g-c${i}",{color:"#c98f00",duration:0.2},${F(tLvl + 0.3)});`));
  fx(S, "sparkle", tLvl, 0.35);
  tw.push(write("g-perday", Math.max(tLvl + 0.2, at("l13", 9)), 0.9), pip.hop(tLvl + 0.2));
  // page slides away at the end (continued by the end scene)
  for (const t of [1.6, 6.8, 11.4, 15.3, 20.9, 26.5]) tw.push(pip.blink(t));
  tw.push(pip.idle(D), ...pip.lips(Object.entries(L)));
  // the zoom from the canteen lands on this page: settle from slightly large
  tw.push(`tl.fromTo("#g-cam",{scale:1.08},{scale:1,duration:0.6,ease:"expo.out",transformOrigin:"50% 50%",immediateRender:true},0);`);
  writeScene(S, D, svg, html, tw);
}

// ============================================================ scene 3: back at the canteen
{
  const S = "end", p = "e", at = atS(S), L = SCENES[S], D = DUR[S];
  const pip = makePip(`${p}-pip`, 1700, 1004, 0.95);
  const kid = Object.fromEntries(Object.keys(KIDS).map((k) => [k, kidApi(`${p}-${k}`)]));
  const ids = [], tw = [];
  ["siti", "mei", "arjun"].forEach((k, ki) => { for (let i = 0; i < 5; i++) { const id = `e-d${ki * 5 + i}`; ids.push([id, k, i]); } });
  for (const [id, k, i] of ids) { const [x, y] = towerPos(k, i); tw.push(`tl.set("#${id}",{x:${x},y:${y}},0);`); }
  const svg = `<svg class="art" viewBox="0 0 1920 1080">${defs(pipDefs(`${p}-pip`))}
    ${canteenSet(p)}
    <line x1="230" y1="${R(PLATE_Y - 18 - 4 * STEP - 40)}" x2="1490" y2="${R(PLATE_Y - 18 - 4 * STEP - 40)}" stroke="${C.yellow}" stroke-width="10" stroke-dasharray="26 18" stroke-linecap="round" id="e-level"/>
    ${ids.map(([id]) => dumpling(id)).join("")}
    ${pip.svg()}
  </svg>`;
  const html = `${["siti", "mei", "arjun"].map((k) => `<div class="name" style="left:${KIDS[k].x - 100}px;top:986px;width:200px">${KIDS[k].name}</div>`).join("")}
    <div class="boardtext">
      ${line("e-l1", 60, 40, '<span style="color:' + C.ychalk + '">average</span> = the fair share', 74, C.chalk)}
      ${line("e-l2", 60, 156, 'total ÷ how many', 84, C.chalk)}
    </div>
    <img id="e-page" data-layout-allow-occlusion src="assets/img/log-final.png" style="position:absolute;left:0;top:0;width:1920px;height:1080px"/>`;
  tw.push(`tl.fromTo("#e-page",{y:0},{y:1120,duration:0.55,ease:"power3.in",immediateRender:true},0.05);`);
  fx(S, "whoosh", 0.2, 0.3);
  tw.push(write("e-l1", at("l14", 1) - 0.1, 1.0), write("e-l2", at("l14", 7) - 0.1, 0.9));
  fx(S, "penclick", at("l14", 1), 0.25);
  for (const k in KIDS) tw.push(kid[k].look(k === "siti" ? 8 : k === "mei" ? 0 : -8, -8, 0.6));
  // each friend eats their top dumpling (offset, not in unison)
  const eat = [["siti", 5.2], ["mei", 5.55], ["arjun", 5.85]];
  for (const [k, t] of eat) {
    const ki = ["siti", "mei", "arjun"].indexOf(k), id = `e-d${ki * 5 + 4}`;
    const [x, y] = towerPos(k, 4);
    tw.push(kid[k].look(0, 6, t - 0.4), `tl.fromTo("#${id}",{x:${x},y:${y},scale:1},{x:${x},y:${470},scale:0.15,duration:0.35,ease:"power2.in",immediateRender:false},${F(t)});`, `tl.to("#${id}",{opacity:0,duration:0.05},${F(t + 0.33)});`);
    tw.push(`tl.set("#e-${k}-mOpen",{opacity:1,attr:{ry:14}},${F(t + 0.15)});`, `tl.set("#e-${k}-mSmile",{opacity:0},${F(t + 0.15)});`, kid[k].mood("happy", t + 0.4));
    fx(S, "pop", t + 0.33, 0.22);
  }
  tw.push(pip.wave(at("l14", 7)));
  for (const k in KIDS) tw.push(kid[k].blink(2.0 + (k.length % 3) * 0.7), kid[k].blink(7.2 - (k.length % 2) * 0.5));
  tw.push(kid.siti.breathe(D, 0.4), kid.mei.breathe(D, 1.1), kid.arjun.breathe(D, 0.0), pip.blink(3.1), pip.blink(7.4));
  tw.push(pip.idle(D), ...pip.lips(Object.entries(L)));
  writeScene(S, D, svg, html, tw);
}

// ------------------------------------------------------------ files
function writeScene(id, d, svg, html, tw) {
  const p = { canteen: "c", log: "g", end: "e" }[id];
  fs.writeFileSync(`compositions/${id}.html`, `<template>
  <style>
    @font-face { font-family: "Patrick Hand"; src: url("assets/fonts/PatrickHand.woff2") format("woff2"); }
    @font-face { font-family: "Baloo 2"; font-weight: 800; src: url("assets/fonts/Baloo2-800.woff2") format("woff2"); }
    @font-face { font-family: "Baloo 2"; font-weight: 600; src: url("assets/fonts/Baloo2-600.woff2") format("woff2"); }
    #root { position:absolute; inset:0; overflow:hidden; background:${id === "log" ? C.paper : C.wallTop}; }
    #root svg.art { position:absolute; left:0; top:0; width:1920px; height:1080px; overflow:visible; }
    #root .hand { position:absolute; font-family:"Patrick Hand", sans-serif; white-space:nowrap; line-height:1.1; }
    #root .boardtext { position:absolute; left:522px; top:42px; width:876px; height:256px; }
    #root .badge { position:absolute; width:92px; height:92px; border-radius:50%; background:${C.ink}; color:#fff; border:5px solid #fff;
      font:800 60px/84px "Baloo 2", sans-serif; text-align:center; box-shadow:0 6px 10px rgba(59,36,16,.25); }
    #root .name { position:absolute; text-align:center; font:600 44px/62px "Baloo 2", sans-serif; color:#fff; }
    #root .opt { display:inline-block; font:64px/1.1 "Patrick Hand", sans-serif; color:${C.chalk}; border:5px solid ${C.chalk}; border-radius:14px; padding:2px 26px; margin-right:28px; }
    #root .opt.pen { color:${C.pen}; border-color:${C.pen}; font-size:72px; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="1920" data-height="1080" data-duration="${d}" data-layout-allow-overflow>
    <div id="${p}-cam" style="position:absolute;inset:0">${svg}${html}</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    ${tw.join("\n    ")}
    tl.set({}, {}, ${d});
    window.__timelines["${id}"] = tl;
  </script>
</template>
`);
}

const vo = [];
for (const [scene, lines] of Object.entries(SCENES)) for (const [id, t] of Object.entries(lines)) vo.push(`<audio id="vo-${id}" class="clip" src="assets/vo/${id}.wav" data-start="${F(START[scene] + t)}" data-duration="${F(dur(`assets/vo/${id}.wav`))}" data-track-index="20" data-volume="1"></audio>`);
const SFXLEN = Object.fromEntries(fs.readdirSync("assets/sfx").map((f) => [f.replace(".mp3", ""), dur(`assets/sfx/${f}`)]));
const fxTags = SFX.sort((a, b) => a.t - b.t).map((s, i) => `<audio id="sfx${i + 1}" class="clip" src="assets/sfx/${s.file}.mp3" data-start="${F(Math.max(0, s.t))}" data-duration="${F(Math.min(SFXLEN[s.file], TOTAL - s.t))}" data-track-index="${30 + (i % 4)}" data-volume="${s.vol}"></audio>`);
const bgm1 = Math.min(dur("assets/audio/bgm-canteen.wav"), DUR.canteen + 0.4), bgm2 = Math.min(dur("assets/audio/bgm-log.wav"), TOTAL - DUR.canteen);
fs.writeFileSync("index.html", `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>* { margin:0; padding:0; box-sizing:border-box; } html, body { width:1920px; height:1080px; overflow:hidden; background:${C.wallTop}; } #root { position:relative; width:100%; height:100%; }</style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
      <div id="canteen" data-composition-id="canteen" data-composition-src="compositions/canteen.html" data-start="0" data-duration="${DUR.canteen}" data-track-index="0" data-track-kind="graphics" data-width="1920" data-height="1080" data-beat="hook"></div>
      <div id="log" data-composition-id="log" data-composition-src="compositions/log.html" data-start="${START.log}" data-duration="${DUR.log}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>
      <div id="end" data-composition-id="end" data-composition-src="compositions/end.html" data-start="${START.end}" data-duration="${DUR.end}" data-track-index="2" data-track-kind="graphics" data-width="1920" data-height="1080"></div>
      ${vo.join("\n      ")}
      <audio id="bgm1" class="clip" src="assets/audio/bgm-canteen.wav" data-start="0" data-duration="${F(bgm1)}" data-track-index="21" data-volume="0.13" data-fade-out="1.2"></audio>
      <audio id="bgm2" class="clip" src="assets/audio/bgm-log.wav" data-start="${F(DUR.canteen - 0.3)}" data-duration="${F(bgm2)}" data-track-index="22" data-volume="0.12" data-fade-in="0.8" data-fade-out="2"></audio>
      ${fxTags.join("\n      ")}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      tl.set({}, {}, ${TOTAL});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`);

// app segments: the app plays a segment, asks the question, then plays the next
const seg = {
  lesson: "average-fair-share", total: TOTAL,
  segments: [
    { id: "hook", start: 0, end: PAUSE.p1[0] - 0.1 },
    { id: "even-out", start: PAUSE.p1[1] + 0.1, end: DUR.canteen },
    { id: "reading-log", start: START.log, end: START.log + PAUSE.p2[0] - 0.1 },
    { id: "zero-counts", start: START.log + PAUSE.p2[1] + 0.1, end: TOTAL },
  ],
  questions: [
    { after: "hook", prompt: "Without counting: will each friend get more than 7, or less?", choices: ["More than 7", "Less than 7"], answer: 1,
      feedback: { wrong: "Siti only has 2. Sharing makes the big piles smaller, so everyone ends up with less than 7." } },
    { after: "reading-log", prompt: "Mei read 24 pages in 4 days (one day was 0). Divide by 3 or by 4?", choices: ["÷ 3", "÷ 4"], answer: 1,
      feedback: { wrong: "A day with 0 pages is still a day. 4 days, so 24 ÷ 4 = 6." } },
  ],
};
for (const s of seg.segments) { s.start = +s.start.toFixed(2); s.end = +s.end.toFixed(2); }
fs.writeFileSync("segments.json", JSON.stringify(seg, null, 2) + "\n");
console.log("total", TOTAL, "sfx", SFX.length);
