// Typography lesson: one paused GSAP timeline, drawn exactly at any time with seek(t) (shared/render.js steps it).
// Cues come from the script ({name} marks), estimated from its words until timing.js holds measured times.
gsap.registerPlugin(SplitText, CustomEase);
CustomEase.create("silk", "0.16, 1, 0.3, 1");
CustomEase.create("snap", "0.05, 0.9, 0.1, 1");
CustomEase.create("pop", "0.34, 1.56, 0.64, 1");
const W = 1920, H = 1080, FPS = 30, LEAD_IN = .9, WPS = 2.78;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const tl = gsap.timeline({ paused: true, defaults: { ease: "silk", duration: .8 } });
const SFX = [], hooks = [];
const sfx = (n, t, g = 1, p = 0) => { if (t >= 0) SFX.push({ n, t: +t.toFixed(3), g, p }); };

// ---------- words and cues ----------
const WORDS = [], EST = {};
(() => {
  let t = LEAD_IN;
  window.NARRATION.trim().split(/\n\s*\n/).forEach(par => {
    const chapter = /^\{ch\d\}/.test(par.trim());
    for (const m of par.matchAll(/\{(\w+)\}|([^\s{]+)/g)) {
      if (m[1]) { EST[m[1]] = +t.toFixed(2); continue; }
      WORDS.push({ w: m[2], t: +t.toFixed(2) });
      t += 1 / WPS;
      if (/[,;:]$/.test(m[2])) t += .2; else if (/[.?!]$/.test(m[2])) t += .45;
    }
    t += chapter ? 1 : .55;
  });
})();
const CUE = Object.assign({}, EST, window.TIMING || {});
if (window.WORD_TIMES && window.WORD_TIMES.length === WORDS.length) WORDS.forEach((w, i) => (w.t = window.WORD_TIMES[i]));
const T = n => { if (!(n in CUE)) throw new Error("no cue: " + n); return CUE[n]; };
const DURATION = +(T("stay") + 4.2).toFixed(2);
// the time a given word is spoken, searching from a cue onwards
const wordAt = (from, re) => { const i = WORDS.findIndex(w => w.t >= T(from) - .01 && re.test(w.w)); return i < 0 ? T(from) : WORDS[i].t; };

// ---------- scene schedule (hard cuts) ----------
const PARTS = [
  ["ch1", "base", "s1", "The anatomy of a letter", true],
  ["ch2", "serif", "s2", "The main kinds of font", false],
  ["ch3", "guess", "s3", "Size and a type scale", false],
  ["ch4", "range", "s4", "Weight", false],
  ["ch5", "cramped", "s5", "Line height and line length", false],
  ["ch6", "small", "s6", "Letter spacing", true],
  ["ch7", "contrast", "s7", "Pairing two fonts", false],
];
const NUM = ["one", "two", "three", "four", "five", "six", "seven"];
const SCHED = [{ id: "s0", a: 0, dark: false, part: null }];
PARTS.forEach(([ch, first, id, name, dark], i) => {
  SCHED.push({ id: "chap", a: T(ch), dark: false, part: null, chap: i });
  SCHED.push({ id, a: T(first) - .3, dark, part: [i + 1, name] });
});
SCHED.push({ id: "s8", a: T("recap") - .25, dark: false, part: null });
SCHED.push({ id: "s9", a: T("end") - .25, dark: true, part: null });
SCHED.forEach((s, i) => (s.b = i + 1 < SCHED.length ? SCHED[i + 1].a : DURATION + 1));
const sceneAt = t => SCHED.findLast(s => t >= s.a) || SCHED[0];

// ---------- the camera: a slow handheld drift, plus punch-ins on key words ----------
const cam = { s: 1, x: 0, y: 0 };
const punch = (t, s, x = 0, y = 0, hold = 1.2) => {
  tl.to(cam, { s, x, y, duration: .45, ease: "power3.out" }, t);
  tl.to(cam, { s: 1, x: 0, y: 0, duration: .9, ease: "power2.inOut" }, t + .45 + hold);
};
hooks.push(t => {
  const dx = Math.sin(t * .37) * 6 + Math.sin(t * 1.13) * 2, dy = Math.cos(t * .29) * 5 + Math.sin(t * .91) * 2, r = Math.sin(t * .23) * .12;
  $("#cam").style.transform = `translate(${cam.x + dx}px, ${cam.y + dy}px) scale(${cam.s * 1.012}) rotate(${r}deg)`;
});

// ---------- cuts ----------
function cuts() {
  SCHED.forEach((s, i) => {
    const el = $("#" + s.id);
    tl.set(el, { visibility: "visible" }, s.a);
    if (i + 1 < SCHED.length && SCHED[i + 1].id !== s.id) tl.set(el, { visibility: "hidden" }, s.b);
    if (i > 0) {
      // every cut lands with a short settle and a quick light flash, like a punchy edit
      tl.fromTo(el, { scale: 1.045 }, { scale: 1, duration: .7, ease: "expo.out", immediateRender: false }, s.a);
      tl.fromTo("#flash", { opacity: s.dark ? .06 : .35 }, { opacity: 0, duration: .22, ease: "power2.out", immediateRender: false }, s.a);
    }
  });
  // the chapter card shows the right part each time it comes up
  hooks.push(t => {
    const s = sceneAt(t), st = $("#stage");
    st.classList.toggle("on-dark", s.dark);
    $("#pn").textContent = s.part ? `Part ${s.part[0]}` : "";
    $("#pt").textContent = s.part ? s.part[1] : "";
    if (s.id === "chap") { $("#chap .n").textContent = String(s.chap + 1).padStart(2, "0"); $("#chap .k").textContent = `Part ${NUM[s.chap]}`; $("#chap .t").textContent = PARTS[s.chap][3]; }
  });
  PARTS.forEach(([ch]) => {
    const a = T(ch);
    tl.fromTo("#chap .n", { y: 120, opacity: 0, filter: "blur(16px)" }, { y: 0, opacity: 1, filter: "blur(0px)", duration: .8, ease: "expo.out", immediateRender: false }, a);
    tl.fromTo("#chap .k", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: .6, ease: "expo.out", immediateRender: false }, a + .12);
    tl.fromTo("#chap .t", { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: .7, ease: "expo.out", immediateRender: false }, a + .2);
    sfx("ui/whoosh", a + .05, .55); sfx("ui/impact", a + .25, .35);
  });
}

