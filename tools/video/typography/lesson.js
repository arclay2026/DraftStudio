// Typography · one continuous shot. Ten scenes sit on a zigzag path in a long world, joined by drawn connectors; a blue
// dot carries the story along them and the camera follows it. Some objects transform into the next scene, the recap
// fills step by step, and burned-in subtitles ride in a "liquid pill". Every move lands on its word (words.js).
gsap.registerPlugin(SplitText);
const W = 1920, H = 1080, FPS = 30;
const POS = [[0, 0], [2300, 820], [4600, 0], [6900, 820], [9200, 0], [11500, 820], [13800, 0], [16100, 820], [18400, 0], [20700, 820]];
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out", duration: .8 } });
const SFX = [], hooks = [];
const sfx = (n, t, g = .3) => SFX.push({ n, t: +t.toFixed(3), g });

// ---------- the voice ----------
const VW = window.VO.words, VT = window.VO.times;
const norm = s => s.toLowerCase().replace(/[^a-z0-9'-]/g, "");
// the moment a phrase starts in the recording (first match at or after `after` seconds)
const at = (phrase, after = 0) => {
  const p = phrase.split(/\s+/).map(norm);
  for (let i = 0; i < VW.length; i++) {
    if (VT[i] < after) continue;
    if (p.every((x, k) => norm(VW[i + k] || "") === x)) return VT[i];
  }
  throw new Error("phrase not found: " + phrase);
};
const PARAS = [0, at("It starts"), at("Those same letters"), at("Once you've picked"), at("Size isn't"), at("Now give your words"),
  at("The space between"), at("Finally, putting"), at("So: know"), at("Try it in")];
const END_VOICE = 152.53, DURATION = 156.5;

// ---------- building blocks ----------
const world = $("#world");
const el = (parent, css = "", html = "", cls = "") => { const e = document.createElement("div"); if (cls) e.className = cls; e.style.cssText = (/position:/.test(css) ? "" : "position:absolute;") + css; e.innerHTML = html; parent.appendChild(e); return e; };
const scene = i => el(world, `left:${POS[i][0]}px;top:${POS[i][1]}px`, "", "sc");
const CHECK = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const RINGS = [];
const ring = (e, a, b = 1e9) => RINGS.push([e, a, b]);
hooks.push(t => RINGS.forEach(([e, a, b]) => e.classList.toggle("ring", t >= a && t < b)));
const pop = (e, t, d = .7) => tl.from(e, { y: 40, scale: .95, opacity: 0, duration: d }, t);

// ---------- the camera, the connectors and the dot ----------
const cam = { x: 0, y: 0 }, MOVES = [];
const NS = "http://www.w3.org/2000/svg";
let wires;
function camera() {
  wires = document.createElementNS(NS, "svg");
  wires.setAttribute("width", 23000); wires.setAttribute("height", 2000); wires.style.cssText = "position:absolute;left:0;top:0;overflow:visible";
  world.appendChild(wires);
  const dot = el(world, "left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:#0071e3;box-shadow:0 0 0 9px rgba(0,113,227,.16),0 0 26px 6px rgba(0,113,227,.4)");
  PARAS.forEach((t, i) => {
    if (!i) return;
    // from a quiet spot on the right of one scene to the left of the next (into the baseline itself for the letter scene)
    const [ax, ay] = [POS[i - 1][0] + 1850, POS[i - 1][1] + 540];
    const [bx, by] = i === 1 ? [POS[1][0] + 200, POS[1][1] + 720] : i === 8 ? [POS[8][0] + 70, POS[8][1] + 296] : [POS[i][0] + 70, POS[i][1] + 540];
    const mx = (ax + bx) / 2, path = document.createElementNS(NS, "path");
    path.setAttribute("d", `M${ax} ${ay} C${mx} ${ay}, ${mx} ${by}, ${bx} ${by}`);
    Object.entries({ fill: "none", stroke: i === 1 ? "#0071e3" : "#c9cdd5", "stroke-width": i === 1 ? 4 : 3.5, "stroke-linecap": "round" }).forEach(([k, v]) => path.setAttribute(k, v));
    wires.appendChild(path);
    const len = path.getTotalLength(); path.style.strokeDasharray = len;
    const m = { i, t0: t - .8, dur: 1.3, u: { v: 0 }, path, len };
    tl.fromTo(path, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.0, ease: "power2.inOut", immediateRender: true }, m.t0 - .15);
    tl.to(m.u, { v: 1, duration: m.dur, ease: "power2.inOut" }, m.t0);
    MOVES.push(m);
    sfx("05-whoosh", t - .2, .22);
  });
  hooks.push(t => {
    let mv = null, idx = 0;
    for (const m of MOVES) { if (t >= m.t0) { mv = m; idx = m.i; } }
    if (!mv) { cam.x = 0; cam.y = 0; } else {
      const u = mv.u.v, A = POS[idx - 1], B = POS[idx];
      cam.x = A[0] + (B[0] - A[0]) * u; cam.y = A[1] + (B[1] - A[1]) * u;
    }
    world.style.transform = `translate3d(${-cam.x}px,${-cam.y}px,0)`;
    // the dot rides the connector while the camera moves, popping out at one end and slipping into the other
    const on = mv && t < mv.t0 + mv.dur + .05;
    if (on) {
      const u = mv.u.v, pt = mv.path.getPointAtLength(u * mv.len), sc = Math.min(1, u * 8, (1 - u) * 8);
      dot.style.transform = `translate(${pt.x}px,${pt.y}px) scale(${Math.max(0, sc)})`;
    } else dot.style.transform = "scale(0)";
  });
}

// ---------- shared-element morph: an element of one scene becomes the card of the next ----------
// `to` keeps its own final geometry; it starts from `from`'s rectangle (in to's scene coordinates) and grows into place
// while its contents fade in; `from` disappears the moment the morph starts
function morph(from, fi, to, ti, t, dur, rad0, rad1, inner) {
  const f = { l: parseFloat(from.style.left), tp: parseFloat(from.style.top), w: parseFloat(from.style.width), h: parseFloat(from.style.height) };
  const T = { l: parseFloat(to.style.left), tp: parseFloat(to.style.top), w: parseFloat(to.style.width), h: parseFloat(to.style.height) };
  const g = { l: f.l, tp: f.tp, w: f.w, h: f.h, r: rad0, c: 0 };   // screen coordinates (camera at fi at the start, at ti at the end)
  const show = { v: 0 };
  tl.set(show, { v: 1 }, t);
  tl.to(g, { l: T.l, tp: T.tp, w: T.w, h: T.h, r: rad1, duration: dur, ease: "expo.inOut" }, t);
  tl.to(g, { c: 1, duration: .45, ease: "power2.out" }, t + dur - .35);
  hooks.push(tt => {
    const before = tt < t;
    from.style.visibility = before ? "" : "hidden";
    to.style.visibility = before ? "hidden" : "";
    // while travelling it follows the camera; once it lands it belongs to its scene again
    const done = tt >= t + dur;
    to.style.left = (done ? T.l : g.l + cam.x - POS[ti][0]) + "px"; to.style.top = (done ? T.tp : g.tp + cam.y - POS[ti][1]) + "px"; to.style.width = g.w + "px"; to.style.height = g.h + "px"; to.style.borderRadius = g.r + "px";
    inner.forEach(e => (e.style.opacity = g.c));
  });
}

// ---------- 0 · words are everywhere ----------
function s0() {
  const s = scene(0);
  // real work: the magazine cover, the business card, the logo sign and a website built for a client
  const R = [["../../../previews/magazine-cover-mockup.jpg", 1600 / 2285], ["../../../previews/business-card-mockup.jpg", 1600 / 2339],
    ["assets/webgraphs-top.png", 1200 / 1560], ["../../../previews/logo-sign-mockup.jpg", 1600 / 2215]];
  const hgt = 480, gap = 40, wds = R.map(r => Math.round(hgt * r[1])), total = wds.reduce((a, b) => a + b, 0) + gap * 3;
  let xx = (W - total) / 2;
  const words = ["Posters,", "menus,", "websites,", "logos."];
  const els = R.map(([src], i) => { const e = el(s, `left:${xx}px;top:290px;width:${wds[i]}px;height:${hgt}px;overflow:hidden;border-radius:40px`, `<img src="${src}" style="display:block;width:100%;height:100%">`, "card"); xx += wds[i] + gap; return e; });
  els.forEach((e, i) => { const t = at(words[i]); pop(e, t - .1); sfx("01-tap", t, .3); });
  // the four make way for the subject of the lesson
  const go = at("Let's make yours");
  // they gather into the middle and the title grows out of the same spot
  els.forEach((e, i) => { const cx = parseFloat(e.style.left) + parseFloat(e.style.width) / 2; tl.to(e, { x: W / 2 - cx, y: -20, scale: .2, opacity: 0, duration: .6, ease: "power3.in" }, go - .75 + i * .04); });
  const title = el(s, "left:0;right:0;top:330px;text-align:center;font:600 250px/1 Inter;letter-spacing:-.055em", "Typography");
  tl.from(new SplitText(title, { type: "chars" }).chars, { y: 130, opacity: 0, filter: "blur(14px)", duration: 1, stagger: .035 }, go - .2);
  const sub = el(s, "left:0;right:0;top:640px;text-align:center;font:400 40px/1 Inter;color:#7d818c;letter-spacing:-.02em", "Design Basics · Drafty Labs");
  tl.from(sub, { y: 24, opacity: 0, duration: .8 }, go + .4);
  sfx("08-shimmer", go + .2, .22);
}

// ---------- 1 · the lines every letter sits on ----------
function s1() {
  const s = scene(1), base = 720, left = 250, size = 450;
  const word = el(s, `left:${left}px;top:0;font:400 ${size}px/1 Inter;letter-spacing:-.03em;white-space:nowrap`, "Hxgf");
  // measure the real font so the lines sit exactly on the letters
  const c = document.createElement("canvas").getContext("2d"); c.font = `400 ${size}px Inter`;
  const fm = c.measureText("Hxgf"), m = ch => c.measureText(ch);
  word.style.top = base - ((size - (fm.fontBoundingBoxAscent + fm.fontBoundingBoxDescent)) / 2 + fm.fontBoundingBoxAscent) + "px";
  const lines = [
    ["asc", "Ascender", base - m("f").actualBoundingBoxAscent], ["cap", "Cap height", base - m("H").actualBoundingBoxAscent],
    ["x", "x-height", base - m("x").actualBoundingBoxAscent], ["base", "Baseline", base], ["desc", "Descender", base + m("g").actualBoundingBoxDescent],
  ];
  const x0 = 200, x1 = 200 + Math.ceil(fm.width) + 100, lx = x1 + 70;
  // labels never closer than 46 px apart; a leader joins a label that had to move to its line
  const ly = lines.map(l => l[2]);
  for (let k = 1; k < ly.length; k++) if (ly[k] - ly[k - 1] < 46) ly[k] = ly[k - 1] + 46;
  for (let k = ly.length - 2; k >= 0; k--) if (ly[k + 1] - ly[k] < 46) ly[k] = ly[k + 1] - 46;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", W); svg.setAttribute("height", H); svg.style.cssText = "position:absolute;left:0;top:0;overflow:visible";
  s.appendChild(svg);
  const parts = {};
  lines.forEach(([k, name, y], i) => {
    const blue = k === "base";
    const ln = document.createElementNS(svg.namespaceURI, "line");
    Object.entries({ x1: x0, x2: x1, y1: y, y2: y, stroke: blue ? "#0071e3" : "#c3c7cf", "stroke-width": blue ? 4 : 2.5, "stroke-linecap": "round" }).forEach(([a, v]) => ln.setAttribute(a, v));
    svg.appendChild(ln);
    const lead = document.createElementNS(svg.namespaceURI, "path");
    lead.setAttribute("d", `M${x1 + 10} ${y} L${lx - 12} ${ly[i]}`); lead.setAttribute("fill", "none"); lead.setAttribute("stroke", "#c3c7cf"); lead.setAttribute("stroke-width", 2);
    svg.appendChild(lead);
    const lab = el(s, `left:${lx}px;top:${ly[i]}px;transform:translateY(-50%);font:500 34px/1 Inter;letter-spacing:-.015em;white-space:nowrap;color:${blue ? "#0071e3" : "#7d818c"}`, name);
    parts[k] = [ln, lead, lab];
    gsap.set(ln, { attr: { x2: x0 } }); gsap.set([lead, lab], { opacity: 0 });
  });
  window.__anat = { word, lines, ly, x0, x1, lx };
  const a = PARAS[1];
  tl.from(new SplitText(word, { type: "chars" }).chars, { y: 90, opacity: 0, duration: .9, stagger: .06 }, a - .1);
  const draw = (k, t) => {
    const [ln, lead, lab] = parts[k];
    tl.to(ln, { attr: { x2: x1 }, duration: .7, ease: "power3.inOut" }, t);
    tl.to([lead, lab], { opacity: 1, duration: .4 }, t + .35);
    tl.from(lab, { x: -20, duration: .5, ease: "power3.out" }, t + .35);
    sfx("02-line", t + .1, .2);
  };
  draw("base", at("called the baseline") + .4);
  draw("x", at("is the x-height"));
  draw("cap", at("reach the cap height"));
  draw("asc", at("rise above it"));
  draw("desc", at("drop below the baseline"));
  // "line type up perfectly": every guide flashes blue for a beat
  const t = at("line type up perfectly");
  tl.to(Object.values(parts).map(p => p[0]), { attr: { stroke: "#0071e3" }, duration: .3, yoyo: true, repeat: 1, repeatDelay: .5 }, t);
}

// ---------- 2 · styles ----------
function s2() {
  const s = scene(2);
  const K = [["Serif", "Small feet. Classic and trusted.", "font-family:'Playfair Display';font-weight:500"], ["Sans serif", "No feet. Clean and modern.", "font-family:Inter;font-weight:500;letter-spacing:-.04em"],
    ["Script", "Like handwriting. Use sparingly.", "font-family:Caveat;font-weight:600"], ["Monospace", "Every letter the same width.", "font-family:'JetBrains Mono';font-weight:500;font-size:190px"]];
  const cards = K.map(([n, d, f], i) => el(s, `left:${160 + i * 420}px;top:250px;width:380px;height:520px;padding:48px 44px;display:flex;flex-direction:column;justify-content:space-between`,
    `<div style="font-size:220px;line-height:1;${f}">Ag</div><div><div style="font:600 42px/1 Inter;letter-spacing:-.03em">${n}</div><div style="margin-top:14px;font:400 27px/1.35 Inter;color:#7d818c;text-wrap:balance">${d}</div></div>`, "card"));
  const a = PARAS[2];
  cards.forEach((c, i) => pop(c, a - .2 + i * .08));
  const cues = [at("Serif fonts have"), at("Sans serif means"), at("Script fonts look"), at("in monospace")];
  cues.forEach((t, i) => {
    tl.to(cards[i], { y: -18, duration: .5, ease: "power3.out" }, t);
    ring(cards[i], t, i < 3 ? cues[i + 1] : 1e9);
    sfx("01-tap", t + .05, .25);
    if (i < 3) tl.to(cards[i], { y: 0, duration: .5 }, cues[i + 1]);
  });
}

// ---------- 3 · a type scale ----------
function s3() {
  const s = scene(3), sizes = [12, 16, 20, 28, 40, 56], colW = 270, gap = 24, left = (W - (sizes.length * colW + (sizes.length - 1) * gap)) / 2;
  const cols = sizes.map((z, i) => el(s, `left:${left + i * (colW + gap)}px;top:-20px;width:${colW}px;height:660px;display:flex;flex-direction:column;justify-content:flex-end`,
    `<div class="aa" style="font:600 ${z * 3.55}px/.9 Inter;letter-spacing:-.04em;transform-origin:0 100%">Aa</div><div class="px" style="margin-top:26px;font:500 30px/1 'JetBrains Mono';color:#7d818c">${z}</div><i class="bar" style="display:block;margin-top:18px;height:10px;border-radius:5px;background:#d9dce2"></i>`));
  const a = PARAS[3];
  const mess = [2.1, .7, 1.6, .55, 1.25, .62];
  tl.from(cols.map(c => $(".bar", c)), { scaleX: 0, transformOrigin: "0 50%", duration: .6, ease: "power3.out", stagger: .07 }, a + .35);
  tl.fromTo(cols.map(c => $(".aa", c)), { scale: i => mess[i], opacity: 0, y: 40, rotation: i => (i % 2 ? 4 : -4) }, { opacity: .35, y: 0, duration: .6, ease: "back.out(1.6)", stagger: .07, immediateRender: true }, at("the next question", a) - .1);
  gsap.set(cols.map(c => $(".px", c)), { opacity: 0 });
  ["twelve,", "sixteen,", "twenty,", "twenty-eight,", "forty,", "fifty-six."].forEach((w, i) => {
    const t = at(w, a);
    tl.to($(".aa", cols[i]), { scale: 1, rotation: 0, opacity: 1, duration: .55, ease: "back.out(1.7)" }, t);
    tl.to($(".px", cols[i]), { opacity: 1, duration: .3 }, t);
    tl.to($(".bar", cols[i]), { backgroundColor: "#0071e3", duration: .3 }, t);
    sfx("03-tick", t + .05, .16);
  });
  // ×1.5 between neighbours
  const tr = at("one and a half times");
  for (let i = 0; i < sizes.length - 1; i++) {
    const chip = el(s, `left:${left + i * (colW + gap) + colW + gap / 2 - 50}px;top:688px;width:100px;height:50px;border-radius:18px;corner-shape:squircle;background:#e3edfc;color:#0071e3;display:grid;place-items:center;font:600 24px/1 Inter`, "×1.5");
    tl.from(chip, { y: 16, opacity: 0, duration: .5, ease: "back.out(2)" }, tr + i * .07);
  }
  tl.to(cols.map(c => $(".aa", c)), { y: -16, duration: .35, ease: "power2.out", stagger: .07, yoyo: true, repeat: 1 }, at("every size feels related"));
}

// ---------- 4 · weight ----------
function s4() {
  const s = scene(4), ws = [100, 200, 300, 400, 500, 600, 700, 800, 900], left = 160, colW = (W - 2 * left) / 9;
  const cells = ws.map((w, i) => el(s, `left:${left + i * colW}px;top:190px;width:${colW}px;text-align:center`,
    `<div class="a" style="font:${w} 220px/1 Inter;letter-spacing:-.04em;color:#c3c7cf">a</div><div class="n" style="margin-top:22px;font:500 30px/1 Inter;color:#9a9eaa">${w}</div>`));
  const track = el(s, `left:${left + colW / 2}px;top:575px;width:${colW * 8}px;height:10px;border-radius:5px;background:#d9dce2`);
  const fill = el(track, "position:absolute;left:0;top:0;bottom:0;width:0;border-radius:5px;background:#0071e3");
  const knob = el(track, "position:absolute;left:0;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px #0071e3,0 10px 20px -6px rgba(0,60,140,.5)");
  const a = PARAS[4];
  tl.from(cells, { y: 50, opacity: 0, duration: .7, stagger: .04 }, a - .2);
  tl.from(track, { scaleX: 0, transformOrigin: "0 50%", duration: .8, ease: "power3.inOut" }, a + .1);
  const p = { v: 0 }, pick = { on: 0 };
  tl.to(p, { v: 1, duration: 1.6, ease: "power2.inOut" }, at("to a heavy black") - .3);
  sfx("11-swipe", at("to a heavy black"), .2);
  tl.set(pick, { on: 1 }, at("Use two weights"));
  sfx("03-tick", at("Use two weights") + .1, .25);
  hooks.push(t => {
    fill.style.width = p.v * 100 + "%"; knob.style.left = p.v * 100 + "%";
    const sel = Math.round(p.v * 8), started = t >= at("from a thin light");
    cells.forEach((c, i) => { const on = pick.on ? (i === 3 || i === 6) : (started && i === sel);
      $(".a", c).style.color = on ? "#15161a" : "#c3c7cf"; $(".n", c).style.color = on ? "#0071e3" : "#9a9eaa"; $(".n", c).style.fontWeight = on ? 600 : 500; });
  });
  const row = el(s, "left:360px;top:665px;width:1200px;height:170px;padding:0 64px;display:flex;align-items:center;justify-content:space-between",
    `<div style="font:700 72px/1 Inter;letter-spacing:-.04em">Headline</div><div style="font:400 32px/1.4 Inter;color:#3a3d46;width:440px">Body text for reading, set in a regular weight.</div>`, "card");
  pop(row, at("a bold for headlines") - .1);
  window.__row = row;
}

// ---------- 5 · room to breathe ----------
function s5() {
  const s = scene(5);
  const doc = el(s, "left:160px;top:230px;width:1000px;height:620px;padding:64px;overflow:hidden",
    `<p style="font:400 39px/1.05 Inter;color:#3a3d46">Good typography is invisible. When the spacing is right, the reader never notices it; they simply keep reading. Lines that sit too close make the eye jump to the wrong row, and lines that run too long lose the reader on the way back to the start.</p>`, "card");
  const meter = el(s, "left:1220px;top:230px;width:540px;height:620px;padding:60px;display:flex;flex-direction:column",
    `<div style="font:200 190px/1 Inter;letter-spacing:-.06em" class="big">1.05</div><div class="lbl" style="margin-top:20px;font:500 34px/1.3 Inter;color:#7d818c">line height</div><div class="ok" style="margin-top:auto;align-self:flex-start;padding:16px 28px;border-radius:24px;corner-shape:squircle;font:600 30px/1 Inter;background:#e9ebef;color:#7d818c">Cramped</div>`, "card");
  const a = PARAS[5], pEl = $("p", doc), lh = { v: 1.05 };
  morph(window.__row, 4, doc, 5, a - .8, 1.3, 52, 52, [pEl]);
  pop(meter, a + .35);
  tl.to(lh, { v: 1.5, duration: 1.3, ease: "power3.inOut" }, at("one and a half times its size"));
  sfx("06-soft-whoosh", at("one and a half times its size") + .4, .2);
  const ks = at("keep lines short"), sixty = at("Around sixty");
  // the meter leaves before the paragraph grows into its space, and returns only once it has shrunk back
  tl.to(meter, { x: 120, opacity: 0, duration: .4, ease: "power2.in" }, ks - .5);
  tl.to(doc, { width: 1600, duration: 1.0, ease: "power3.inOut" }, ks - .1);
  tl.to(doc, { width: 1000, duration: .9, ease: "power3.inOut" }, sixty - .4);
  tl.fromTo(meter, { x: 120, opacity: 0 }, { x: 0, opacity: 1, duration: .7, ease: "power3.out", immediateRender: false }, sixty + .5);
  hooks.push(t => {
    pEl.style.lineHeight = lh.v.toFixed(3);
    const chars = t >= sixty, good = chars || lh.v > 1.42;
    $(".big", meter).textContent = chars ? "65" : lh.v.toFixed(2);
    $(".lbl", meter).textContent = chars ? "characters per line" : "line height";
    const ok = $(".ok", meter); ok.textContent = good ? "Easy to read" : "Cramped";
    ok.style.background = good ? "#0071e3" : "#e9ebef"; ok.style.color = good ? "#fff" : "#7d818c";
  });
}

// ---------- 6 · letter spacing ----------
function s6() {
  const s = scene(6);
  const row = (top, tag, sub, css, txt) => el(s, `left:160px;right:160px;top:${top}px;height:${top === 410 ? 220 : 150}px;display:flex;align-items:center;gap:60px`,
    `<div style="flex:none;width:320px;font:500 30px/1.3 Inter;color:#7d818c"><div style="color:#0071e3">${tag}</div>${sub}</div><div class="t" style="flex:1;min-width:0;white-space:nowrap;${css}">${txt}</div>`);
  const r1 = row(220, "Small text", "a little extra space", "font:400 32px/1.3 Inter;color:#3a3d46", "Captions and labels read more easily.");
  const r2 = row(410, "Big headlines", "a little less", "font:700 160px/1 Inter;color:#15161a", "Headline");
  const r3 = row(690, "All capitals", "always a little more", "font:600 58px/1 Inter;color:#15161a;text-transform:uppercase", "Free delivery");
  const a = PARAS[6];
  [r1, r2, r3].forEach((r, i) => tl.from(r, { x: -50, opacity: 0, duration: .8 }, a - .2 + i * .1));
  tl.fromTo($(".t", r1), { letterSpacing: "-0.01em" }, { letterSpacing: "0.04em", duration: 1, ease: "power2.inOut", immediateRender: true }, at("Small text reads") + .4);
  tl.fromTo($(".t", r2), { letterSpacing: "0.02em" }, { letterSpacing: "-0.05em", duration: 1, ease: "power2.inOut", immediateRender: true }, at("Big headlines look") + .3);
  tl.fromTo($(".t", r3), { letterSpacing: "0em" }, { letterSpacing: "0.14em", duration: 1, ease: "power2.inOut", immediateRender: true }, at("all capitals") + .3);
  [at("Small text reads"), at("Big headlines look"), at("all capitals")].forEach(t => sfx("02-line", t + .5, .16));
}

// ---------- 7 · pairing ----------
function s7() {
  const s = scene(7);
  const poster = el(s, "left:160px;top:230px;width:900px;height:620px;padding:70px 64px", "", "card");
  const h = el(poster, "position:static;font:700 124px/.95 'Playfair Display';letter-spacing:-.015em", "Slow<br>mornings.");
  const b = el(poster, "position:static;margin-top:40px;width:640px;font:400 32px/1.5 Inter;color:#7d818c", "A small café on the corner, open from seven. Good coffee, fresh bread and a quiet seat by the window.");
  const r1 = el(s, "left:1120px;top:230px;width:640px;height:298px;padding:0 56px;display:flex;flex-direction:column;justify-content:center",
    `<div style="font:600 48px/1 Inter;letter-spacing:-.035em">Two fonts at most</div><div style="margin-top:16px;font:400 28px/1.35 Inter;color:#7d818c">More than two starts to look messy.</div>`, "card");
  const r2 = el(s, "left:1120px;top:552px;width:640px;height:298px;padding:0 56px;display:flex;flex-direction:column;justify-content:center",
    `<div style="display:flex;gap:28px;align-items:baseline;font-size:84px;letter-spacing:-.04em"><span style="font-weight:700">Aa</span><span style="font-weight:400">Aa</span></div><div style="margin-top:16px;font:400 28px/1.35 Inter;color:#7d818c">One family, two weights.</div>`, "card");
  const a = PARAS[7];
  pop(poster, a - .2);
  // before the poster is set: a serif Aa on "two", a sans Aa on "fonts", a divider on "contrast", then both lift away for the headline
  // glyphs share one baseline row, labels share one row below, the divider sits on the centre line
  const duo = el(poster, "left:0;top:0;width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center");
  const gr = el(duo, "position:relative;display:flex;align-items:baseline;gap:84px");
  const lr = el(duo, "position:relative;display:flex;gap:84px;margin-top:22px;font:500 30px/1 Inter;color:#7d818c");
  const a1 = el(gr, "position:relative;width:340px;text-align:center;font:700 230px/1 'Playfair Display'", "Aa");
  const a2 = el(gr, "position:relative;width:340px;text-align:center;font:500 230px/1 Inter;letter-spacing:-.04em", "Aa");
  const l1 = el(lr, "position:relative;width:340px;text-align:center", "Serif"), l2 = el(lr, "position:relative;width:340px;text-align:center", "Sans serif");
  const dv = el(duo, "left:50%;top:50%;width:4px;height:300px;margin:-150px 0 0 -2px;border-radius:2px;background:#0071e3");
  const g1 = [a1, l1], g2 = [a2, l2];
  tl.from(g1, { y: 50, opacity: 0, duration: .55, ease: "back.out(1.7)" }, at("two", a) - .1);
  tl.from(g2, { y: 50, opacity: 0, duration: .55, ease: "back.out(1.7)" }, at("fonts", a) - .1);
  sfx("01-tap", at("two", a), .2); sfx("01-tap", at("fonts", a), .2);
  tl.from(dv, { scaleY: 0, duration: .5, ease: "power3.out" }, at("contrast:", a) - .1);
  tl.to(duo, { y: -40, opacity: 0, duration: .4, ease: "power2.in" }, at("a serif headline") - .45);
  gsap.set([h, b], { opacity: 0 });
  tl.to(h, { opacity: 1, duration: .01 }, at("a serif headline"));
  tl.from(new SplitText(h, { type: "words,chars" }).chars, { y: 60, opacity: 0, duration: .7, stagger: .03 }, at("a serif headline"));
  tl.to(b, { opacity: 1, duration: .6 }, at("sans serif body"));
  tl.from(b, { y: 24, duration: .6 }, at("sans serif body"));
  pop(r1, at("Stick to two fonts")); pop(r2, at("use one family"));
  sfx("01-tap", at("Stick to two fonts") + .05, .25); sfx("01-tap", at("use one family") + .05, .25);
  ring(r2, at("That never fails"));
  sfx("12-success", at("That never fails") + .2, .2);
}

// ---------- 8 · recap: six steps on a snake path; each fills and ticks as it is named, a dot runs between them ----------
function s8() {
  const s = scene(8);
  const items = ["Know the lines", "Pick the right style", "Use a scale", "Two weights", "Room to breathe", "Two fonts, max"];
  const after = at("So: know");
  const cues = [at("know the lines,"), at("pick the right style,"), at("use a scale,"), at("two weights,", after), at("room to breathe,", after), at("no more than two fonts.")];
  const P = [[120, 230], [690, 230], [1260, 230], [120, 530], [690, 530], [1260, 530]], cw = 540, ch = 132;
  const svg = document.createElementNS(NS, "svg"); svg.setAttribute("width", W); svg.setAttribute("height", H); svg.style.cssText = "position:absolute;left:0;top:0;overflow:visible";
  s.appendChild(svg);
  const segs = [];
  for (let i = 0; i < 5; i++) {
    const [x0, y0] = P[i], [x1, y1] = P[i + 1];
    let d;
    if (y0 === y1) d = `M${x0 + cw + 22} ${y0 + ch / 2} L${x1 - 22} ${y1 + ch / 2}`;
    else {
      // end of the first row back to the start of the second, through the gap between rows, like a carriage return
      const sx = x0 + cw + 22, a = y0 + ch / 2, mid = (y0 + ch + y1) / 2, b2 = y1 + ch / 2, ex = x1 - 22, r = 60;
      d = `M${sx} ${a} C${sx + r} ${a}, ${sx + r} ${mid}, ${sx} ${mid} L${ex} ${mid} C${ex - r} ${mid}, ${ex - r} ${b2}, ${ex} ${b2}`;
    }
    const p = document.createElementNS(NS, "path"); p.setAttribute("d", d);
    Object.entries({ fill: "none", stroke: "#c9cdd5", "stroke-width": 3.5, "stroke-linecap": "round" }).forEach(([k, v]) => p.setAttribute(k, v));
    svg.appendChild(p); const L = p.getTotalLength(); p.style.strokeDasharray = L; segs.push([p, L]);
    tl.fromTo(p, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: .5, ease: "power2.inOut", immediateRender: true }, PARAS[8] + .1 + i * .08);
  }
  const chips = items.map((txt, i) => el(s, `left:${P[i][0]}px;top:${P[i][1]}px;width:${cw}px;height:${ch}px;padding:0 34px;display:flex;align-items:center;gap:24px;overflow:hidden;font:600 36px/1 Inter;letter-spacing:-.025em;white-space:nowrap;border-radius:36px`,
    `<i class="fill" style="position:absolute;inset:0;background:#2b2d34;transform:scaleX(0);transform-origin:0 50%"></i><i class="tile" style="position:relative;flex:none;width:66px;height:66px;border-radius:22px;corner-shape:squircle;background:#eef0f4"><b class="ok" style="position:absolute;inset:0;display:grid;place-items:center;transform:scale(0)">${CHECK}</b></i><span class="lb" style="position:relative">${txt}</span>`, "card"));
  chips.forEach((c, i) => pop(c, PARAS[8] - .3 + i * .07, .6));
  const dot = el(s, "left:0;top:0;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;background:#0071e3;box-shadow:0 0 0 7px rgba(0,113,227,.16),0 0 20px 4px rgba(0,113,227,.4)");
  s.insertBefore(dot, s.firstChild);
  const runs = [];
  chips.forEach((c, i) => {
    const t = cues[i];
    tl.to($(".fill", c), { scaleX: 1, duration: .38, ease: "power3.out" }, t);
    tl.to($(".lb", c), { color: "#ffffff", duration: .2 }, t + .08);
    tl.to($(".tile", c), { backgroundColor: "#0071e3", duration: .25 }, t + .05);
    tl.to($(".ok", c), { scale: 1, duration: .4, ease: "back.out(2.6)" }, t + .16);
    sfx("03-tick", t + .1, .22);
    if (i < 5) { const r = { v: 0 }; tl.to(r, { v: 1, duration: Math.min(.6, cues[i + 1] - t - .1), ease: "power2.inOut" }, t + .05); runs.push([r, t + .05, cues[i + 1]]); }
  });
  hooks.push(tt => {
    let k = -1; runs.forEach((r, i) => { if (tt >= r[1] && tt < r[2] + .02) k = i; });
    if (k < 0) { dot.style.transform = "scale(0)"; return; }
    const [p, L] = segs[k], u = runs[k][0].v, pt = p.getPointAtLength(u * L), sc = Math.min(1, u * 6, (1 - u) * 6);
    dot.style.transform = `translate(${pt.x}px,${pt.y}px) scale(${Math.max(0, sc)})`;
  });
  window.__last = chips[5];
}

