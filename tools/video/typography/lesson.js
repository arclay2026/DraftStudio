// Typography · Design Basics. The motion language: heavy condensed capitals with one blue italic serif word that blur into
// focus; notification pills that fly in with motion blur and pile up while a counter climbs; a slanted blue panel that wipes
// the screen clean; a zoom-through blur between sections; shapes that pop in when things resolve; drifting blue dots.
// Every beat lands on its word in the voice-over (words.js). Rendered with a full 360° shutter for real motion blur.
gsap.registerPlugin(SplitText);
const W = 1920, H = 1080, FPS = 30;
window.SHUTTER = 1;
const C = { bg: "#eff0f3", ink: "#0f1015", blue: "#2346e7", lime: "#c4f04a", purple: "#5e30c3", grey: "#8a8f98", rule: "#c9ccd3" };
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out", duration: .8 } });
const SFX = [], hooks = [];
const sfx = (n, t, g = .3) => SFX.push({ n, t: +Math.max(0, t).toFixed(3), g });
const rng = (seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; })(7);
const R = (a, b) => a + (b - a) * rng();

// ---------- the voice ----------
const VW = window.VO.words, VT = window.VO.times;
const norm = s => s.toLowerCase().replace(/[^a-z0-9'-]/g, "");
const at = (phrase, after = 0) => {
  const p = phrase.split(/\s+/).map(norm);
  for (let i = 0; i < VW.length; i++) { if (VT[i] < after) continue; if (p.every((x, k) => norm(VW[i + k] || "") === x)) return VT[i]; }
  throw new Error("phrase not found: " + phrase);
};
const PARAS = [0, at("It starts"), at("Those same letters"), at("Once you've picked"), at("Size isn't"), at("Now give your words"),
  at("The space between"), at("Finally, putting"), at("So: know"), at("Try it in")];
const END_VOICE = 152.53, DURATION = 156.5;
const T = PARAS, ST = at("Stay drafty."), PRO = 11.25, SCALE = 65.05;

// ---------- building blocks ----------
const stage = $("#stage"), world = $("#world");
const el = (parent, css = "", html = "", cls = "") => { const e = document.createElement("div"); if (cls) e.className = cls; e.style.cssText = (/position:/.test(css) ? "" : "position:absolute;") + css; e.innerHTML = html; parent.appendChild(e); return e; };
const SHADOW = "0 3px 8px rgba(15,16,21,.10), 0 34px 60px -26px rgba(15,16,21,.38)";
const LAYERS = [];
const layer = (a, b) => { const L = el(world, "left:0;top:0;width:1920px;height:1080px;transform-origin:960px 540px", "", "sc"); LAYERS.push([L, a, b]); return L; };
hooks.push(t => LAYERS.forEach(([L, a, b]) => (L.style.display = t >= a && t < b ? "" : "none")));

// glyphs for the little app tiles
const GLYPH = {
  dot: c => `<circle cx="50" cy="50" r="29" fill="${c}"/>`,
  sq: c => `<rect x="22" y="22" width="56" height="56" rx="15" fill="${c}"/>`,
  tri: c => `<path d="M50 20c3 0 5.6 1.6 7 4.2l24 42.6c3 5.4-.9 12.2-7.1 12.2H26.1c-6.2 0-10.1-6.8-7.1-12.2l24-42.6c1.4-2.6 4-4.2 7-4.2z" fill="${c}"/>`,
  ring: c => `<circle cx="50" cy="50" r="23" fill="none" stroke="${c}" stroke-width="13"/>`,
  sqring: c => `<rect x="27" y="27" width="46" height="46" rx="12" fill="none" stroke="${c}" stroke-width="12"/>`,
  check: c => `<path d="m27 52 15 15 32-34" fill="none" stroke="${c}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`,
};
const KIND = {
  ink: { bg: C.ink, tile: C.lime, gl: C.ink, ti: "#8a8f98", bo: "#ffffff", dot: C.lime },
  white: { bg: "#f7f8fa", tile: C.blue, gl: "#ffffff", ti: "#6b7078", bo: C.ink, dot: C.blue },
  blue: { bg: C.blue, tile: "#ffffff", gl: C.blue, ti: "#c4cdfb", bo: "#ffffff", dot: C.lime },
  purple: { bg: C.purple, tile: "#ffffff", gl: C.purple, ti: "#d3c5f3", bo: "#ffffff", dot: C.lime },
  lime: { bg: C.lime, tile: C.ink, gl: C.lime, ti: "#4b5a1c", bo: C.ink, dot: C.ink },
};
// a notification pill. size L: icon tile, small title, body, dot. size S: tile and one label. size T: text only, centred.
function npill(parent, o) {
  const k = KIND[o.kind || "ink"], S = o.size || "L";
  const h = S === "L" ? 124 : 84, tile = S === "L" ? 92 : 60, pad = (h - tile) / 2;
  const tileHtml = S === "T" ? "" : `<i style="flex:none;width:${tile}px;height:${tile}px;border-radius:${tile * .32}px;corner-shape:squircle;background:${k.tile};display:grid;place-items:center"><svg viewBox="0 0 100 100" width="${tile * .62}" height="${tile * .62}">${GLYPH[o.g || "dot"](k.gl)}</svg></i>`;
  const text = S === "L" ? `<div style="min-width:0"><div style="font:600 25px/1.1 Inter;letter-spacing:-.01em;color:${k.ti}">${o.t}</div><div style="margin-top:5px;font:600 37px/1.05 Inter;letter-spacing:-.025em;color:${k.bo}">${o.b}</div></div>`
    : `<div style="font:600 ${S === "T" ? 30 : 31}px/1 Inter;letter-spacing:-.02em;color:${k.bo};${S === "T" ? "flex:1;text-align:center" : ""}">${o.b}</div>`;
  const dot = o.dot === false ? "" : `<b style="position:absolute;right:${S === "L" ? 40 : 30}px;top:50%;width:${S === "L" ? 20 : 15}px;height:${S === "L" ? 20 : 15}px;margin-top:${S === "L" ? -10 : -7.5}px;border-radius:50%;background:${k.dot}"></b>`;
  const e = el(parent, `left:${o.x}px;top:${o.y}px;${o.w ? `width:${o.w}px;` : ""}height:${h}px;padding:0 ${S === "T" ? 30 : (S === "L" ? 104 : 74)}px 0 ${S === "T" ? 30 : pad}px;display:flex;align-items:center;gap:${S === "L" ? 24 : 18}px;white-space:nowrap;border-radius:${h / 2}px;corner-shape:squircle;background:${k.bg};box-shadow:${SHADOW}`, tileHtml + text + dot, o.cls || "");
  return e;
}
// fly in from off screen: fast, blurred by the shutter, landing with a residual tilt (none for anything that must line up)
function fly(e, t, o = {}) {
  const d = o.dur || .55;
  gsap.set(e, { transformPerspective: 1400, autoAlpha: 0 });
  tl.set(e, { autoAlpha: 1 }, t);
  tl.fromTo(e, { x: o.dx || 0, y: o.dy || 0, rotation: o.r0 || 0, rotationY: o.ry0 || 0, scale: o.s0 || 1 },
    { x: 0, y: 0, rotation: o.r1 || 0, rotationY: o.ry1 || 0, scale: o.s1 || 1, duration: d, ease: o.ease || "expo.out", immediateRender: true }, t);
  // the speed blur of the reference: heavy while it travels, clearing as it lands (or settling on a defocus for near pills)
  tl.fromTo(e, { filter: "blur(18px)" }, { filter: `blur(${o.blur1 || 0}px)`, duration: d * .55, ease: "power2.out", immediateRender: true }, t);
}
const flyOut = (e, t, dx, dy, r = 0, d = .4) => tl.to(e, { x: dx, y: dy, rotation: r, duration: d, ease: "power3.in" }, t);

// big title: Anton capitals with *italic* words in Instrument Serif, the serif caps at 92% of the Anton caps (as the reference)
const CV = document.createElement("canvas").getContext("2d");
const meas = (font, s) => { CV.font = font; return CV.measureText(s); };
function title(parent, lines, o = {}) {
  const cy = o.cy ?? 520, maxW = o.maxW ?? 1400, capMax = o.cap ?? 250;
  const capA = meas("400 100px Anton", "H").actualBoundingBoxAscent, capI = meas("italic 400 100px 'Instrument Serif'", "H").actualBoundingBoxAscent;
  const f = .92 * capA / capI;
  const segs = lines.map(l => l.split(/(\*[^*]+\*)/).filter(Boolean).map(s => s[0] === "*" ? [s.slice(1, -1), 1] : [s.toUpperCase(), 0]));
  const wid = sg => sg.reduce((w, [s, it]) => w + meas(it ? `italic 400 ${100 * f}px 'Instrument Serif'` : "400 100px Anton", s).width, 0);
  const S = Math.min(capMax / capA * 100, ...segs.map(sg => maxW / wid(sg) * 100));
  const cap = capA * S / 100, gap = cap * .11, total = segs.length * cap + (segs.length - 1) * gap, top = cy - total / 2;
  const fm = meas(`400 ${S}px Anton`, "H"), A = fm.fontBoundingBoxAscent, D = fm.fontBoundingBoxDescent;
  const divs = segs.map((sg, i) => {
    const base = top + cap * (i + 1) + gap * i;
    return el(parent, `left:0;width:1920px;top:${base - ((S - (A + D)) / 2 + A)}px;text-align:center;white-space:pre;font:400 ${S}px/1 Anton;color:${C.ink};transform-origin:50% ${(S - (A + D)) / 2 + A - cap / 2}px`,
      sg.map(([s, it]) => it ? `<span style="font:italic 400 ${S * f}px/0 'Instrument Serif';color:${C.blue}">${s}</span>` : s).join(""));
  });
  return { divs, top, bottom: top + total, S, cap };
}
function blurIn(ti, t) {
  ti.divs.forEach((d, i) => {
    tl.fromTo(d, { filter: "blur(30px)", opacity: 0, scale: 1.07 }, { filter: "blur(0px)", opacity: 1, scale: 1, duration: .75, ease: "power3.out", immediateRender: true }, t + i * .17);
  });
  sfx("08-shimmer", t + .05, .16);
}
const settle = (ti, t) => tl.fromTo(ti.divs, { scale: 1.035 }, { scale: 1, duration: 1.4, ease: "power2.out", immediateRender: true }, t);
// on the way out the lines zoom and part, so they never grow into each other
const titleOut = (ti, t) => ti.divs.forEach((d, i) => tl.to(d, { scale: 1.28, y: (i - (ti.divs.length - 1) / 2) * ti.cap * .45, filter: "blur(22px)", opacity: 0, duration: .34, ease: "power2.in" }, t + i * .04));

// ---------- transitions ----------
const MOVES = [];
const panel = el(stage, "left:-340px;top:-160px;width:2600px;height:1400px;background:" + C.blue + ";z-index:30;display:none");
const WIPES = [];
function wipe(t) { WIPES.push(t); MOVES.push([t - .4, t + .45]); sfx("05-whoosh", t - .12, .3); }
const e2in = u => u * u, e2out = u => 1 - (1 - u) * (1 - u), cl = u => Math.max(0, Math.min(1, u));
hooks.push(t => {
  let x = null;
  for (const w of WIPES) {
    if (t >= w - .36 && t < w - .04) x = -2700 + 2700 * e2in(cl((t - (w - .36)) / .32));
    else if (t >= w - .04 && t < w + .14) x = 0;
    else if (t >= w + .14 && t < w + .46) x = 2700 * e2out(cl((t - (w + .14)) / .32));
  }
  panel.style.display = x === null ? "none" : "";
  if (x !== null) panel.style.transform = `translateX(${x}px) skewX(-10deg)`;
});
function zoomOut(L, t) {
  MOVES.push([t - .34, t + .35]);
  tl.fromTo(L, { scale: 1, filter: "blur(0px)", opacity: 1 }, { scale: 1.45, filter: "blur(24px)", opacity: 0, duration: .34, ease: "power2.in", immediateRender: false }, t - .34);
  sfx("06-soft-whoosh", t - .1, .28);
}

// ---------- camera: a slow push through every section, a shake while things pile up ----------
const PUSH = [], SHAKE = [];
hooks.push(t => {
  let s = 1; for (const [a, b, s0, s1] of PUSH) if (t >= a && t < b) s = s0 + (s1 - s0) * ((t - a) / (b - a));
  let A = 0; for (const [a, b, amp] of SHAKE) { if (t >= a && t < b) A = Math.max(A, amp * (t - a) / (b - a)); else if (t >= b && t < b + .25) A = Math.max(A, amp * (1 - (t - b) / .25)); }
  const nx = Math.sin(t * 31.7) * .6 + Math.sin(t * 53.3 + 1.3) * .4, ny = Math.sin(t * 27.1 + .7) * .6 + Math.sin(t * 47.9 + 2.1) * .4;
  world.style.transform = `translate(${nx * A}px,${ny * A}px) rotate(${Math.sin(t * 19.3) * A * .035}deg) scale(${s})`;
});

// ---------- drifting dots ----------
function dots() {
  const L = el(world, "left:0;top:0;width:1920px;height:1080px");
  const D = Array.from({ length: 34 }, () => ({ x: R(30, 1890), y: R(30, 1050), r: R(5, 9), ph: R(0, 6.28), sp: R(.25, .6) }));
  const E = D.map(d => el(L, `left:0;top:0;width:${d.r * 2}px;height:${d.r * 2}px;border-radius:50%;background:${C.blue}`));
  hooks.push(t => E.forEach((e, i) => { const d = D[i]; e.style.transform = `translate(${d.x + Math.sin(t * d.sp + d.ph) * 14 - d.r}px,${d.y + Math.cos(t * d.sp * .8 + d.ph) * 10 - d.r}px)`; }));
}

// ---------- counter pill (12 → 48 → 99+) ----------
function counter(parent, x, y, steps) {
  const e = el(parent, `left:${x}px;top:${y}px;height:110px;padding:0 46px 0 40px;display:flex;align-items:center;gap:30px;border-radius:55px;corner-shape:squircle;background:${C.ink};box-shadow:${SHADOW}`,
    `<b class="d" style="width:26px;height:26px;border-radius:50%;background:${C.lime}"></b><span class="n" style="font:700 66px/1 Inter;letter-spacing:-.03em;color:#fff;font-variant-numeric:tabular-nums"></span>`);
  gsap.set(e, { autoAlpha: 0, transformOrigin: "100% 50%" });
  tl.set(e, { autoAlpha: 1 }, steps[0][0]);
  steps.forEach(([t], i) => { tl.fromTo(e, { scale: i ? 1.16 : .4 }, { scale: 1, duration: .45, ease: "back.out(2.4)", immediateRender: false }, t); sfx("03-tick", t + .03, .22); });
  hooks.push(t => { let k = 0; steps.forEach((s, i) => { if (t >= s[0]) k = i; }); const [, v, lime] = steps[k];
    $(".n", e).textContent = v; e.style.background = lime ? C.lime : C.ink; $(".n", e).style.color = lime ? C.ink : "#fff"; $(".d", e).style.background = lime ? C.ink : C.lime; });
  return e;
}

// ---------- "all clear" pill and the shapes that pop in when things resolve ----------
function clearPill(parent, text, top, t, w = 600) {
  const e = el(parent, `left:${(W - w) / 2}px;top:${top}px;width:${w}px;height:150px;padding:0 16px 0 46px;display:flex;align-items:center;justify-content:space-between;border-radius:75px;corner-shape:squircle;background:${C.blue};box-shadow:0 4px 10px rgba(15,16,21,.12),0 40px 70px -30px rgba(15,16,21,.45)`,
    `<span style="font:700 62px/1 Inter;letter-spacing:-.035em;color:#fff;white-space:nowrap">${text}</span><i style="flex:none;width:118px;height:118px;border-radius:38px;corner-shape:squircle;background:#fff;display:grid;place-items:center"><svg viewBox="0 0 100 100" width="62" height="62">${GLYPH.check(C.blue)}</svg></i>`);
  gsap.set(e, { transformPerspective: 1400 });
  tl.fromTo(e, { y: 260, rotation: -6, rotationX: 30, autoAlpha: 0 }, { y: 0, rotation: 0, rotationX: 0, autoAlpha: 1, duration: .8, ease: "expo.out", immediateRender: true }, t);
  sfx("12-success", t + .25, .26);
  return e;
}
function shapes(parent, t, mirror = false) {
  const X = x => mirror ? W - x : x;
  const S = [
    [`left:${X(223) - 75}px;top:115px;width:150px;height:150px;border-radius:50%;background:${C.purple}`, .15, 0],
    [`left:${X(1770) - 135}px;top:40px;width:270px;height:270px;border-radius:64px;corner-shape:squircle;background:${C.lime}`, .05, mirror ? -40 : 40],
    [`left:${X(1660) - 53}px;top:350px;width:106px;height:106px;border-radius:26px;corner-shape:squircle;background:${C.blue}`, .22, mirror ? 28 : -28],
    [`left:${X(130) - 220}px;top:740px;width:440px;height:440px;border-radius:50%;background:${C.blue}`, 0, 0],
    [`left:${X(1765) - 135}px;top:830px;width:270px;height:270px`, .3, 0, `<svg viewBox="0 0 270 270" width="270" height="270"><path d="${mirror ? "M265 3 0 80 98 250z" : "M5 3 270 80 172 250z"}" fill="${C.purple}"/></svg>`],
  ];
  return S.map(([css, dl, rot, html], i) => {
    const e = el(parent, css, html || "");
    tl.fromTo(e, { scale: 0, rotation: rot - 70 }, { scale: 1, rotation: rot, duration: .7, ease: "back.out(1.9)", immediateRender: true }, t + dl);
    sfx("04-pop", t + dl + .06, .14);
    const ph = i * 1.7; hooks.push(tt => { if (tt > t + dl + .7) e.style.translate = `${Math.sin(tt * .7 + ph) * 7}px ${Math.cos(tt * .6 + ph) * 9}px`; else e.style.translate = "0 0"; });
    return e;
  });
}

// ---------- 0 · design is mostly words ----------
function s0() {
  const L = layer(0, PRO);
  PUSH.push([0, 6.0, 1, 1.02], [6.0, PRO, 1.02, 1.1]); SHAKE.push([6.2, PRO - .1, 7]);
  const ti = title(L, ["DESIGN IS", "MOSTLY *words.*"], { cy: 500, maxW: 1260 });
  blurIn(ti, .02);
  // real work flies in around the words: a magazine cover, a business card, a website, a logo sign
  const D = [["../../../previews/magazine-cover-mockup.jpg", 1600 / 2285, 50, 46, 380, -6, [-1100, -600], "Posters,"],
    ["../../../previews/business-card-mockup.jpg", 1600 / 2339, 70, 640, 290, 5, [-1100, 600], "menus,"],
    ["assets/webgraphs-top.png", 1200 / 1560, 1610, 46, 330, 4, [1100, -600], "websites,"],
    ["../../../previews/logo-sign-mockup.jpg", 1600 / 2215, 1600, 620, 320, -5, [1100, 600], "logos."]];
  D.forEach(([src, ratio, x, y, h, r, [dx, dy], w]) => {
    const e = el(L, `left:${x}px;top:${y}px;width:${Math.round(h * ratio)}px;height:${h}px;border-radius:34px;corner-shape:squircle;overflow:hidden;box-shadow:${SHADOW}`, `<img src="${src}" style="display:block;width:100%;height:100%">`, "loose");
    const t = at(w) - .2;
    fly(e, t, { dx, dy, r0: r * 4, r1: r, ry0: dx > 0 ? -30 : 30, ry1: dx > 0 ? -6 : 6, dur: .6 });
    sfx("11-swipe", t + .05, .12); sfx("01-tap", t + .3, .2);
  });
  // then every type decision lands at once
  const Q = [["Font", "Which one?"], ["Size", "Bigger?"], ["Weight", "Bolder?"], ["Spacing", "Tighter?"], ["Line height", "More air?"], ["Caps", "All caps?"],
    ["Align", "Centre it?"], ["Pairing", "Add a script?"], ["Colour", "Darker?"], ["Kerning", "Fix the gap?"], ["Width", "Shorter lines?"], ["Style", "Italic?"]];
  const kinds = ["ink", "white", "blue", "ink", "purple", "white", "lime", "blue", "ink", "white", "purple", "lime"], gl = ["dot", "sq", "tri", "ring", "sqring"];
  const N = 30, t0 = at("So the way"), t1 = PRO - .55;
  for (let k = 0; k < N; k++) {
    const t = t0 + (t1 - t0) * Math.pow(k / (N - 1), .72), q = Q[k % Q.length];
    const x = R(-140, 1560), y = R(-50, 700), near = k % 6 === 4;
    const e = npill(L, { kind: kinds[k % kinds.length], t: q[0], b: q[1], g: gl[k % 5], x, y, w: R(500, 640), cls: "loose" });
    const dx = (x > 700 ? 1 : -1) * R(1300, 1700), dy = (y - 330) * R(.8, 1.6);
    fly(e, t, { dx, dy, r0: R(-30, 30), r1: R(-9, 9), ry0: dx > 0 ? -40 : 40, ry1: R(-14, 14), s0: near ? 1.3 : 1, s1: near ? 1.2 : 1, blur1: near ? 5 : 0, dur: .5 });
    if (k % 2 === 0) sfx("01-tap", t + .22, .09 + .08 * k / N);
  }
  counter(L, 1500, 46, [[t0 + .9, "12"], [t0 + 2.4, "48"], [t0 + 3.8, "99+", 1]]);
  sfx("09-riser", PRO - .1, .22);
  wipe(PRO);
}
// ---------- 0b · let's make yours look professional ----------
function s0b() {
  const L = layer(PRO, T[1] + .02);
  PUSH.push([PRO, T[1], 1, 1.03]);
  const ti = title(L, ["LET'S MAKE YOURS", "LOOK *professional.*"], { cy: 420, cap: 210, maxW: 1240 });
  settle(ti, PRO);
  shapes(L, at("Let's make yours") + .35);
  clearPill(L, "Typography", 730, at("look professional.") - .2, 620);
  zoomOut(L, T[1]);
}

// ---------- 1 · the lines every letter sits on ----------
function s1() {
  const L = layer(T[1] - .1, T[2]);
  PUSH.push([T[1] - .1, T[2], 1, 1.035]);
  const ti = title(L, ["EVERY LETTER", "SITS ON *lines.*"]);
  blurIn(ti, T[1] - .06);
  const dia = at("The main one") - .35;
  titleOut(ti, dia - .3);
  const base = 690, size = 470, left = 170;
  const word = el(L, `left:${left}px;top:0;font:600 ${size}px/1 Inter;letter-spacing:-.035em;white-space:nowrap;color:${C.ink}`, "Hxgf");
  const fm = meas(`600 ${size}px Inter`, "Hxgf"), m = ch => meas(`600 ${size}px Inter`, ch);
  word.style.top = base - ((size - (fm.fontBoundingBoxAscent + fm.fontBoundingBoxDescent)) / 2 + fm.fontBoundingBoxAscent) + "px";
  const wr = left + fm.width;
  const lines = [["asc", "Ascender", base - m("f").actualBoundingBoxAscent, "purple", "tri"], ["cap", "Cap height", base - m("H").actualBoundingBoxAscent, "white", "sq"],
    ["x", "x-height", base - m("x").actualBoundingBoxAscent, "ink", "dot"], ["base", "Baseline", base, "blue", "ring"], ["desc", "Descender", base + m("g").actualBoundingBoxDescent, "lime", "sqring"]];
  const x0 = 120, x1 = Math.round(wr + 60), px = x1 + 90;
  // label pills at least 96 px apart; a leader joins a pill that had to move off its line
  const ly = lines.map(l => l[2]);
  for (let k = 1; k < ly.length; k++) if (ly[k] - ly[k - 1] < 96) ly[k] = ly[k - 1] + 96;
  for (let k = ly.length - 2; k >= 0; k--) if (ly[k + 1] - ly[k] < 96) ly[k] = ly[k + 1] - 96;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", W); svg.setAttribute("height", H); svg.style.cssText = "position:absolute;left:0;top:0;overflow:visible";
  L.insertBefore(svg, word);
  const NSV = svg.namespaceURI, parts = {};
  lines.forEach(([k, name, y, kind, g], i) => {
    const blue = k === "base";
    const ln = document.createElementNS(NSV, "line");
    Object.entries({ x1: x0, x2: x0, y1: y, y2: y, stroke: blue ? C.blue : C.rule, "stroke-width": blue ? 5 : 3, "stroke-linecap": "round" }).forEach(([a, v]) => ln.setAttribute(a, v));
    svg.appendChild(ln);
    const lead = document.createElementNS(NSV, "path");
    lead.setAttribute("d", `M${x1 + 12} ${y} C${x1 + 50} ${y}, ${px - 50} ${ly[i]}, ${px - 6} ${ly[i]}`); lead.setAttribute("fill", "none"); lead.setAttribute("stroke", blue ? C.blue : C.rule); lead.setAttribute("stroke-width", 3);
    svg.appendChild(lead);
    const pill = npill(L, { kind, b: name, g, size: "S", x: px, y: ly[i] - 42, w: 330 });
    parts[k] = [ln, lead, pill];
    const L2 = lead.getTotalLength(); lead.style.strokeDasharray = L2; lead.style.strokeDashoffset = L2;
  });
  tl.from(new SplitText(word, { type: "chars" }).chars, { y: 120, opacity: 0, filter: "blur(20px)", duration: .8, stagger: .06, ease: "expo.out" }, dia - .1);
  const draw = (k, t) => {
    const [ln, lead, pill] = parts[k];
    tl.to(ln, { attr: { x2: x1 }, duration: .7, ease: "power3.inOut" }, t);
    tl.to(lead, { strokeDashoffset: 0, duration: .4, ease: "power2.out" }, t + .4);
    fly(pill, t + .35, { dx: 900, dy: -60, r0: 14, ry0: -35, dur: .6 });
    sfx("02-line", t + .1, .18); sfx("11-swipe", t + .4, .1);
  };
  draw("base", at("called the baseline") + .35);
  draw("x", at("is the x-height"));
  draw("cap", at("reach the cap height"));
  draw("asc", at("rise above it"));
  draw("desc", at("drop below the baseline"));
  const tp = at("line type up perfectly");
  tl.to(Object.values(parts).map(p => p[0]), { attr: { stroke: C.blue }, duration: .25, yoyo: true, repeat: 1, repeatDelay: .6 }, tp);
  tl.to(Object.values(parts).map(p => p[2]), { y: -14, duration: .3, ease: "power2.out", stagger: .06, yoyo: true, repeat: 1 }, at("Know these lines"));
  sfx("03-tick", tp + .1, .2);
  wipe(T[2]);
}

// ---------- 2 · styles ----------
function s2() {
  const L = layer(T[2], T[3] + .02);
  PUSH.push([T[2], T[3], 1, 1.035]);
  const ti = title(L, ["SAME LETTERS", "NEW *styles.*"]);
  settle(ti, T[2]);
  const go = at("Serif fonts have") - .55;
  titleOut(ti, go - .25);
  const K = [["Serif", "font:400 270px/1 'Instrument Serif'", "#ffffff", C.ink, "Classic and trusted", "blue"],
    ["Sans serif", "font:600 236px/1 Inter;letter-spacing:-.045em", C.ink, "#ffffff", "Clean and modern", "lime"],
    ["Script", "font:600 250px/1 Caveat", C.purple, "#ffffff", "Use it sparingly", "ink"],
    ["Monospace", "font:500 196px/1 'JetBrains Mono'", C.lime, C.ink, "Same width letters", "white"]];
  const tw = 380, gap = 40, l0 = (W - (4 * tw + 3 * gap)) / 2;
  const tiles = K.map(([n, f, bg, fg], i) => el(L, `left:${l0 + i * (tw + gap)}px;top:150px;width:${tw}px;height:560px;padding:50px 46px;display:flex;flex-direction:column;justify-content:space-between;border-radius:60px;corner-shape:squircle;background:${bg};color:${fg};box-shadow:${SHADOW}`,
    `<div style="${f}">Ag</div><div style="font:600 42px/1 Inter;letter-spacing:-.03em">${n}</div>`));
  tiles.forEach((e, i) => { fly(e, go + i * .09, { dy: 900, dx: (i - 1.5) * 160, r0: (i - 1.5) * 9, ry0: (1.5 - i) * 12, dur: .7 }); sfx("11-swipe", go + i * .09 + .05, .1); });
  const cues = [at("Serif fonts have"), at("Sans serif means"), at("Script fonts look"), at("in monospace")];
  cues.forEach((t, i) => {
    const b = npill(L, { kind: K[i][5], b: K[i][4], size: "T", x: l0 + i * (tw + gap), y: 750, w: tw, dot: false });
    fly(b, t + .1, { dy: 420, r0: 10, dur: .6 });
    tl.to(tiles[i], { y: -24, duration: .5, ease: "power3.out" }, t);
    if (i < 3) tl.to(tiles[i], { y: 0, duration: .5, ease: "power3.inOut" }, cues[i + 1]);
    sfx("01-tap", t + .3, .24);
  });
  zoomOut(L, T[3]);
}

// ---------- 3 · how big: guessing, then a scale ----------
function s3() {
  const L = layer(T[3] - .1, SCALE);
  const g0 = at("Don't guess");
  PUSH.push([T[3] - .1, g0, 1, 1.03], [g0, SCALE, 1.03, 1.1]); SHAKE.push([g0 + .2, SCALE - .1, 7]);
  const ti = title(L, ["HOW *big?*"], { cap: 300 });
  blurIn(ti, T[3] - .06);
  // guessed sizes pile up
  const kinds = ["ink", "white", "blue", "purple", "lime", "ink", "white", "blue"], px = [13, 17, 22, 9, 31, 45, 27, 11, 19, 38, 15, 24];
  const N = 18, t1 = SCALE - .5;
  for (let k = 0; k < N; k++) {
    const t = g0 + (t1 - g0) * Math.pow(k / (N - 1), .8), x = R(-120, 1560), y = R(-40, 720);
    let e;
    if (k % 3 === 2) { const z = R(70, 240); e = el(L, `left:${x}px;top:${y}px;font:${["700", "400", "300"][k % 3]} ${z}px/1 ${k % 2 ? "Anton" : "Inter"};color:${[C.ink, C.blue, C.purple][k % 3]};white-space:nowrap`, "Aa", "loose"); }
    else e = npill(L, { kind: kinds[k % kinds.length], t: "Size", b: px[k % px.length] + " px?", g: ["dot", "sq", "tri"][k % 3], x, y, w: R(460, 560), cls: "loose" });
    const dx = (x > 700 ? 1 : -1) * R(1300, 1700);
    fly(e, t, { dx, dy: (y - 330) * R(.8, 1.5), r0: R(-30, 30), r1: R(-10, 10), ry0: dx > 0 ? -40 : 40, ry1: R(-12, 12), dur: .45 });
    if (k % 2 === 0) sfx("01-tap", t + .2, .12);
  }
  counter(L, 1500, 46, [[g0 + .3, "12"], [g0 + .9, "48"], [g0 + 1.5, "99+", 1]]);
  sfx("09-riser", SCALE - .1, .18);
  wipe(SCALE);
}
function s3b() {
  const L = layer(SCALE, T[4] + .02);
  PUSH.push([SCALE, T[4], 1, 1.03]);
  const hd = title(L, ["PICK A TYPE *scale.*"], { cy: 150, cap: 104 });
  settle(hd, SCALE);
  const sizes = [12, 16, 20, 28, 40, 56], colW = 260, gap = 24, left = (W - (6 * colW + 5 * gap)) / 2, base = 640;
  const row = el(L, `left:${left}px;top:0;width:${6 * colW + 5 * gap}px;display:flex;gap:${gap}px;align-items:baseline`);
  const aas = sizes.map(z => el(row, `position:relative;width:${colW}px;text-align:center;font:600 ${z * 3.8}px/1 Inter;letter-spacing:-.04em;color:${C.ink}`, "Aa"));
  // put the shared baseline at y = base
  const fm = meas(`600 ${56 * 3.8}px Inter`, "Aa"), big = 56 * 3.8;
  row.style.top = base - ((big - (fm.fontBoundingBoxAscent + fm.fontBoundingBoxDescent)) / 2 + fm.fontBoundingBoxAscent) + "px";
  const nums = sizes.map((z, i) => el(L, `left:${left + i * (colW + gap) + colW / 2 - 70}px;top:680px;width:140px;height:84px;padding:0 0 0 0;display:flex;align-items:center;justify-content:center;gap:16px;border-radius:42px;corner-shape:squircle;background:${C.ink};box-shadow:${SHADOW}`,
    `<b style="width:16px;height:16px;border-radius:50%;background:${C.lime}"></b><span style="font:700 40px/1 Inter;letter-spacing:-.02em;color:#fff">${z}</span>`));
  ["twelve,", "sixteen,", "twenty,", "twenty-eight,", "forty,", "fifty-six."].forEach((w, i) => {
    const t = at(w, SCALE) - .12;
    fly(aas[i], t, { dy: 700, r0: (i % 2 ? 8 : -8), dur: .6 });
    fly(nums[i], t + .06, { dy: 600, r0: (i % 2 ? -10 : 10), dur: .6 });
    sfx("03-tick", t + .18, .2);
  });
  const tr = at("one and a half times");
  for (let i = 0; i < 5; i++) {
    const cx = left + i * (colW + gap) + colW + gap / 2;
    const chip = npill(L, { kind: "lime", b: "×1.5", size: "T", x: cx - 66, y: 796, w: 132, dot: false });
    fly(chip, tr + i * .08, { dy: 300, r0: 12, dur: .55 });
  }
  sfx("04-pop", tr + .1, .14);
  tl.to(aas, { y: -20, duration: .35, ease: "power2.out", stagger: .07, yoyo: true, repeat: 1 }, at("every size feels related"));
  zoomOut(L, T[4]);
}

// ---------- 4 · weight ----------
function s4() {
  const L = layer(T[4] - .1, T[5]);
  PUSH.push([T[4] - .1, T[5], 1, 1.035]);
  const ti = title(L, ["STAND OUT", "WITH *weight.*"]);
  blurIn(ti, T[4] - .06);
  const go = at("Most fonts run") - .3;
  titleOut(ti, go - .3);
  const ws = [100, 200, 300, 400, 500, 600, 700, 800, 900], left = 150, colW = (W - 2 * left) / 9;
  const cells = ws.map((w, i) => el(L, `left:${left + i * colW}px;top:110px;width:${colW}px;text-align:center`,
    `<div class="a" style="font:${w} 230px/1 Inter;letter-spacing:-.04em;color:#c3c7cf">a</div><div class="n" style="margin-top:20px;font:600 32px/1 Inter;color:#9a9eaa">${w}</div>`));
  cells.forEach((c, i) => fly(c, go + i * .04, { dy: 500, r0: (i - 4) * 3, dur: .6 }));
  const track = el(L, `left:${left + colW / 2}px;top:490px;width:${colW * 8}px;height:12px;border-radius:6px;background:#d6d9df`);
  const fill = el(track, `left:0;top:0;bottom:0;width:0;border-radius:6px;background:${C.blue}`);
  const knob = el(track, `left:0;top:50%;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;background:${C.lime};box-shadow:0 0 0 7px ${C.ink},0 12px 24px -8px rgba(15,16,21,.5)`);
  tl.from(track, { scaleX: 0, transformOrigin: "0 50%", duration: .8, ease: "power3.inOut" }, go + .3);
  const p = { v: 0 }, pick = { on: 0 };
  tl.to(p, { v: 1, duration: 1.7, ease: "power2.inOut" }, at("a thin light") - .1);
  sfx("11-swipe", at("a thin light") + .4, .2);
  tl.set(pick, { on: 1 }, at("Use two weights") + .3);
  sfx("03-tick", at("Use two weights") + .35, .24);
  const not5 = at("not five:");
  hooks.push(t => {
    fill.style.width = p.v * 100 + "%"; knob.style.left = p.v * 100 + "%";
    const sel = Math.round(p.v * 8), started = t >= at("a thin light") - .1;
    cells.forEach((c, i) => { const on = pick.on ? (i === 3 || i === 6) : (started && i === sel);
      $(".a", c).style.color = on ? C.ink : "#c3c7cf"; $(".n", c).style.color = on ? C.blue : "#9a9eaa";
      c.style.opacity = pick.on && !on && t >= not5 ? Math.max(.25, 1 - (t - not5) / .4 * .75) : 1; });
  });
  const hc = at("a bold for headlines") - .15;
  const head = el(L, `left:160px;top:600px;width:780px;height:220px;padding:0 60px;display:flex;align-items:center;border-radius:60px;corner-shape:squircle;background:${C.ink};box-shadow:${SHADOW}`,
    `<div style="font:800 100px/1 Inter;letter-spacing:-.045em;color:#fff">Headline</div>`);
  const body = el(L, `left:980px;top:600px;width:780px;height:220px;padding:0 60px;display:flex;align-items:center;border-radius:60px;corner-shape:squircle;background:#fff;box-shadow:${SHADOW}`,
    `<div style="font:400 36px/1.4 Inter;letter-spacing:-.01em;color:#2b2d34">Body text for reading, set in a regular weight.</div>`);
  fly(head, hc, { dx: -1300, r0: -12, ry0: 30, dur: .65 });
  fly(body, at("a regular for reading") - .15, { dx: 1300, r0: 12, ry0: -30, dur: .65 });
  sfx("11-swipe", hc + .05, .14); sfx("11-swipe", at("a regular for reading") - .1, .14);
  wipe(T[5]);
}

// ---------- 5 · room to breathe ----------
function s5() {
  const L = layer(T[5], T[6] + .02);
  PUSH.push([T[5], T[6], 1, 1.035]);
  const ti = title(L, ["ROOM TO", "*breathe.*"]);
  settle(ti, T[5]);
  const go = at("Lines too close") - .2;
  titleOut(ti, go - .3);
  const doc = el(L, `left:160px;top:170px;width:1000px;height:650px;padding:64px;overflow:hidden;border-radius:60px;corner-shape:squircle;background:#fff;box-shadow:${SHADOW}`,
    `<p style="margin:0;font:400 39px/1.05 Inter;letter-spacing:-.01em;color:#2b2d34">Good typography is invisible. When the spacing is right, the reader never notices it; they simply keep reading. Lines that sit too close make the eye jump to the wrong row, and lines that run too long lose the reader on the way back to the start.</p>`);
  const meter = el(L, `left:1220px;top:170px;width:540px;height:650px;padding:56px;display:flex;flex-direction:column;border-radius:60px;corner-shape:squircle;background:${C.ink};box-shadow:${SHADOW}`,
    `<div class="big" style="font:400 210px/1 Anton;color:#fff">1.05</div><div class="lbl" style="margin-top:22px;font:600 34px/1.25 Inter;letter-spacing:-.015em;color:${C.grey}">line height</div><div class="st" style="position:relative;margin-top:auto;height:84px"></div>`);
  const st = $(".st", meter);
  const bad = npill(st, { kind: "purple", b: "Cramped", size: "S", g: "sqring", x: 0, y: 0, w: 330 });
  const good = npill(st, { kind: "blue", b: "Easy to read", size: "S", g: "check", x: 0, y: 0, w: 330 });
  bad.style.top = good.style.top = "0px";
  const pEl = $("p", doc), lh = { v: 1.05 };
  fly(doc, go, { dx: -1400, r0: -10, ry0: 30, dur: .7 });
  fly(meter, go + .12, { dx: 1200, r0: 10, ry0: -30, dur: .7 });
  sfx("11-swipe", go + .05, .14); sfx("11-swipe", go + .17, .14);
  const oh = at("one and a half times its size");
  tl.to(lh, { v: 1.5, duration: 1.3, ease: "power3.inOut" }, oh);
  sfx("06-soft-whoosh", oh + .4, .18);
  const ks = at("keep lines short"), sixty = at("Around sixty");
  tl.to(meter, { x: 700, rotation: 8, duration: .45, ease: "power3.in" }, ks - .5);
  tl.to(doc, { width: 1600, duration: 1.0, ease: "power3.inOut" }, ks - .1);
  tl.to(doc, { width: 1000, duration: .9, ease: "power3.inOut" }, sixty - .4);
  tl.fromTo(meter, { x: 700, rotation: 8 }, { x: 0, rotation: 0, duration: .7, ease: "expo.out", immediateRender: false }, sixty + .5);
  hooks.push(t => {
    pEl.style.lineHeight = lh.v.toFixed(3);
    const chars = t >= sixty, ok = chars || lh.v > 1.42;
    $(".big", meter).textContent = chars ? "65" : lh.v.toFixed(2);
    $(".lbl", meter).textContent = chars ? "characters per line" : "line height";
    bad.style.display = ok ? "none" : "flex"; good.style.display = ok ? "flex" : "none";
  });
  sfx("12-success", oh + 1.1, .2);
  zoomOut(L, T[6]);
}

// ---------- 6 · letter spacing ----------
function s6() {
  const L = layer(T[6] - .1, T[7]);
  PUSH.push([T[6] - .1, T[7], 1, 1.035]);
  const ti = title(L, ["MIND THE", "*gaps.*"]);
  blurIn(ti, T[6] - .06);
  const go = at("Small text reads") - .25;
  titleOut(ti, go - .3);
  const row = (top, h, kind, g, tag, css, txt) => {
    const r = el(L, `left:160px;right:160px;top:${top}px;height:${h}px;display:flex;align-items:center;gap:64px`);
    const tg = npill(r, { kind, b: tag, g, size: "S", x: 0, y: 0, w: 340 }); tg.style.position = "relative"; tg.style.left = tg.style.top = "auto"; tg.style.flex = "none";
    el(r, `position:relative;flex:1;min-width:0;white-space:nowrap;${css}`, txt, "t");
    return r;
  };
  const r1 = row(180, 150, "blue", "dot", "Small text +", `font:400 36px/1.3 Inter;color:#2b2d34`, "Captions and labels read more easily.");
  const r2 = row(370, 240, "ink", "sq", "Headlines −", `font:800 170px/1 Inter;color:${C.ink}`, "Headline");
  const r3 = row(650, 150, "lime", "tri", "All caps ++", `font:700 64px/1 Inter;color:${C.ink};text-transform:uppercase`, "Free delivery");
  [r1, r2, r3].forEach((r, i) => { fly(r, go + i * .1, { dx: -1500, r0: -6, dur: .7 }); sfx("11-swipe", go + i * .1 + .05, .1); });
  tl.fromTo($(".t", r1), { letterSpacing: "-0.01em" }, { letterSpacing: "0.05em", duration: 1, ease: "power2.inOut", immediateRender: true }, at("Small text reads") + .4);
  tl.fromTo($(".t", r2), { letterSpacing: "0.02em" }, { letterSpacing: "-0.05em", duration: 1, ease: "power2.inOut", immediateRender: true }, at("Big headlines look") + .3);
  tl.fromTo($(".t", r3), { letterSpacing: "0em" }, { letterSpacing: "0.16em", duration: 1, ease: "power2.inOut", immediateRender: true }, at("all capitals") + .3);
  [at("Small text reads"), at("Big headlines look"), at("all capitals")].forEach(t => sfx("02-line", t + .5, .16));
  wipe(T[7]);
}

// ---------- 7 · pairing ----------
function s7() {
  const L = layer(T[7], T[8] + .02);
  PUSH.push([T[7], T[8], 1, 1.035]);
  const ti = title(L, ["TWO FONTS", "*together.*"]);
  settle(ti, T[7]);
  const go = at("The easiest pairing") - .2;
  titleOut(ti, go - .3);
  const poster = el(L, `left:160px;top:160px;width:920px;height:660px;padding:74px 66px;border-radius:60px;corner-shape:squircle;background:#fff;box-shadow:${SHADOW}`);
  fly(poster, go, { dx: -1400, r0: -10, ry0: 30, dur: .7 });
  sfx("11-swipe", go + .05, .14);
  // first the two faces side by side, a rule between them on "contrast", then the poster is set
  const duo = el(poster, "left:0;top:0;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center");
  const gr = el(duo, "position:relative;display:flex;align-items:baseline;gap:90px");
  const lr = el(duo, "position:relative;display:flex;gap:90px;margin-top:24px");
  const a1 = el(gr, `position:relative;width:340px;text-align:center;font:400 270px/1 'Instrument Serif';color:${C.ink}`, "Aa");
  const a2 = el(gr, `position:relative;width:340px;text-align:center;font:600 236px/1 Inter;letter-spacing:-.045em;color:${C.ink}`, "Aa");
  const l1 = npill(lr, { kind: "white", b: "Serif", size: "T", x: 0, y: 0, w: 220, dot: false }), l2 = npill(lr, { kind: "ink", b: "Sans serif", size: "T", x: 0, y: 0, w: 220, dot: false });
  [l1, l2].forEach(e => { e.style.position = "relative"; e.style.left = e.style.top = "auto"; e.style.margin = "0 60px"; });
  const dv = el(duo, `left:50%;top:50%;width:6px;height:330px;margin:-165px 0 0 -3px;border-radius:3px;background:${C.blue}`);
  tl.from(dv, { scaleY: 0, duration: .5, ease: "power3.out" }, at("contrast:") - .1);
  const hd = at("a serif headline");
  tl.to(duo, { y: -50, opacity: 0, filter: "blur(16px)", duration: .4, ease: "power2.in" }, hd - .45);
  const h = el(poster, `position:static;font:400 150px/.92 'Instrument Serif';letter-spacing:-.01em;color:${C.ink}`, "Slow<br>mornings.");
  const b = el(poster, "position:static;margin-top:40px;width:660px;font:400 32px/1.5 Inter;color:#6b7078", "A small café on the corner, open from seven. Good coffee, fresh bread and a quiet seat by the window.");
  gsap.set([h, b], { opacity: 0 });
  tl.to(h, { opacity: 1, duration: .01 }, hd);
  tl.from(new SplitText(h, { type: "words,chars" }).chars, { y: 80, opacity: 0, filter: "blur(14px)", duration: .7, stagger: .03 }, hd);
  tl.to(b, { opacity: 1, duration: .6 }, at("sans serif body"));
  tl.from(b, { y: 30, duration: .6 }, at("sans serif body"));
  // right: two fonts at most. A third one tries to get in and is sent away
  const two = el(L, `left:1140px;top:160px;width:620px;height:124px;padding:0 44px 0 40px;display:flex;align-items:center;gap:28px;border-radius:62px;corner-shape:squircle;background:${C.ink};box-shadow:${SHADOW}`,
    `<b style="width:24px;height:24px;border-radius:50%;background:${C.lime}"></b><span style="font:700 50px/1 Inter;letter-spacing:-.03em;color:#fff">2 fonts at most</span>`);
  const s2t = at("Stick to two fonts");
  fly(two, s2t - .1, { dx: 1100, r0: 12, ry0: -30, dur: .6 });
  const third = npill(L, { kind: "purple", t: "Font 3", b: `<span style="font:600 46px/1 Caveat">Script too?</span>`, g: "tri", x: 1180, y: 320, w: 540 });
  fly(third, at("at most,") - .25, { dx: 1100, dy: -100, r0: 16, ry0: -35, dur: .5 });
  tl.to(third, { x: "+=14", duration: .06, yoyo: true, repeat: 5, ease: "none" }, at("at most,") + .3);
  flyOut(third, at("at most,") + .7, 900, 500, 30, .45);
  sfx("13-glitch", at("at most,") + .35, .12); sfx("05-whoosh", at("at most,") + .85, .14);
  const fam = el(L, `left:1140px;top:480px;width:620px;height:340px;padding:0 56px;display:flex;flex-direction:column;justify-content:center;border-radius:60px;corner-shape:squircle;background:#fff;box-shadow:${SHADOW}`,
    `<div style="display:flex;gap:30px;align-items:baseline;font-size:120px;letter-spacing:-.045em;color:${C.ink}"><span style="font-weight:800">Aa</span><span style="font-weight:400">Aa</span></div><div style="margin-top:20px;font:600 32px/1.3 Inter;letter-spacing:-.015em;color:#6b7078">One family, two weights.</div>`);
  fly(fam, at("use one family") - .15, { dx: 1100, r0: 12, ry0: -30, dur: .6 });
  sfx("11-swipe", s2t, .12); sfx("11-swipe", at("use one family") - .1, .12);
  const nf = at("That never fails");
  const ok = npill(L, { kind: "blue", b: "Never fails", g: "check", size: "S", x: 1140, y: 345, w: 360 });
  fly(ok, nf - .05, { dy: 260, r0: -10, dur: .6 });
  sfx("12-success", nf + .3, .22);
  zoomOut(L, T[8]);
}

// ---------- 8 · recap ----------
function s8() {
  const L = layer(T[8] - .1, T[9]);
  PUSH.push([T[8] - .1, T[9], 1, 1.035]);
  const hd = title(L, ["THE *recap.*"], { cy: 150, cap: 120 });
  blurIn(hd, T[8] - .06);
  const items = ["Know the lines", "Pick the right style", "Use a scale", "Two weights", "Room to breathe", "Two fonts, max"];
  const after = at("So: know");
  const cues = [at("know the lines,"), at("pick the right style,"), at("use a scale,"), at("two weights,", after), at("room to breathe,", after), at("no more than two fonts.")];
  const kinds = ["ink", "white", "blue", "purple", "lime", "ink"], pw = 760, gx = 40, x0 = (W - 2 * pw - gx) / 2;
  items.forEach((txt, i) => {
    const x = x0 + (i % 2) * (pw + gx), y = 290 + Math.floor(i / 2) * 170;
    const e = npill(L, { kind: kinds[i], t: "Step " + (i + 1), b: txt, g: "check", x, y, w: pw });
    fly(e, cues[i] - .12, { dx: i % 2 ? 1300 : -1300, dy: R(-200, 200), r0: i % 2 ? 14 : -14, ry0: i % 2 ? -35 : 35, dur: .6 });
    sfx("11-swipe", cues[i] - .08, .1); sfx("03-tick", cues[i] + .2, .2);
  });
  counter(L, 1560, 95, cues.map((t, i) => [t + .15, (i + 1) + "/6", i === 5]));
  wipe(T[9]);
}

// ---------- 9 · try it, stay drafty ----------
function s9() {
  const L = layer(T[9], ST + .02);
  PUSH.push([T[9], ST, 1, 1.04]);
  const fw = 1240, fh = Math.round((fw - 28) * 1080 / 1920) + 28;
  const frame = el(L, `left:${(W - fw) / 2}px;top:110px;width:${fw}px;height:${fh}px;padding:14px;background:#fff;border-radius:48px;corner-shape:squircle;overflow:hidden;box-shadow:0 3px 8px rgba(15,16,21,.10),0 60px 110px -50px rgba(15,16,21,.5)`,
    `<img src="assets/canvas-light.png" style="display:block;width:100%;height:100%;border-radius:34px;corner-shape:squircle">`);
  fly(frame, T[9] + .1, { dy: 900, r0: 9, ry0: 0, s0: .9, dur: .85 });
  sfx("11-swipe", T[9] + .15, .16);
  const free = el(L, `left:${(W + fw) / 2 - 190}px;top:66px;height:96px;padding:0 40px 0 34px;display:flex;align-items:center;gap:20px;border-radius:48px;corner-shape:squircle;background:${C.lime};box-shadow:${SHADOW}`,
    `<b style="width:20px;height:20px;border-radius:50%;background:${C.ink}"></b><span style="font:700 46px/1 Inter;letter-spacing:-.03em;color:${C.ink}">Free</span>`);
  fly(free, at("free Canvas") - .05, { dx: 700, dy: -300, r0: 20, r1: 4, dur: .55 });
  sfx("04-pop", at("free Canvas") + .25, .2);
  zoomOut(L, ST);
}
function s9b() {
  const L = layer(ST - .15, DURATION + 1);
  PUSH.push([ST - .15, DURATION, 1, 1.03]);
  const ti = title(L, ["STAY", "*drafty.*"], { cy: 410, cap: 230 });
  blurIn(ti, ST - .1);
  shapes(L, ST + .55, true);
  clearPill(L, "Drafty Labs", 760, ST + .8, 640);
  sfx("14-signature-sting", ST, .5);
}

// ---------- subtitles: a white pill that reshapes to each phrase; words rise in as they are spoken, key words set in the
// italic serif from the titles ----------
const KEY = /^(words|baseline|x-height|serifs?|sans|script|monospace|scale|weights?|breathe|cramped|short|capitals|contrast|canvas|drafty|professional)\b/i;
function subtitles() {
  const pill = el(stage, `left:50%;top:920px;height:88px;border-radius:44px;corner-shape:squircle;background:#fff;box-shadow:0 2px 4px rgba(15,16,21,.06),0 22px 44px -26px rgba(15,16,21,.4);overflow:hidden;z-index:10;transform:translateX(-50%)`, "", "pill");
  const row = el(pill, "left:38px;top:0;height:88px;white-space:nowrap;font:600 38px/88px Inter;letter-spacing:-.02em;color:" + C.ink);
  const PH = []; let cur = [];
  VW.forEach((w, i) => { cur.push(i); const len = cur.map(j => VW[j]).join(" ").length;
    if (/[.?!]$/.test(w) || (/[,:;]$/.test(w) && len > 38) || len > 50) { PH.push(cur); cur = []; } });
  if (cur.length) PH.push(cur);
  const span = j => KEY.test(VW[j]) ? `<span class="w" style="display:inline-block;font:italic 400 49px/1 'Instrument Serif';letter-spacing:0;color:${C.blue}">${VW[j]}</span>` : `<span class="w" style="display:inline-block">${VW[j]}</span>`;
  const probe = el(stage, `left:-9999px;top:0;white-space:nowrap;font:600 38px/88px Inter;letter-spacing:-.02em`);
  const data = PH.map(ix => { probe.innerHTML = ix.map(span).join(" "); return { ix, html: probe.innerHTML, start: VT[ix[0]], end: VT[ix[ix.length - 1]] + .45, w: Math.ceil(probe.getBoundingClientRect().width) + 76 }; });
  probe.remove();
  const SIGN = ST - .3;
  let shown = -1;
  hooks.push(t => {
    let k = -1; data.forEach((d, i) => { if (d.start <= t + .04) k = i; });
    const d = data[k];
    const fade = d ? cl((t - d.start + .04) / .2) : 0;
    const gone = !d ? 1 : t >= SIGN ? cl((t - SIGN) / .25) : t > d.end + 1.0 ? cl((t - d.end - 1.0) / .3) : 0;
    const prevGap = k > 0 && d.start - data[k - 1].end < 1.0;
    let away = 1;
    for (const [a0, a1] of MOVES) if (t > a0 - .12 && t < a1 + .12) away = Math.min(away, Math.max(0, Math.max((a0 - t) / .12, (t - a1) / .12)));
    pill.style.opacity = d ? (prevGap ? 1 : fade) * (1 - gone) * away : 0;
    if (!d) return;
    if (k !== shown) { shown = k; row.innerHTML = d.html; }
    const q = cl((t - d.start + .04) / .42), e = 1 - Math.pow(1 - q, 3);
    const w0 = prevGap ? data[k - 1].w : d.w, wc = w0 + (d.w - w0) * e;
    pill.style.width = wc + "px"; row.style.left = 38 + (wc - d.w) / 2 + "px";
    [...row.children].forEach((sp, n) => { const p = cl((t - VT[d.ix[n]] + .06) / .26);
      sp.style.opacity = p; sp.style.transform = `translateY(${(1 - p) * 26}px)`; sp.style.filter = p < 1 ? `blur(${(1 - p) * 5}px)` : "none"; });
  });
}

(async () => {
  await Promise.all(['400 100px Inter', '600 100px Inter', '800 100px Inter', '400 100px Anton', 'italic 400 100px "Instrument Serif"', '400 100px "Instrument Serif"', '600 100px Caveat', '500 100px "JetBrains Mono"']
    .map(f => document.fonts.load(f).catch(() => {})));
  await document.fonts.ready;
  dots(); s0(); s0b(); s1(); s2(); s3(); s3b(); s4(); s5(); s6(); s7(); s8(); s9(); s9b(); subtitles();
  await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
  tl.set({}, {}, DURATION);
  window.seek = t => { tl.seek(t, true); hooks.forEach(h => h(t)); };
  // windows the overlap check skips: transitions and the deliberate pile-ups
  const SKIP = MOVES.map(([a, b]) => [a - .1, b + .1]).concat([[at("So the way") - .1, PRO + .6], [at("Don't guess") - .1, SCALE + .6]]);
  Object.assign(window, { SFX, DURATION, FPS, SIZE: [W, H], PARAS, END_VOICE, SKIP });
  window.seek(0); window.ready = true;
  if (/render/.test(location.search)) return;
  const fit = () => { const k = Math.min(innerWidth / W, innerHeight / H); stage.style.transform = `scale(${k})`; stage.style.left = (innerWidth - W * k) / 2 + "px"; stage.style.top = (innerHeight - H * k) / 2 + "px"; };
  fit(); addEventListener("resize", fit);
  let t = +(new URLSearchParams(location.search).get("t") || 0), playing = true, last = performance.now();
  const audio = new Audio("typography-narration.mp3"); audio.currentTime = t; audio.play().catch(() => {});
  const loop = now => { if (playing) { t = Math.min(DURATION, t + (now - last) / 1000); window.seek(t); } last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  addEventListener("keydown", e => {
    if (e.code === "Space") { playing = !playing; playing ? audio.play() : audio.pause(); }
    if (e.key === "ArrowRight") t += 5; if (e.key === "ArrowLeft") t = Math.max(0, t - 5);
    audio.currentTime = t; window.seek(t);
  });
})();
