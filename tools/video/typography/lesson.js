// Typography · one continuous shot. Ten scenes sit side by side in a long world; the camera glides from one to the
// next as the voice moves on, and every move inside a scene lands on the word that names it (words.js).
gsap.registerPlugin(SplitText);
const W = 1920, H = 1080, FPS = 30, GAP = 2600;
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
const scene = i => el(world, `left:${i * GAP}px`, "", "sc");
const CHECK = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const RINGS = [];
const ring = (e, a, b = 1e9) => RINGS.push([e, a, b]);
hooks.push(t => RINGS.forEach(([e, a, b]) => e.classList.toggle("ring", t >= a && t < b)));
const pop = (e, t, d = .7) => tl.from(e, { y: 40, scale: .95, opacity: 0, duration: d }, t);

// ---------- the camera ----------
const cam = { x: 0 };
function camera() {
  PARAS.forEach((t, i) => {
    if (!i) return;
    tl.to(cam, { x: i * GAP, duration: 1.1, ease: "power3.inOut" }, t - .6);
    sfx("05-whoosh", t - .05, .22);
  });
  hooks.push(() => { world.style.transform = `translate3d(${-cam.x}px,0,0)`; });
}

// ---------- 0 · words are everywhere ----------
function s0() {
  const s = scene(0);
  const cards = [
    `background:#15161a;color:#fff;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:14px`,
    `padding:56px 48px;display:flex;flex-direction:column;gap:26px`,
    `padding:44px 40px;display:flex;flex-direction:column`,
    `display:flex;flex-direction:column;justify-content:center;align-items:center;gap:22px`,
  ];
  const inner = [
    `<div style="font:800 128px/1 Inter;letter-spacing:-.05em">SALE</div><div style="font:400 26px/1 Inter;color:#a3a7b1">50% off this week</div>`,
    `<div style="font:500 66px/1 'Playfair Display'">Menu</div>` + [["Coffee", "R28"], ["Croissant", "R35"], ["Toast", "R42"], ["Fresh juice", "R39"]].map(([a, b]) => `<div style="display:flex;justify-content:space-between;font:400 28px/1 Inter;color:#3a3d46"><span>${a}</span><span style="color:#7d818c">${b}</span></div>`).join(""),
    `<div style="display:flex;align-items:center;gap:12px"><i style="width:30px;height:30px;border-radius:10px;background:#0071e3;corner-shape:squircle"></i><i style="flex:1"></i><i style="width:46px;height:8px;border-radius:4px;background:#d9dce2"></i><i style="width:46px;height:8px;border-radius:4px;background:#d9dce2"></i></div>
     <div style="margin-top:64px;font:600 92px/1 Inter;letter-spacing:-.045em">Hello.</div><div style="margin-top:18px;font:400 26px/1.35 Inter;color:#7d818c">We make things people love.</div>
     <div style="margin-top:auto;align-self:flex-start;padding:18px 30px;border-radius:30px;background:#0071e3;color:#fff;font:600 24px/1 Inter">Start</div>`,
    `<i style="width:120px;height:120px;border-radius:50%;background:#0071e3;box-shadow:inset -26px -20px 0 0 #0a4fa3"></i><div style="font:700 74px/1 Inter;letter-spacing:-.04em">nova</div>`,
  ];
  const words = ["Posters,", "menus,", "websites,", "logos."];
  const els = inner.map((h, i) => el(s, `left:${180 + i * 400}px;top:300px;width:360px;height:470px;${cards[i]}`, h, "card"));
  els.forEach((e, i) => { const t = at(words[i]); pop(e, t - .1); sfx("01-tap", t, .3); });
  // the four make way for the subject of the lesson
  const go = at("Let's make yours");
  tl.to(els, { y: -60, opacity: 0, duration: .5, stagger: .05, ease: "power2.in" }, go - .7);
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
  tl.fromTo(cols.map(c => $(".aa", c)), { scale: i => mess[i], opacity: 0, rotation: i => (i % 2 ? 4 : -4) }, { opacity: .35, duration: .6, stagger: .05, immediateRender: true }, at("Don't guess"));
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
  const cells = ws.map((w, i) => el(s, `left:${left + i * colW}px;top:230px;width:${colW}px;text-align:center`,
    `<div class="a" style="font:${w} 220px/1 Inter;letter-spacing:-.04em;color:#c3c7cf">a</div><div class="n" style="margin-top:22px;font:500 30px/1 Inter;color:#9a9eaa">${w}</div>`));
  const track = el(s, `left:${left + colW / 2}px;top:620px;width:${colW * 8}px;height:10px;border-radius:5px;background:#d9dce2`);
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
  const row = el(s, "left:360px;top:730px;width:1200px;height:190px;padding:0 64px;display:flex;align-items:center;justify-content:space-between",
    `<div style="font:700 72px/1 Inter;letter-spacing:-.04em">Headline</div><div style="font:400 32px/1.4 Inter;color:#3a3d46;width:440px">Body text for reading, set in a regular weight.</div>`, "card");
  pop(row, at("a bold for headlines") - .1);
}