// ---------- captions ----------
const KEY = /^(baseline|x-height|sparingly|scale:|two|cramped|seventy-five|capitals|contrast:|fails\.|drafty\.)/i;
function captions() {
  const sents = []; let cur = [];
  WORDS.forEach((w, i) => { cur.push(i); if (/[.?!]$/.test(w.w)) { sents.push(cur); cur = []; } });
  if (cur.length) sents.push(cur);
  const cap = $("#cap"); let shown = -1;
  hooks.push(t => {
    const s = sceneAt(t);
    let k = -1;
    for (let i = 0; i < sents.length; i++) if (WORDS[sents[i][0]].t <= t + .05) k = i;
    const lastW = k >= 0 ? WORDS[sents[k][sents[k].length - 1]] : null;
    if (s.id === "chap" || s.id === "s9" || k < 0 || (lastW && t > lastW.t + 2.2)) { cap.style.visibility = "hidden"; return; }
    cap.style.visibility = "visible";
    if (k !== shown) { shown = k; cap.innerHTML = sents[k].map(i => `<span class="${KEY.test(WORDS[i].w) ? "hi" : ""}">${WORDS[i].w}</span>`).join(" "); }
    [...cap.children].forEach((sp, j) => sp.classList.toggle("on", WORDS[sents[k][j]].t <= t + .02));
  });
}

// ---------- 0 · opening ----------
function opening() {
  const chars = new SplitText("#s0 h1", { type: "chars" }).chars;
  tl.from("#s0 .kick", { y: 30, opacity: 0, duration: .8 }, .25);
  tl.from(chars, { y: 120, opacity: 0, filter: "blur(14px)", duration: 1, stagger: .035, ease: "expo.out" }, .4);
  sfx("ui/swell", 1.0, .5);
  tl.from("#s0 .spec", { x: 260, rotationY: -24, opacity: 0, transformPerspective: 1600, duration: 1.2, ease: "expo.out" }, .7);
  $$("#s0 .g").forEach((g, i) => tl.from(g, { scaleX: 0, duration: .8, ease: "power3.inOut" }, 1.4 + i * .14));
  tl.from("#s0 .lead", { y: 30, opacity: 0, duration: .8 }, T("words"));
  const wt = { w: 100 };
  tl.fromTo(wt, { w: 100 }, { w: 800, duration: 1.4, ease: "power2.inOut" }, T("skill"));
  hooks.push(() => { $("#bigA2").style.fontWeight = Math.round(wt.w); });
  sfx("ui/riser", T("skill") + 1.3, .35);
  tl.to(cam, { s: 1.05, duration: T("ch1") - .2, ease: "none" }, 0);
  tl.set(cam, { s: 1 }, T("ch1"));
}

