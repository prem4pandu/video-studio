// Quality-bar slice: "push the square → add a stick → rigid → real bridge".
// node build.mjs  → compositions/board.html, compositions/photo.html, index.html
import fs from "node:fs";
import { execFileSync } from "node:child_process";

fs.mkdirSync("compositions", { recursive: true });
const R = (n) => Math.round(n * 10) / 10;
const dur = (f) => +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim();
const words = (id) => {
  const d = JSON.parse(fs.readFileSync(`assets/vo/${id}.words.json`, "utf8")).transcription
    .map((s) => ({ w: s.text.trim(), t: s.offsets.from / 1000 })).filter((x) => x.w);
  const L = dur(`assets/vo/${id}.wav`);
  return d.map((x, i) => ({ ...x, e: i + 1 < d.length ? d[i + 1].t : L - 0.05 }));
};
const C = {
  board: "#1d4a45", boardD: "#143834", chalk: "#f3efe4", ychalk: "#ffd54a", rchalk: "#ff8f7e",
  ink: "#0f2a4a", wood: "#e2ab66", woodD: "#a86d33", woodL: "#f6d39d", brass: "#d9a441", eye: "#9ef3ff", red: "#e8574a",
};

// ---------- voice schedule (board scene clock) ----------
const LINES = { l1: 0.6, l2: 7.4, l3: 13.6, l4: 17.0 };
const W = Object.fromEntries(Object.keys(LINES).map((k) => [k, words(k)]));
const at = (line, i) => +(LINES[line] + W[line][i].t).toFixed(2); // time of word i in line
const BOARD_DUR = 23.6, PHOTO_DUR = 5.4, L5_AT = 0.5;

// ---------- lip sync ----------
function lipSync(sel, lines, offset = 0) {
  const out = [];
  const shape = (v) => (/[ou]/.test(v) ? [11, 12] : /[ei]/.test(v) ? [19, 7] : [16, 12]);
  for (const [id, start] of lines) {
    for (const x of W[id] ?? words(id)) {
      const syl = x.w.toLowerCase().match(/[aeiouy]+/g) ?? ["a"];
      const span = Math.max(0.12, x.e - x.t), slot = span / syl.length;
      syl.forEach((v, k) => {
        const t0 = start + offset + x.t + k * slot;
        const [rx, ry] = shape(v);
        out.push(`tl.set("${sel}",{attr:{rx:${rx},ry:${ry}}},${t0.toFixed(2)});`);
        out.push(`tl.set("${sel}",{attr:{rx:13,ry:${slot > 0.22 ? 5 : 3}}},${(t0 + slot * 0.7).toFixed(2)});`);
      });
    }
    const last = (W[id] ?? words(id)).at(-1);
    out.push(`tl.set("${sel}",{attr:{rx:13,ry:2.5}},${(start + offset + last.e + 0.05).toFixed(2)});`);
  }
  return out;
}