// ---------- 5 · room to breathe ----------
function s5() {
  const s = scene(5);
  const doc = el(s, "left:160px;top:230px;width:1000px;height:620px;padding:64px;overflow:hidden",
    `<p style="font:400 39px/1.05 Inter;color:#3a3d46">Good typography is invisible. When the spacing is right, the reader never notices it; they simply keep reading. Lines that sit too close make the eye jump to the wrong row, and lines that run too long lose the reader on the way back to the start.</p>`, "card");
  const meter = el(s, "left:1220px;top:230px;width:540px;height:620px;padding:60px;display:flex;flex-direction:column",
    `<div style="font:200 190px/1 Inter;letter-spacing:-.06em" class="big">1.05</div><div class="lbl" style="margin-top:20px;font:500 34px/1.3 Inter;color:#7d818c">line height</div><div class="ok" style="margin-top:auto;align-self:flex-start;padding:16px 28px;border-radius:24px;corner-shape:squircle;font:600 30px/1 Inter;background:#e9ebef;color:#7d818c">Cramped</div>`, "card");
  const a = PARAS[5], pEl = $("p", doc), lh = { v: 1.05 };
  pop(doc, a - .2); pop(meter, a - .1);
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

// ---------- 8 · recap ----------
function s8() {
  const s = scene(8);
  const items = ["Know the lines", "Pick the right style", "Use a scale", "Two weights", "Room to breathe", "Two fonts, max"];
  const cues = [at("know the lines,"), at("pick the right style,"), at("use a scale,"), at("two weights,", at("So: know")), at("room to breathe,", at("So: know")), at("no more than two fonts.")];
  items.forEach((t, i) => {
    const c = el(s, `left:${180 + (i % 2) * 800}px;top:${270 + Math.floor(i / 2) * 190}px;width:760px;height:160px;padding:0 44px;display:flex;align-items:center;gap:30px;font:600 44px/1.1 Inter;letter-spacing:-.03em;white-space:nowrap`,
      `<i style="flex:none;width:70px;height:70px;border-radius:24px;corner-shape:squircle;background:#0071e3;display:grid;place-items:center">${CHECK}</i><span>${t}</span>`, "card");
    pop(c, cues[i] - .05, .6);
    sfx("03-tick", cues[i] + .05, .2);
  });
}

// ---------- 9 · try it, stay drafty ----------
function s9() {
  const s = scene(9), fw = 1400, fh = Math.round((fw - 28) * 1080 / 1920) + 28;
  const frame = el(s, `left:${(W - fw) / 2}px;top:92px;width:${fw}px;height:${fh}px;padding:14px;background:#fff;border-radius:48px;corner-shape:squircle;box-shadow:0 2px 4px rgba(20,24,40,.08),0 60px 110px -50px rgba(20,24,40,.5)`,
    `<img src="assets/canvas-light.png" style="display:block;width:100%;height:100%;border-radius:34px;corner-shape:squircle">`);
  const cap = el(s, `left:0;right:0;top:${92 + fh + 48}px;text-align:center;font:600 46px/1 Inter;letter-spacing:-.03em`, `Drafty Labs Canvas <span style="font-weight:400;color:#7d818c">· free in your browser</span>`);
  const a = PARAS[9];
  tl.from(frame, { y: 80, scale: .94, opacity: 0, duration: 1.1 }, a - .2);
  tl.from(cap, { y: 24, opacity: 0, duration: .8 }, a + .3);
  const st = at("Stay drafty.");
  tl.to([frame, cap], { y: -60, opacity: 0, duration: .55, ease: "power2.in" }, st - .45);
  const mk = el(s, "left:50%;top:300px;width:170px;height:170px;margin-left:-85px", `<svg viewBox="55 55 890 890" width="170" height="170" fill="#15161a">${window.MARK}</svg>`);
  const sig = el(s, "left:0;right:0;top:530px;text-align:center;font:600 190px/1 Inter;letter-spacing:-.055em", "Stay drafty.");
  tl.from(mk, { scale: .3, rotation: -120, opacity: 0, duration: 1, ease: "back.out(1.6)", transformOrigin: "50% 50%" }, st - .05);
  tl.from(sig, { scale: 1.25, opacity: 0, filter: "blur(16px)", duration: .7, ease: "power4.out" }, st + .05);
  sfx("14-signature-sting", st, .55);
}

(async () => {
  await Promise.all(['400 100px Inter', '600 100px Inter', '200 100px Inter', '700 100px "Playfair Display"', '500 100px "Playfair Display"', '600 100px Caveat', '500 100px "JetBrains Mono"'].map(f => document.fonts.load(f).catch(() => {})));
  await document.fonts.ready;
  world.style.width = 10 * GAP + "px";
  camera(); s0(); s1(); s2(); s3(); s4(); s5(); s6(); s7(); s8(); s9();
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