// ---------- 1 · anatomy ----------
function anatomy() {
  const a = T("base") - .3;
  tl.from(new SplitText("#s1 .word", { type: "chars" }).chars, { y: 80, opacity: 0, duration: .8, stagger: .05, ease: "expo.out" }, a);
  const draw = (c, t) => {
    tl.from(`#s1 .gl[data-c="${c}"]`, { scaleX: 0, duration: .7, ease: "power3.inOut" }, t);
    tl.from(`#s1 .lab[data-c="${c}"]`, { x: -24, opacity: 0, duration: .5, ease: "power3.out" }, t + .25);
    sfx("ui/tick", t + .3, .5);
  };
  draw("base", T("baseline")); punch(T("baseline"), 1.12, 0, -70, 1.1);
  draw("xh", T("xheight"));
  draw("cap", T("cap")); draw("asc", T("asc")); draw("desc", T("desc"));
  tl.to("#s1 .gl", { opacity: .35, duration: .4, yoyo: true, repeat: 1 }, T("why"));
}

// ---------- 2 · kinds of font ----------
function kinds() {
  const cards = $$("#s2 .k");
  const at = ["serif", "sans", "script", "mono"].map(T);
  cards.forEach((c, i) => {
    tl.from(c, { rotationY: -80, x: -40, opacity: 0, transformOrigin: "0% 50%", duration: .8, ease: "expo.out" }, at[i] - .15);
    sfx("ui/pop", at[i], .5, (i - 1.5) / 2);
    // the card being described lifts with a blue ring; the one before settles back
    tl.to(c, { y: -18, boxShadow: "0 0 0 4px #0071e3, 0 50px 80px -40px rgba(17,18,22,.45)", duration: .5, ease: "power3.out" }, at[i] + .1);
    if (i < 3) tl.to(c, { y: 0, boxShadow: "0 0 0 0 rgba(0,113,227,0), 0 0 0 0 rgba(0,0,0,0)", duration: .5 }, at[i + 1] + .1);
  });
  punch(T("sparingly"), 1.08, -160, 0, 1.0);
}

// ---------- 3 · type scale ----------
function scale() {
  const sizes = [12, 16, 20, 28, 40, 56], box = $("#s3 .steps");
  box.innerHTML = sizes.map(s => `<div class="st"><div class="a" style="font-size:${s * 3}px">Aa</div><div class="px">${s}</div><i class="bar"></i></div>`).join("");
  const st = $$("#s3 .st");
  // "Don't guess": the samples first appear at random sizes, then snap to the scale
  const rnd = [3.4, 1.6, 4.6, 2.1, 3.9, 2.7];
  tl.fromTo(st.map(e => e.querySelector(".a")), { scale: i => rnd[i] / 3, opacity: 0, rotation: i => (i % 2 ? 5 : -5) },
    { opacity: .45, duration: .5, stagger: .05, ease: "power2.out", immediateRender: false }, T("guess") - .2);
  tl.set(st.map(e => e.querySelector(".px")), { opacity: 0 }, 0);
  const words = ["twelve", "sixteen", "twenty", "twenty-eight", "forty", "fifty-six"];
  words.forEach((w, i) => {
    const t = wordAt("steps", new RegExp("^" + w + "[,.:]?$", "i"));
    tl.to(st[i].querySelector(".a"), { scale: 1, rotation: 0, opacity: 1, duration: .55, ease: "pop" }, t);
    tl.to(st[i].querySelector(".px"), { opacity: 1, duration: .3 }, t);
    tl.to(st[i].querySelector(".bar"), { backgroundColor: "#0071e3", duration: .3 }, t);
    sfx("ui/tap_hi", t + .05, .4, (i - 2.5) / 3);
  });
  tl.from("#s3 .ratio", { y: 20, opacity: 0, duration: .6 }, T("ratio"));
  tl.to(st.map(e => e.querySelector(".a")), { y: -18, duration: .35, ease: "power2.out", stagger: .07, yoyo: true, repeat: 1 }, T("rhythm"));
}