// ---------- Pip (redesigned host) ----------
// origin = ground point under Pip; left arm is drawn in scene space so it can stretch.
function pipDefs(p) {
  return `<linearGradient id="${p}-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.65" stop-color="#e9f0f6"/><stop offset="1" stop-color="#b9c8d8"/></linearGradient>
  <linearGradient id="${p}-visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#24476d"/><stop offset="1" stop-color="#0b1f38"/></linearGradient>
  <radialGradient id="${p}-ear" cx="0.35" cy="0.35" r="0.7"><stop offset="0" stop-color="#ff8a7a"/><stop offset="1" stop-color="#c8423a"/></radialGradient>`;
}
function pip(p, x, y, s) {
  return `<g transform="translate(${x},${y}) scale(${s})">
  <ellipse id="${p}-shadow" cx="0" cy="0" rx="74" ry="13" fill="#000" opacity="0.28"/>
  <g id="${p}-pip"><g id="${p}-bob">
    <ellipse cx="0" cy="-24" rx="40" ry="12" fill="${C.ink}"/>
    <g id="${p}-armR"><path d="M58 -128 Q96 -110 104 -72" stroke="${C.ink}" stroke-width="22" fill="none" stroke-linecap="round"/><path d="M58 -128 Q96 -110 104 -72" stroke="#fff" stroke-width="11" fill="none" stroke-linecap="round"/><circle cx="104" cy="-68" r="19" fill="#fff" stroke="${C.ink}" stroke-width="6"/></g>
    <rect x="-62" y="-152" width="124" height="122" rx="52" fill="url(#${p}-body)" stroke="${C.ink}" stroke-width="6"/>
    <path d="M-20 -76 L20 -76 L0 -112 Z" fill="${C.ychalk}" stroke="${C.ink}" stroke-width="4" stroke-linejoin="round"/>
    <g id="${p}-head">
      <circle cx="-100" cy="-236" r="19" fill="url(#${p}-ear)" stroke="${C.ink}" stroke-width="5"/><circle cx="100" cy="-236" r="19" fill="url(#${p}-ear)" stroke="${C.ink}" stroke-width="5"/>
      <line x1="0" y1="-312" x2="0" y2="-346" stroke="${C.ink}" stroke-width="7"/><circle cx="0" cy="-352" r="13" fill="${C.red}" stroke="${C.ink}" stroke-width="5"/>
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
}
const PIP = { x: 1660, y: 1005, s: 1.15 };
const shoulder = [PIP.x - 60 * PIP.s, PIP.y - 128 * PIP.s];
const handRest = [shoulder[0] - 34, shoulder[1] + 66];
function bigArm(p, hand) {
  const a = `x1="${R(shoulder[0])}" y1="${R(shoulder[1])}" x2="${R(hand[0])}" y2="${R(hand[1])}"`;
  return `<g id="${p}-arm"><line class="${p}-armo" ${a} stroke="${C.ink}" stroke-width="25" stroke-linecap="round"/><line class="${p}-armi" ${a} stroke="#fff" stroke-width="13" stroke-linecap="round"/>
  <circle id="${p}-hand" cx="${R(hand[0])}" cy="${R(hand[1])}" r="22" fill="#fff" stroke="${C.ink}" stroke-width="7"/></g>`;
}
const armTo = (p, from, to, t, d, ease = "power3.out") =>
  `tl.fromTo("#${p}-arm line",{attr:{x2:${R(from[0])},y2:${R(from[1])}}},{attr:{x2:${R(to[0])},y2:${R(to[1])}},duration:${d},ease:"${ease}",immediateRender:false},${t});` +
  `tl.fromTo("#${p}-hand",{attr:{cx:${R(from[0])},cy:${R(from[1])}}},{attr:{cx:${R(to[0])},cy:${R(to[1])}},duration:${d},ease:"${ease}",immediateRender:false},${t});`;
const blink = (p, t) => `tl.fromTo("#${p}-eyes",{scaleY:1},{keyframes:[{scaleY:0.08,duration:0.06},{scaleY:1,duration:0.1}],transformOrigin:"50% 50%",immediateRender:false},${t});`;
const brows = (p, dy, rot, t, d = 0.18) => `tl.to("#${p}-browL",{y:${dy},rotation:${rot},transformOrigin:"50% 50%",duration:${d},ease:"back.out(2)"},${t});tl.to("#${p}-browR",{y:${dy},rotation:${-rot},transformOrigin:"50% 50%",duration:${d},ease:"back.out(2)"},${t});`;
const hop = (p, t, h = 26) => `tl.fromTo("#${p}-pip",{y:0,scaleY:1},{keyframes:[{scaleY:0.92,duration:0.09},{y:-${h},scaleY:1.05,duration:0.16,ease:"power2.out"},{y:0,scaleY:1,duration:0.22,ease:"bounce.out"}],transformOrigin:"50% 100%",immediateRender:false},${t});`;
const tilt = (p, deg, t, d = 0.3) => `tl.to("#${p}-head",{rotation:${deg},svgOrigin:"0 -160",duration:${d},ease:"power2.inOut"},${t});`;
const idle = (p, total) => { let s = ""; for (let t = 0; t < total; t += 1.6) s += `tl.fromTo("#${p}-bob",{y:0},{y:-7,duration:0.8,ease:"sine.inOut",yoyo:true,repeat:1,immediateRender:false},${t.toFixed(2)});`; return s; };

// ---------- board geometry ----------
const SQ = 400, D0 = [560, 780];
function sq(theta) { // shear B (top-right) left by theta degrees; bottom fixed
  const r = (theta * Math.PI) / 180, dx = -SQ * Math.sin(r), dy = -SQ * Math.cos(r);
  return { D: D0, C: [D0[0] + SQ, D0[1]], A: [D0[0] + dx, D0[1] + dy], B: [D0[0] + SQ + dx, D0[1] + dy] };
}
const U = sq(0), S = sq(30);
const sides = [["AB", "A", "B"], ["BC", "B", "C"], ["CD", "C", "D"], ["DA", "D", "A"]];
const stickSVG = (id, a, b, extra = "") => {
  const at = `x1="${R(a[0])}" y1="${R(a[1])}" x2="${R(b[0])}" y2="${R(b[1])}"`;
  return `<g id="${id}" ${extra}><line ${at} stroke="${C.woodD}" stroke-width="30" stroke-linecap="round"/><line ${at} stroke="${C.wood}" stroke-width="20" stroke-linecap="round"/><line ${at} stroke="${C.woodL}" stroke-width="5" stroke-linecap="round" transform="translate(0,-5)" opacity="0.8"/></g>`;
};
const stickTw = (id, a1, b1, a2, b2, t, d, ease) =>
  `tl.fromTo("#${id} line",{attr:{x1:${R(a1[0])},y1:${R(a1[1])},x2:${R(b1[0])},y2:${R(b1[1])}}},{attr:{x1:${R(a2[0])},y1:${R(a2[1])},x2:${R(b2[0])},y2:${R(b2[1])}},duration:${d},ease:"${ease}",immediateRender:false},${t});`;
const pinSVG = (id, p) => `<g id="${id}"><circle cx="${R(p[0])}" cy="${R(p[1])}" r="13" fill="${C.brass}" stroke="#7a5418" stroke-width="4"/><circle cx="${R(p[0] - 4)}" cy="${R(p[1] - 4)}" r="4" fill="#fff3c4"/></g>`;
const pinTw = (id, a, b, t, d, ease) => `tl.fromTo("#${id} circle:first-child",{attr:{cx:${R(a[0])},cy:${R(a[1])}}},{attr:{cx:${R(b[0])},cy:${R(b[1])}},duration:${d},ease:"${ease}",immediateRender:false},${t});` +
  `tl.fromTo("#${id} circle:last-child",{attr:{cx:${R(a[0] - 4)},cy:${R(a[1] - 4)}}},{attr:{cx:${R(b[0] - 4)},cy:${R(b[1] - 4)}},duration:${d},ease:"${ease}",immediateRender:false},${t});`;
const lblOff = { A: [-46, -34], B: [46, -34], C: [46, 52], D: [-46, 52] };
const tick = (g, a, b) => { const m = [(g[a][0] + g[b][0]) / 2, (g[a][1] + g[b][1]) / 2], vx = g[b][0] - g[a][0], vy = g[b][1] - g[a][1], l = Math.hypot(vx, vy), nx = -vy / l * 22, ny = vx / l * 22; return [[m[0] - nx, m[1] - ny], [m[0] + nx, m[1] + ny]]; };
function morph(g1, g2, t, d, ease) {
  let s = "";
  for (const [k, a, b] of sides) s += stickTw(`b-s${k}`, g1[a], g1[b], g2[a], g2[b], t, d, ease);
  for (const k of "ABCD") {
    s += pinTw(`b-p${k}`, g1[k], g2[k], t, d, ease);
    s += `tl.fromTo("#b-L${k}",{attr:{x:${R(g1[k][0] + lblOff[k][0])},y:${R(g1[k][1] + lblOff[k][1])}}},{attr:{x:${R(g2[k][0] + lblOff[k][0])},y:${R(g2[k][1] + lblOff[k][1])}},duration:${d},ease:"${ease}",immediateRender:false},${t});`;
  }
  for (const [k, a, b] of sides) { const [p1, q1] = tick(g1, a, b), [p2, q2] = tick(g2, a, b); s += `tl.fromTo("#b-t${k}",{attr:{x1:${R(p1[0])},y1:${R(p1[1])},x2:${R(q1[0])},y2:${R(q1[1])}}},{attr:{x1:${R(p2[0])},y1:${R(p2[1])},x2:${R(q2[0])},y2:${R(q2[1])}},duration:${d},ease:"${ease}",immediateRender:false},${t});`; }
  return s;
}
const ARC_R = 62, arcLen = (deg) => R((deg / 360) * 2 * Math.PI * ARC_R);
const angleTw = (deg1, deg2, t, d, ease) =>
  `tl.fromTo("#b-arcD",{attr:{"stroke-dasharray":"${arcLen(deg1)} 999"}},{attr:{"stroke-dasharray":"${arcLen(deg2.D)} 999"},duration:${d},ease:"${ease}",immediateRender:false},${t});` +
  `tl.fromTo("#b-arcC",{attr:{"stroke-dasharray":"${arcLen(deg1 === 90 ? 90 : 60)} 999"}},{attr:{"stroke-dasharray":"${arcLen(deg2.C)} 999"},duration:${d},ease:"${ease}",immediateRender:false},${t});`;
const count = (id, a, b, t, d, ease) => `tl.fromTo("#${id}",{innerText:${a}},{innerText:${b},snap:{innerText:1},duration:${d},ease:"${ease}",immediateRender:false},${t});`;

// chalk text (HTML), revealed left→right like writing
const chalkLine = (id, top, html, size = 64, color = C.chalk, left = 1120) => `<div id="${id}" class="chalk" style="left:${left}px;top:${top}px;font-size:${size}px;color:${color};clip-path:inset(0 100% 0 0)">${html}</div>`;
const write = (id, t, d = 0.6) => `tl.fromTo("#${id}",{clipPath:"inset(0 100% -20% 0)"},{clipPath:"inset(0 0% -20% 0)",duration:${d},ease:"none",immediateRender:true},${t});`;
const erase = (sel, t) => `tl.fromTo("${sel}",{opacity:1},{opacity:0,duration:0.3,ease:"power1.in",immediateRender:false},${t});`;
const drawIn = (sel, len, t, d = 0.5) => `tl.fromTo("${sel}",{attr:{"stroke-dashoffset":${len}},opacity:1},{attr:{"stroke-dashoffset":0},opacity:1,duration:${d},ease:"power2.inOut",immediateRender:true},${t});`;

// ---------- board scene ----------
{
  const p = "b";
  const corners = { A: [1, 1], B: [-1, 1], C: [-1, -1], D: [1, -1] }; // inward directions for right-angle marks
  const ra = Object.entries(corners).map(([k, [ix, iy]]) => { const [x, y] = U[k], m = 34; return `<path class="b-ra" d="M${x + ix * m} ${y} L${x + ix * m} ${y + iy * m} L${x} ${y + iy * m}" stroke="${C.chalk}" stroke-width="5" fill="none" opacity="0" stroke-dasharray="80" stroke-dashoffset="80"/>`; }).join("");
  const ticks = sides.map(([k, a, b]) => { const [p1, q1] = tick(U, a, b); return `<line id="b-t${k}" x1="${R(p1[0])}" y1="${R(p1[1])}" x2="${R(q1[0])}" y2="${R(q1[1])}" stroke="${C.chalk}" stroke-width="6" stroke-linecap="round" opacity="0"/>`; }).join("");
  const labels = Object.keys(corners).map((k) => `<text id="b-L${k}" class="b-lab" x="${R(U[k][0] + lblOff[k][0])}" y="${R(U[k][1] + lblOff[k][1])}" opacity="0">${k}</text>`).join("");
  const arcs = `<circle id="b-arcD" cx="0" cy="0" r="${ARC_R}" fill="none" stroke="${C.ychalk}" stroke-width="6" stroke-dasharray="0 999" transform="translate(${D0[0]},${D0[1]}) scale(1,-1)" opacity="0"/>
    <circle id="b-arcC" cx="0" cy="0" r="${ARC_R}" fill="none" stroke="${C.ychalk}" stroke-width="6" stroke-dasharray="0 999" transform="translate(${D0[0] + SQ},${D0[1]}) rotate(180)" opacity="0"/>`;
  const tri = `<polygon id="b-triABC" points="${[U.A, U.B, U.C].map((q) => q.map(R).join(",")).join(" ")}" fill="${C.ychalk}" opacity="0"/>
    <polygon id="b-triACD" points="${[U.A, U.C, U.D].map((q) => q.map(R).join(",")).join(" ")}" fill="#ffb347" opacity="0"/>`;
  const diagLen = R(Math.hypot(SQ, SQ));
  const svg = `<svg class="art" viewBox="0 0 1920 1080"><defs>
      <filter id="b-tex" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.07 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
      <filter id="b-chalk"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="1" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.5"/></filter>
      <filter id="b-sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#000" flood-opacity="0.35"/></filter>
      <radialGradient id="b-vig" cx="0.45" cy="0.45" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.38"/></radialGradient>
      ${pipDefs(p)}</defs>
    <rect width="1920" height="1080" fill="${C.board}"/>
    <rect width="1920" height="1080" fill="#fff" filter="url(#b-tex)"/>
    <ellipse cx="1300" cy="300" rx="420" ry="160" fill="#fff" opacity="0.035"/><ellipse cx="420" cy="900" rx="380" ry="120" fill="#fff" opacity="0.03"/>
    <rect width="1920" height="1080" fill="url(#b-vig)"/>
    <rect x="0" y="1040" width="1920" height="40" fill="#7a4d24"/><rect x="0" y="1040" width="1920" height="8" fill="#a8703a"/>
    <rect x="240" y="1026" width="70" height="16" rx="8" fill="#f3efe4"/><rect x="330" y="1030" width="44" height="12" rx="6" fill="#ffd54a"/>
    <g filter="url(#b-chalk)">${ra}${ticks}${arcs}${labels}
      <path id="b-diagChalk" d="M${U.A[0]} ${U.A[1]} L${U.C[0]} ${U.C[1]}" stroke="${C.ychalk}" stroke-width="6" stroke-dasharray="${diagLen}" stroke-dashoffset="${diagLen}" opacity="0"/></g>
    <g id="b-sq" filter="url(#b-sh)">${tri}
      <g id="b-diag" opacity="0">${stickSVG("b-sAC", U.A, U.C)}</g>
      ${sides.map(([k, a, b]) => stickSVG(`b-s${k}`, U[a], U[b])).join("")}
      ${"ABCD".split("").map((k) => pinSVG(`b-p${k}`, U[k])).join("")}</g>
    <g filter="url(#b-sh)">${bigArm(p, handRest)}${pip(p, PIP.x, PIP.y, PIP.s)}</g>
  </svg>`;
  const html = `
    <div id="b-dD" class="chalk num" style="left:${D0[0] + 30}px;top:${D0[1] - 112}px;font-size:46px;color:${C.ychalk};opacity:0"><span id="b-nD">90</span>°</div>
    <div id="b-dC" class="chalk num" style="left:${D0[0] + SQ - 118}px;top:${D0[1] - 112}px;font-size:46px;color:${C.ychalk};opacity:0"><span id="b-nC">90</span>°</div>
    <div id="b-hook" class="chalk" style="left:120px;top:90px;font-size:92px;color:${C.chalk}">Can a square get <span style="color:${C.ychalk}">squashed?</span></div>
    ${chalkLine("b-k1", 250, "AB = BC = CD = DA")}
    ${chalkLine("b-k2", 340, "4 right angles ∟")}
    ${chalkLine("b-k3", 250, "sides → same ✓")}
    ${chalkLine("b-k4", 340, "angles → change!", 64, C.rchalk)}
    ${chalkLine("b-k5", 230, "2 triangles", 64)}
    ${chalkLine("b-k6", 320, '<span style="font-size:150px;color:' + C.ychalk + ';text-decoration:underline;text-decoration-thickness:6px;text-underline-offset:14px">rigid</span>', 64)}
    ${chalkLine("b-k7", 510, "= can't change shape", 60)}`;

  const push1 = at("l2", 4); // "corner" — shear starts as Pip pushes
  const tw = [
    // sticks arrive (frame 0 already shows the board and Pip)
            armTo(p, handRest, [1300, 700], 0.9, 0.5),
    erase("#b-hook", at("l1", 7)),
    ...["A", "B", "C", "D"].map((k, i) => `tl.fromTo("#b-L${k}",{opacity:0},{opacity:1,duration:0.15,immediateRender:true},${at("l1", 3 + i)});`),
    ...sides.map(([k], i) => `tl.fromTo("#b-t${k}",{opacity:0},{opacity:1,duration:0.12,immediateRender:true},${(at("l1", 9) + 0.12 * i).toFixed(2)});`),
    write("b-k1", at("l1", 9) + 0.3, 0.8),
    `tl.fromTo(".b-ra",{opacity:1,attr:{"stroke-dashoffset":80}},{opacity:1,attr:{"stroke-dashoffset":0},duration:0.3,stagger:0.12,immediateRender:true},${at("l1", 18)});`,
    write("b-k2", at("l1", 19), 0.7),
    armTo(p, [1300, 700], handRest, 6.9, 0.4, "power2.inOut"),
    // push 1
    erase("#b-k1, #b-k2", at("l2", 0)),
    tilt(p, -8, at("l2", 1)),
    armTo(p, handRest, [U.B[0] + 32, U.B[1]], at("l2", 3), 0.45, "power3.out"),
    `tl.fromTo(".b-ra",{opacity:1},{opacity:0,duration:0.2,immediateRender:false},${push1 + 0.25});`,
    `tl.fromTo("#b-arcD, #b-arcC, #b-dD, #b-dC",{opacity:0},{opacity:1,duration:0.2,immediateRender:true},${push1 + 0.2});`,
    `tl.fromTo("#b-arcD, #b-arcC",{attr:{"stroke-dasharray":"0 999"}},{attr:{"stroke-dasharray":"${arcLen(90)} 999"},duration:0.25,immediateRender:false},${push1 + 0.2});`,
    morph(U, S, push1 + 0.5, 1.3, "power2.inOut"),
    armTo(p, [U.B[0] + 32, U.B[1]], [S.B[0] + 32, S.B[1]], push1 + 0.5, 1.3, "power2.inOut"),
    angleTw(90, { D: 120, C: 60 }, push1 + 0.5, 1.3, "power2.inOut"),
    count("b-nD", 90, 120, push1 + 0.5, 1.3, "power2.inOut"), count("b-nC", 90, 60, push1 + 0.5, 1.3, "power2.inOut"),
    `tl.fromTo("#b-tAB, #b-tBC, #b-tCD, #b-tDA",{attr:{"stroke-width":6}},{attr:{"stroke-width":11},duration:0.18,yoyo:true,repeat:1,immediateRender:false},${at("l2", 7)});`,
    write("b-k3", at("l2", 8) + 0.1, 0.7),
    write("b-k4", at("l2", 12), 0.7),
    brows(p, -10, 0, at("l2", 15)), `tl.to("#${p}-eyes",{scale:1.18,transformOrigin:"50% 50%",duration:0.15},${at("l2", 15)});`, hop(p, at("l2", 16)),
    // let go → springs back; add the stick
    erase("#b-k3, #b-k4", at("l3", 0)),
    armTo(p, [S.B[0] + 32, S.B[1]], handRest, at("l3", 0), 0.35, "power2.in"),
    morph(S, U, at("l3", 0) + 0.15, 0.9, "elastic.out(1,0.45)"),
    angleTw(120, { D: 90, C: 90 }, at("l3", 0) + 0.15, 0.9, "elastic.out(1,0.45)"),
    count("b-nD", 120, 90, at("l3", 0) + 0.15, 0.6, "power2.out"), count("b-nC", 60, 90, at("l3", 0) + 0.15, 0.6, "power2.out"),
    brows(p, 0, 0, at("l3", 0)), `tl.to("#${p}-eyes",{scale:1,transformOrigin:"50% 50%",duration:0.2},${at("l3", 0)});`, tilt(p, 0, at("l3", 0)),
    `tl.fromTo("#b-LA",{attr:{"font-size":64}},{attr:{"font-size":88},duration:0.15,yoyo:true,repeat:1,immediateRender:false},${at("l3", 6)});`,
    drawIn("#b-diagChalk", R(Math.hypot(SQ, SQ)), at("l3", 6), at("l3", 9) - at("l3", 6)),
    `tl.fromTo("#b-LC",{attr:{"font-size":64}},{attr:{"font-size":88},duration:0.15,yoyo:true,repeat:1,immediateRender:false},${at("l3", 9)});`,
    `tl.fromTo("#b-diag",{opacity:0,y:-60},{opacity:1,y:0,duration:0.35,ease:"back.out(2)",immediateRender:true},${at("l3", 9) + 0.2});`,
    `tl.fromTo("#b-diagChalk",{opacity:1},{opacity:0,duration:0.2,immediateRender:false},${at("l3", 9) + 0.5});`,
    // push 2: nothing moves
    armTo(p, handRest, [U.B[0] + 32, U.B[1]], at("l4", 0) - 0.1, 0.4, "power3.out"),
    `tl.fromTo("#b-sq",{x:0},{keyframes:[{x:-5,duration:0.05},{x:4,duration:0.05},{x:-4,duration:0.05},{x:3,duration:0.05},{x:-2,duration:0.05},{x:0,duration:0.05}],immediateRender:false},${at("l4", 0) + 0.35});`,
    `tl.fromTo("#b-hand",{attr:{r:22}},{attr:{r:26},duration:0.12,yoyo:true,repeat:3,immediateRender:false},${at("l4", 0) + 0.35});`,
    brows(p, -12, 0, at("l4", 3)), hop(p, at("l4", 3), 18),
    armTo(p, [U.B[0] + 32, U.B[1]], handRest, at("l4", 4) - 0.2, 0.35, "power2.in"),
    `tl.fromTo("#b-triABC",{opacity:0},{opacity:0.42,duration:0.2,immediateRender:true},${at("l4", 4)});`,
    `tl.fromTo("#b-triACD",{opacity:0},{opacity:0.42,duration:0.2,immediateRender:true},${at("l4", 5)});`,
    write("b-k5", at("l4", 4) + 0.1, 0.6),
    write("b-k6", at("l4", 8) - 0.05, 0.5),
    brows(p, 0, -8, at("l4", 8)), `tl.to("#${p}-armR",{rotation:-150,svgOrigin:"58 -128",duration:0.3,ease:"back.out(2)"},${at("l4", 8)});`,
    `tl.to("#${p}-eyes",{scaleY:0.45,transformOrigin:"50% 50%",duration:0.15},${at("l4", 8)});`,
    write("b-k7", at("l4", 10), 0.9),
    `tl.to("#${p}-armR",{rotation:0,svgOrigin:"58 -128",duration:0.3},${BOARD_DUR - 1.0});`,
    blink(p, 2.9), blink(p, 6.1), blink(p, 15.0), blink(p, 22.4),
    idle(p, BOARD_DUR),
    ...lipSync(`#${p}-mouth`, Object.entries(LINES)),
  ];
  writeScene("board", BOARD_DUR, svg, html, tw);
}