// ---------- 9 · try it, stay drafty ----------
function s9() {
  const s = scene(9), fw = 1300, fh = Math.round((fw - 28) * 1080 / 1920) + 28;
  const frame = el(s, `left:${(W - fw) / 2}px;top:70px;width:${fw}px;height:${fh}px;padding:14px;background:#fff;border-radius:48px;overflow:hidden;box-shadow:0 2px 4px rgba(20,24,40,.08),0 60px 110px -50px rgba(20,24,40,.5)`,
    `<img src="assets/canvas-light.png" style="display:block;width:100%;height:100%;border-radius:34px;corner-shape:squircle">`, "card");
  const a = PARAS[9];
  morph(window.__last, 8, frame, 9, a - .8, 1.35, 36, 48, [$("img", frame)]);
  const cap = { remove() {} };
  const st = at("Stay drafty.");
  tl.to(frame, { y: -60, opacity: 0, duration: .55, ease: "power2.in" }, st - .45);
  const mk = el(s, "left:50%;top:300px;width:170px;height:170px;margin-left:-85px", `<svg viewBox="55 55 890 890" width="170" height="170" fill="#15161a">${window.MARK}</svg>`);
  const sig = el(s, "left:0;right:0;top:530px;text-align:center;font:600 190px/1 Inter;letter-spacing:-.055em", "Stay drafty.");
  tl.from(mk, { scale: .3, rotation: -120, opacity: 0, duration: 1, ease: "back.out(1.6)", transformOrigin: "50% 50%" }, st - .05);
  tl.from(sig, { scale: 1.25, opacity: 0, filter: "blur(16px)", duration: .7, ease: "power4.out" }, st + .05);
  sfx("14-signature-sting", st, .55);
}