// ---------- 4 · weight ----------
function weight() {
  const ws = [100, 200, 300, 400, 500, 600, 700, 800, 900], ramp = $("#s4 .ramp");
  ramp.innerHTML = ws.map(w => `<div><div class="a" style="font-weight:${w}">a</div><div class="n">${w}</div></div>`).join("");
  const cells = $$("#s4 .ramp > div"), p = { v: 0 }, pick = { a: -1, b: -1 };
  tl.from(cells, { y: 60, opacity: 0, duration: .7, stagger: .04, ease: "expo.out" }, T("range") - .25);
  tl.fromTo(p, { v: 0 }, { v: 0, duration: .01, immediateRender: false }, T("light"));
  tl.to(p, { v: 1, duration: 2.0, ease: "power2.inOut" }, T("black"));
  sfx("ui/slide", T("black") + .2, .45);
  tl.set(pick, { a: 6, b: 3 }, T("two"));
  sfx("ui/snap", T("two") + .05, .55);
  hooks.push(t => {
    const s = sceneAt(t); if (s.id !== "s4") return;
    $("#s4 .track i").style.width = p.v * 100 + "%"; $("#s4 .track b").style.left = p.v * 100 + "%";
    const sel = Math.round(p.v * 8);
    cells.forEach((c, i) => c.classList.toggle("pick", pick.a >= 0 ? (i === pick.a || i === pick.b) : (t >= T("light") && i === sel)));
  });
  tl.to(cells[6], { y: -22, duration: .4, ease: "power2.out", yoyo: true, repeat: 1 }, T("pair"));
  tl.to(cells[3], { y: -22, duration: .4, ease: "power2.out", yoyo: true, repeat: 1 }, T("regular"));
  punch(T("two"), 1.06, 0, 30, 1.6);
}

// ---------- 5 · line height and length ----------
function measure() {
  const pEl = $("#s5 .doc p"), lh = { v: 1.05 }, doc = $("#s5 .doc"), meter = $("#s5 .meter");
  tl.from([doc, meter], { y: 60, opacity: 0, duration: .8, stagger: .1, ease: "expo.out" }, T("cramped") - .25);
  tl.to(lh, { v: 1.5, duration: 1.4, ease: "power3.inOut" }, T("air"));
  sfx("ui/swell", T("air") + .8, .35);
  tl.to(doc, { width: 1728, duration: 1.1, ease: "power3.inOut" }, T("long"));
  tl.to(meter, { x: 760, opacity: 0, duration: .8, ease: "power3.inOut" }, T("long"));
  tl.to(doc, { width: 1000, duration: 1.1, ease: "power3.inOut" }, T("chars"));
  tl.to(meter, { x: 0, opacity: 1, duration: .9, ease: "power3.out" }, T("chars") + .2);
  sfx("ui/whoosh_soft", T("long") + .4, .4); sfx("ui/whoosh_soft", T("chars") + .4, .4);
  hooks.push(t => {
    if (sceneAt(t).id !== "s5") return;
    pEl.style.lineHeight = lh.v.toFixed(3);
    const chars = t >= T("chars"), good = chars || lh.v > 1.42;
    $("#lh").textContent = chars ? "65" : lh.v.toFixed(2);
    $("#lh").nextElementSibling.textContent = chars ? "characters" : "line height";
    $("#lhlbl").textContent = chars ? "per line" : good ? "Room to breathe" : "Too tight";
    const ok = $("#lhok"); ok.textContent = good ? "Easy to read" : "Cramped";
    ok.style.background = good ? "#0071e3" : "#e6e8ed"; ok.style.color = good ? "#fff" : "#6b7080";
  });
}

// ---------- 6 · letter spacing ----------
function spacing() {
  tl.from("#s6 .row", { x: -60, opacity: 0, duration: .8, stagger: .12, ease: "expo.out" }, T("small") - .25);
  tl.fromTo("#ls1", { letterSpacing: "-0.01em" }, { letterSpacing: "0.035em", duration: 1.0, ease: "power2.inOut", immediateRender: false }, T("small") + .5);
  tl.fromTo("#ls2", { letterSpacing: "0.02em" }, { letterSpacing: "-0.055em", duration: 1.0, ease: "power2.inOut", immediateRender: false }, T("big") + .3);
  tl.fromTo("#ls3", { letterSpacing: "-0.01em" }, { letterSpacing: "0.14em", duration: 1.0, ease: "power2.inOut", immediateRender: false }, T("caps") + .4);
  punch(T("big"), 1.1, -120, 30, 1.0);
  sfx("ui/slide", T("small") + .6, .35); sfx("ui/slide", T("big") + .4, .35); sfx("ui/slide", T("caps") + .5, .35);
}