// ---------- photo scene: real Pratt truss, triangles traced on it ----------
{
  const p = "ph";
  // triangle vertices in the photo's own pixel space (1024 x 715)
  const T = [
    [[650, 205], [862, 530], [648, 508]],
    [[470, 180], [650, 205], [640, 505]],
    [[236, 306], [197, 500], [285, 503]],
  ];
  const per = (t) => R(t.reduce((s, v, i) => s + Math.hypot(v[0] - t[(i + 1) % 3][0], v[1] - t[(i + 1) % 3][1]), 0));
  const tris = T.map((t, i) => `<polygon id="ph-f${i}" points="${t.map((v) => v.join(",")).join(" ")}" fill="${i === 1 ? "#ff9f43" : C.ychalk}" opacity="0"/>
    <polygon id="ph-o${i}" points="${t.map((v) => v.join(",")).join(" ")}" fill="none" stroke="${i === 1 ? "#ff9f43" : C.ychalk}" stroke-width="5" stroke-linejoin="round" stroke-dasharray="${per(t)}" stroke-dashoffset="${per(t)}" opacity="0"/>`).join("");
  const W5 = words("l5");
  const t5 = (i) => +(L5_AT + W5[i].t).toFixed(2);
  const svg = `<div id="ph-pan" style="position:absolute;left:0;top:-131px;width:1920px;height:1341px">
      <img src="assets/img/pratt-truss.jpg" style="position:absolute;left:0;top:0;width:1920px;height:1341px"/>
      <svg viewBox="0 0 1024 715" style="position:absolute;left:0;top:0;width:1920px;height:1341px;overflow:visible"><g filter="url(#ph-chalk)">${tris}</g>
        <defs><filter id="ph-chalk"><feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2"/></filter></defs></svg>
    </div>
    <svg class="art" viewBox="0 0 1920 1080"><defs>${pipDefs(p)}<filter id="ph-sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="#000" flood-opacity="0.35"/></filter></defs>
      <g filter="url(#ph-sh)">${pip(p, 1700, 1080, 1.0)}</g></svg>`;
  const html = `<div id="ph-cap" class="chalk" style="left:90px;top:860px;font-size:84px;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.45);clip-path:inset(0 100% 0 0)">Real bridge. <span style="color:${C.ychalk}">Real triangles.</span></div>
    <div style="position:absolute;left:28px;bottom:20px;font:600 22px Nunito,sans-serif;color:#fff;opacity:.75;text-shadow:0 1px 2px #000">Photo: Patrick Feller, CC BY 2.0</div>`;
  const tw = [
    `tl.fromTo("#ph-pan",{scale:1.02},{scale:1.22,duration:${PHOTO_DUR},ease:"power1.inOut",transformOrigin:"62% 45%",immediateRender:true},0);`,
    `tl.fromTo("#${p}-pip",{y:420},{y:0,duration:0.5,ease:"back.out(1.5)",immediateRender:true},0.1);`,
    ...T.map((t, i) => `tl.fromTo("#ph-o${i}",{opacity:1,attr:{"stroke-dashoffset":${per(t)}}},{opacity:1,attr:{"stroke-dashoffset":0},duration:0.45,ease:"power2.inOut",immediateRender:true},${(t5(3) + 0.3 * i).toFixed(2)});`),
    ...T.map((_, i) => `tl.fromTo("#ph-f${i}",{opacity:0},{opacity:0.26,duration:0.25,immediateRender:true},${(t5(7) + 0.12 * i).toFixed(2)});`),
    write("ph-cap", t5(7) + 0.5, 0.8),
    `tl.to("#${p}-armR",{rotation:-150,svgOrigin:"58 -128",duration:0.3,ease:"back.out(2)"},${t5(3)});`,
    blink(p, 1.4), idle(p, PHOTO_DUR),
    ...lipSync(`#${p}-mouth`, [["l5", L5_AT]]),
  ];
  writeScene("photo", PHOTO_DUR, svg, html, tw, true);
}