// ---------- subtitles: a white squircle pill that reshapes to each phrase; words rise in as they are spoken ----------
const KEY = /^(baseline|x-height|serif|sans|script|monospace|scale|weight|two|cramped|short|capitals|contrast|canvas|drafty)/i;
function subtitles() {
  const stage = $("#stage");
  const pill = el(stage, "left:50%;top:920px;height:88px;border-radius:44px;background:#fff;box-shadow:0 2px 4px rgba(20,24,40,.06),0 22px 44px -26px rgba(20,24,40,.4);overflow:hidden;z-index:10;transform:translateX(-50%)", "", "pill");
  pill.style.cornerShape = "squircle";
  const row = el(pill, "left:0;top:0;height:88px;display:flex;align-items:center;white-space:nowrap;font:600 38px/1 Inter;letter-spacing:-.02em;color:#15161a");
  // phrases: sentences, broken at a comma or colon once they pass ~38 characters, never longer than ~50
  const PH = []; let cur = [];
  VW.forEach((w, i) => { cur.push(i); const len = cur.map(j => VW[j]).join(" ").length;
    if (/[.?!]$/.test(w) || (/[,:;]$/.test(w) && len > 38) || len > 50) { PH.push(cur); cur = []; } });
  if (cur.length) PH.push(cur);
  const meas = el(stage, "left:-9999px;top:0;white-space:nowrap;font:600 38px/1 Inter;letter-spacing:-.02em");
  const data = PH.map(ix => { meas.innerHTML = ix.map(j => `<span>${VW[j]}</span>`).join(" "); const spans = [...meas.children];
    const x0 = meas.getBoundingClientRect().left; return { ix, start: VT[ix[0]], end: VT[ix[ix.length - 1]] + .45, w: Math.ceil(meas.getBoundingClientRect().width) + 76, xs: spans.map(sp => sp.getBoundingClientRect().left - x0) }; });
  meas.remove();
  const SIGN = at("Stay drafty.") - .3;
  let shown = -1;
  hooks.push(t => {
    let k = -1; data.forEach((d, i) => { if (d.start <= t + .04) k = i; });
    const d = data[k], silent = !d || t > d.end + 1.0 || t >= SIGN;
    const fade = d ? Math.min(1, Math.max(0, (t - d.start + .04) / .2)) : 0;
    const gone = !d ? 1 : t >= SIGN ? Math.min(1, (t - SIGN) / .25) : t > d.end + 1.0 ? Math.min(1, (t - d.end - 1.0) / .3) : 0;
    const prevGap = k > 0 && d.start - data[k - 1].end < 1.0;
    // the pill steps aside while the camera travels between scenes, and is back the moment it lands
    let away = 1;
    for (const m of MOVES) { const a0 = m.t0 + .02, a1 = m.t0 + m.dur - .02;
      if (t > a0 - .15 && t < a1 + .15) away = Math.min(away, Math.max(0, Math.max((a0 - t) / .15, (t - a1) / .15))); }
    pill.style.opacity = d ? (prevGap ? 1 : fade) * (1 - gone) * away : 0;
    if (!d) return;
    if (k !== shown) { shown = k; row.innerHTML = d.ix.map((j, n) => `<span style="position:absolute;left:${38 + d.xs[n]}px;top:25px;display:inline-block;color:${KEY.test(VW[j]) ? "#0071e3" : "#15161a"}">${VW[j]}</span>`).join(""); }
    // the pill reshapes from the last phrase's width to this one's
    const q = Math.min(1, Math.max(0, (t - d.start + .04) / .42)), e = 1 - Math.pow(1 - q, 3);
    const w0 = prevGap ? data[k - 1].w : d.w;
    pill.style.width = (w0 + (d.w - w0) * e) + "px";
    row.style.left = ((w0 + (d.w - w0) * e) - d.w) / 2 + "px";
    [...row.children].forEach((sp, n) => { const p = Math.min(1, Math.max(0, (t - VT[d.ix[n]] + .06) / .26));
      sp.style.opacity = p; sp.style.transform = `translateY(${(1 - p) * 26}px)`; sp.style.filter = p < 1 ? `blur(${(1 - p) * 5}px)` : "none"; });
  });
}

(async () => {
  await Promise.all(['400 100px Inter', '600 100px Inter', '200 100px Inter', '700 100px "Playfair Display"', '500 100px "Playfair Display"', '600 100px Caveat', '500 100px "JetBrains Mono"'].map(f => document.fonts.load(f).catch(() => {})));
  await document.fonts.ready;
  world.style.width = "23000px";
  camera(); s0(); s1(); s2(); s3(); s4(); s5(); s6(); s7(); s8(); s9(); subtitles();
  await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
  tl.set({}, {}, DURATION);
  window.seek = t => { tl.seek(t, true); hooks.forEach(h => h(t)); };
  Object.assign(window, { SFX, DURATION, FPS, SIZE: [W, H], PARAS, END_VOICE });
  window.seek(0); window.ready = true;
  if (/render/.test(location.search)) return;
  const st = $("#stage"), fit = () => { const k = Math.min(innerWidth / W, innerHeight / H); st.style.transform = `scale(${k})`; st.style.left = (innerWidth - W * k) / 2 + "px"; st.style.top = (innerHeight - H * k) / 2 + "px"; };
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