// ---------- 7 · pairing ----------
function pairing() {
  tl.from("#s7 .poster", { y: 60, opacity: 0, duration: .8, ease: "expo.out" }, T("contrast") - .25);
  tl.from(new SplitText("#ph", { type: "words,chars" }).chars, { y: 70, opacity: 0, duration: .7, stagger: .03, ease: "expo.out" }, T("serifHead"));
  tl.from("#pb", { y: 30, opacity: 0, duration: .7 }, T("sansBody"));
  sfx("ui/pop", T("serifHead") + .1, .45); sfx("ui/pop_low", T("sansBody") + .1, .45);
  $$("#s7 .rule").forEach((r, i) => { const t = T(i ? "one" : "max"); tl.from(r, { x: 80, opacity: 0, duration: .8, ease: "expo.out" }, t); sfx("ui/tap", t + .1, .4); });
  tl.to("#s7 .rule[data-c=one]", { boxShadow: "0 0 0 4px #0071e3", duration: .4 }, T("safe"));
  sfx("ui/success", T("safe") + .3, .4);
}

// ---------- recap ----------
function recap() {
  const items = ["Know the lines", "Pick the right kind", "Use a scale", "Two weights", "Room to breathe", "Two fonts, max"];
  const CHECK = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  $("#s8 .chips").innerHTML = items.map(t => `<div class="card chip"><i>${CHECK}</i>${t}</div>`).join("");
  tl.from(new SplitText("#s8 h2", { type: "chars" }).chars, { y: 80, opacity: 0, duration: .7, stagger: .03, ease: "expo.out" }, T("recap") - .2);
  $$("#s8 .chip").forEach((c, i) => {
    const t = T(i ? "recap" + (i + 1) : "recap");
    tl.from(c, { y: 50, scale: .92, opacity: 0, duration: .6, ease: "pop" }, t);
    sfx("ui/tick", t + .1, .45, (i % 3 - 1) / 2);
  });
}

// ---------- sign-off ----------
function signoff() {
  $("#mk9").innerHTML = window.MARK; $("#mkb").innerHTML = window.MARK;
  const a = T("end") - .25;
  tl.from("#mk9", { scale: .3, rotation: -120, opacity: 0, duration: 1, ease: "pop", transformOrigin: "50% 50%" }, a + .1);
  tl.from("#s9 .sub2", { y: 30, opacity: 0, duration: .7 }, a + .4);
  tl.from("#s9 .sig", { scale: 1.6, opacity: 0, filter: "blur(20px)", duration: .55, ease: "power4.out" }, T("stay"));
  $$("#s9 .sigx").forEach((e, i) => tl.fromTo(e, { y: 0, opacity: 0 }, { y: +e.dataset.y, opacity: 1, duration: .8, ease: "power3.out", immediateRender: false }, T("stay") + .15 + i * .07));
  tl.fromTo("#flash", { opacity: .18 }, { opacity: 0, duration: .3, immediateRender: false }, T("stay"));
  punch(T("stay"), 1.04, 0, 0, 2.5);
  sfx("ui/impact", T("stay") + .02, .8); sfx("ui/shimmer", T("stay") + .4, .4);
}

(async () => {
  await Promise.all(['600 100px "Inter"', '200 100px "Inter"', '400 100px "Inter"', '600 100px "Playfair Display"', '600 100px "Caveat"', '500 100px "JetBrains Mono"'].map(f => document.fonts.load(f).catch(() => {})));
  await document.fonts.ready;
  cuts(); captions(); opening(); anatomy(); kinds(); scale(); weight(); measure(); spacing(); pairing(); recap(); signoff();
  tl.set({}, {}, DURATION);
  window.seek = t => { tl.seek(t, true); hooks.forEach(h => h(t)); };
  Object.assign(window, { SFX, DURATION, FPS, INTRO: 0, SIZE: [W, H], CUES: CUE, WORDS });
  window.seek(0); window.ready = true;
  if (/render/.test(location.search)) return;
  const st = $("#stage"), fit = () => { const k = Math.min(innerWidth / W, innerHeight / H); st.style.transform = `scale(${k})`; st.style.left = (innerWidth - W * k) / 2 + "px"; st.style.top = (innerHeight - H * k) / 2 + "px"; };
  fit(); addEventListener("resize", fit);
  let t = +(new URLSearchParams(location.search).get("t") || 0), playing = true, last = performance.now();
  const loop = now => { if (playing) { t = Math.min(DURATION, t + (now - last) / 1000); window.seek(t); } last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  addEventListener("keydown", e => {
    if (e.code === "Space") playing = !playing;
    if (e.key === "ArrowRight") t += 5; if (e.key === "ArrowLeft") t = Math.max(0, t - 5);
    if (/^[1-7]$/.test(e.key)) t = T("ch" + e.key) - .3;
    window.seek(t);
  });
})();