function writeScene(id, d, svg, html, tw) {
  fs.writeFileSync(`compositions/${id}.html`, `<template>
  <style>
    @font-face { font-family: "Patrick Hand"; src: url("assets/fonts/PatrickHand.woff2") format("woff2"); }
    #root { position:absolute; inset:0; overflow:hidden; background:${C.board}; }
    #root svg.art { position:absolute; left:0; top:0; width:1920px; height:1080px; overflow:visible; }
    #root .chalk { position:absolute; font-family:"Patrick Hand", sans-serif; white-space:nowrap; line-height:1.1; }
    #root .b-lab { font: 64px "Patrick Hand", sans-serif; fill:${C.chalk}; text-anchor:middle; dominant-baseline:central; }
  </style>
  <div id="root" data-composition-id="${id}" data-width="1920" data-height="1080" data-duration="${d}" data-layout-allow-overflow>
    <div id="${id}-cam" style="position:absolute;inset:0">${svg}${html}</div>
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

// ---------- root ----------
const TOTAL = +(BOARD_DUR + PHOTO_DUR).toFixed(2);
const voLen = (id) => dur(`assets/vo/${id}.wav`).toFixed(2);
const vo = [...Object.entries(LINES), ["l5", BOARD_DUR + L5_AT]].map(([id, t]) => `<audio id="vo-${id}" class="clip" src="assets/vo/${id}.wav" data-start="${(+t).toFixed(2)}" data-duration="${voLen(id)}" data-track-index="20" data-volume="1"></audio>`);
const SFXLEN = { "click-soft": 0.36, click: 0.36, pop: 0.72, sparkle: 1.8, whoosh: 0.57, "whoosh-short": 0.57 };
let n = 0;
const sfx = (f, t, v = 0.5) => `<audio id="sfx${++n}" class="clip" src="assets/sfx/${f}.mp3" data-start="${(+t).toFixed(2)}" data-duration="${Math.min(SFXLEN[f], TOTAL - t).toFixed(2)}" data-track-index="${30 + (n % 3)}" data-volume="${v}"></audio>`;
const fx = [
    sfx("click", at("l3", 9) + 0.45, 0.6),
  sfx("pop", at("l4", 4), 0.35), sfx("sparkle", at("l4", 8), 0.35),
  sfx("whoosh", BOARD_DUR - 0.15, 0.35),
  sfx("pop", BOARD_DUR + L5_AT + words("l5")[7].t, 0.35),
];
fs.writeFileSync("index.html", `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>* { margin:0; padding:0; box-sizing:border-box; } html, body { width:1920px; height:1080px; overflow:hidden; background:${C.board}; } #root { position:relative; width:100%; height:100%; }</style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="1920" data-height="1080">
      <div id="board" data-composition-id="board" data-composition-src="compositions/board.html" data-start="0" data-duration="${BOARD_DUR}" data-track-index="0" data-track-kind="graphics" data-width="1920" data-height="1080"></div>
      <div id="photo" data-composition-id="photo" data-composition-src="compositions/photo.html" data-start="${BOARD_DUR}" data-duration="${PHOTO_DUR}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>
      ${vo.join("\n      ")}
      <audio id="bgm" class="clip" src="assets/bgm.wav" data-start="0" data-duration="${TOTAL}" data-track-index="21" data-volume="0.12"></audio>
      ${fx.join("\n      ")}
    </div>
    <script>
      const tl = gsap.timeline({ paused: true });
      tl.set({}, {}, ${TOTAL});
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`);
console.log("total", TOTAL, "l2 words", W.l2.map((x, i) => i + ":" + x.w).join(" "));
