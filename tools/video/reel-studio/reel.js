// Drafty Labs · studio reel (1080×1920, 60 fps, 17 s). One paused GSAP timeline; any frame is drawn exactly
// with seek(t), which shared/render.js steps through. Things a tween can't express (the 3D carousel, the
// tool icons arcing in with trails, motion-blur strength) are drawn per frame by hooks.
gsap.registerPlugin(SplitText, CustomEase);
CustomEase.create("silk", "0.16, 1, 0.3, 1");
CustomEase.create("snapIn", "0.05, 0.9, 0.1, 1");
CustomEase.create("pop", "0.34, 1.56, 0.64, 1");
const W = 1080, H = 1920, FPS = 60, DURATION = 17;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const tl = gsap.timeline({ paused: true, defaults: { ease: "silk", duration: 1 } });
const SFX = [];
const sfx = (n, t, g = 1, p = 0) => SFX.push({ n, t: +t.toFixed(3), g, p });
const hooks = [];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = gsap.parseEase("silk"), easeIO = gsap.parseEase("power2.inOut");
const show = (el, t) => { tl.set(el, { visibility: "visible" }, t); };
const hide = (el, t) => { tl.set(el, { visibility: "hidden" }, t); };

// size the giant words to their width exactly, so they can never be cut off
function fitWords() {
  $$(".fit").forEach(el => {
    el.style.fontSize = "400px";
    el.style.fontSize = 400 * (+el.dataset.w) / el.scrollWidth + "px";
  });
  const t1 = $("#s1 .t1"), t2 = $("#s1 .t2");
  t2.style.top = 200 + t1.offsetHeight + 8 + "px";
}

// ---------- 1 · Echo fly-in (0 – 4 s) ----------
function scene1() {
  const s = $("#s1"); show(s, 0);
  const c1 = new SplitText(".t1", { type: "chars" }).chars, c2 = new SplitText(".t2", { type: "chars" }).chars;
  tl.from(c1, { y: 150, opacity: 0, duration: .7, stagger: .045 }, .05);
  tl.from(c2, { scale: 1.7, opacity: 0, filter: "blur(18px)", duration: .55, ease: "pop", stagger: .04, transformOrigin: "50% 60%" }, .38);
  sfx("ui/slide", .2, .5); sfx("ui/impact", .62, .7);

  const main = $("#s1 .card.main"), echoes = $$("#s1 .card.echo");
  const pose = { x: 0, rotationY: -20, rotationX: 6, rotation: -2 };
  const from = { x: -1150, rotationY: -70, rotationX: 10, rotation: -12 };
  gsap.set([main, ...echoes], { transformPerspective: 1600 });
  tl.fromTo(main, from, { ...pose, duration: .7, ease: "snapIn" }, .95);
  echoes.forEach(e => {
    const k = +e.dataset.k;
    tl.fromTo(e, { ...from, opacity: [0, .3, .18, .1][k] }, { ...pose, x: -k * 34, duration: .7, ease: "snapIn" }, .95 + k * .05);
    tl.to(e, { opacity: 0, x: 0, duration: .45, ease: "power2.out" }, 1.65 + k * .03);
  });
  const mb = { v: 34 };
  tl.fromTo(mb, { v: 34 }, { v: 0, duration: .6, ease: "power2.out" }, 1.25);
  hooks.push(() => { $("#mbx2g").setAttribute("stdDeviation", `${mb.v.toFixed(1)} 0`); main.style.filter = mb.v > .2 ? "url(#mbx2)" : "none"; });
  sfx("whoosh", 1.25, .8, -.3);
  tl.fromTo("#s1 .sheen", { xPercent: -120 }, { xPercent: 120, duration: .9, ease: "power2.inOut" }, 1.75);
  sfx("ui/shimmer", 1.9, .45);
  tl.to(main, { rotationY: -12, y: -14, duration: 2.1, ease: "sine.inOut" }, 1.65);

  const words = new SplitText("#s1 .line", { type: "words" }).words;
  tl.from(words, { y: 70, opacity: 0, duration: .6, stagger: .06 }, 1.55);

  tl.to(s, { y: -140, scale: .94, opacity: 0, duration: .4, ease: "power3.in" }, 3.65);
  sfx("ui/whoosh_soft", 3.9, .6);
  hide(s, 4.06);
}

// ---------- 2 · Shutter slices (4 – 8 s) ----------
function scene2() {
  const s = $("#s2"); show(s, 4.0);
  tl.from("#s2 .l1", { y: 90, opacity: 0, duration: .65 }, 4.05);
  tl.from("#s2 .l2", { y: 90, opacity: 0, duration: .65 }, 4.22);

  const sl = $$("#s2 .sl"), gap = { g: 12 }, off = { k: 1 };
  sl.forEach((el, i) => { el.querySelector(".sl-img").style.left = -i * 130 + "px"; el.style.width = "130px"; });
  const dropY = sl.map((_, i) => (i % 2 ? 1500 : -1500)), land = sl.map((_, i) => (i - 2.5) * 26);
  const prog = sl.map(() => ({ p: 0 }));
  prog.forEach((o, i) => tl.to(o, { p: 1, duration: .62, ease: "snapIn" }, 4.3 + i * .07));
  tl.to(gap, { g: 0, duration: .5, ease: "power3.inOut" }, 6.05);
  tl.to(off, { k: 0, duration: .5, ease: "power3.inOut" }, 6.05);
  hooks.push(() => {
    let blur = 0;
    sl.forEach((el, i) => {
      const p = prog[i].p, y = dropY[i] * (1 - p) + land[i] * p * off.k;
      el.style.transform = `translate(${i * 130 + (i - 2.5) * gap.g}px, ${y}px)`;
      blur = Math.max(blur, (1 - p) * 26);
    });
    $("#mbyg").setAttribute("stdDeviation", `0 ${blur.toFixed(1)}`);
    sl.forEach(el => (el.style.filter = blur > .3 ? "url(#mby)" : "none"));
  });
  sl.forEach((_, i) => sfx("ui/tick", 4.62 + i * .07, .35, (i - 2.5) / 3));
  // the strips close into the whole mockup, then a light sweep
  const whole = document.createElement("div");
  Object.assign(whole.style, { position: "absolute", inset: "0", borderRadius: "40px", cornerShape: "squircle", opacity: "0",
    background: getComputedStyle($(".sl-img")).backgroundImage + " 0 0 / 100% 100%" });
  $("#s2 .slices").insertBefore(whole, $("#s2 .flash"));
  tl.to(whole, { opacity: 1, duration: .14, ease: "none" }, 6.5);
  sfx("ui/snap", 6.55, .7);
  tl.fromTo("#s2 .flash", { xPercent: -130 }, { xPercent: 130, duration: .8, ease: "power2.inOut" }, 6.6);
  sfx("ui/shimmer", 6.75, .4);
  // the underline draws itself
  const u = $("#uline"), len = u.getTotalLength();
  u.style.strokeDasharray = len;
  tl.fromTo(u, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: .6, ease: "power2.inOut" }, 5.0);
  sfx("ui/whoosh_soft", 5.15, .3);
  tl.to("#s2 .slices", { scale: 1.03, duration: 1.2, ease: "sine.inOut" }, 6.5);
}

// ---------- whip pan (7.6 – 8.0 s) ----------
function whip() {
  const a = $("#s2"), b = $("#s3"), mb = { v: 0 };
  show(b, 7.62);
  tl.fromTo(a, { x: 0 }, { x: -1080, duration: .42, ease: "power3.inOut" }, 7.62);
  tl.fromTo(b, { x: 1080 }, { x: 0, duration: .42, ease: "power3.inOut" }, 7.62);
  tl.fromTo(mb, { v: 0 }, { v: 60, duration: .21, ease: "power2.in", yoyo: true, repeat: 1 }, 7.62);
  hooks.push(() => {
    $("#mbx1g").setAttribute("stdDeviation", "22 0");
    [a, b].forEach(el => (el.style.filter = mb.v > .5 ? "url(#mbw)" : "none"));
    $("#mbwg") && $("#mbwg").setAttribute("stdDeviation", `${mb.v.toFixed(1)} 0`);
  });
  hide(a, 8.05);
  sfx("whoosh", 7.83, .9, .3);
}

// ---------- 3 · Echo type + 3D carousel (7.6 – 12.3 s) ----------
function scene3() {
  const chars = new SplitText("#s3 .word", { type: "chars" }).chars;
  tl.from(chars, { y: -220, opacity: 0, duration: .55, ease: "pop", stagger: .05 }, 8.05);
  sfx("ui/impact", 8.3, .75);
  $$("#s3 .wordx").forEach((el, i) => tl.fromTo(el, { y: 0, opacity: 0 }, { y: +el.dataset.y, opacity: 1, duration: .7, ease: "power3.out" }, 8.45 + i * .08));

  const logos = $$("#s3 .lg"), R = 560, off = { a: 70 };
  // ring order: Mato, Kaven, Wiltz, Luma, 70° apart. It spins in, stops on Mato, swings past Kaven to Wiltz,
  // and settles back on Kaven, with Mato and Wiltz either side.
  tl.fromTo(off, { a: 120 }, { a: 0, duration: .8, ease: "power3.out" }, 8.3);
  tl.to(off, { a: -140, duration: .75, ease: "power3.inOut" }, 9.7);
  tl.to(off, { a: -70, duration: .7, ease: "power3.inOut" }, 10.8);
  sfx("ui/slide", 8.45, .5); sfx("ui/slide", 10.0, .5); sfx("ui/slide", 11.05, .5);
  hooks.push(() => {
    logos.forEach((el, i) => {
      const a = (i * 70 + off.a) * Math.PI / 180, c = Math.cos(a);
      el.style.transform = `translateX(${R * Math.sin(a)}px) translateZ(${R * (c - 1)}px) rotateY(${-(i * 70 + off.a)}deg)`;
      el.style.filter = `brightness(${(.4 + .6 * clamp(c)).toFixed(3)})`;
      el.style.opacity = clamp((c + .35) / .5).toFixed(3);
      el.style.zIndex = Math.round(c * 100) + 100;
    });
  });
  tl.from("#s3 .ring", { opacity: 0, duration: .4, ease: "none" }, 8.3);
  tl.from("#s3 .line", { y: 80, opacity: 0, duration: .65 }, 9.3);
}

// ---------- squircle iris (11.7 – 13 s) ----------
function iris() {
  const ir = $("#iris"), s3 = $("#s3"), s4 = $("#s4");
  show(ir, 11.7);
  tl.fromTo(ir, { scale: .02 }, { scale: 2.9, duration: .55, ease: "power3.in" }, 11.7);
  sfx("ui/riser", 12.25, .55);
  hide(s3, 12.25); show(s4, 12.25);
  tl.to(ir, { scale: 1, duration: .75, ease: "silk" }, 12.25);
  sfx("ui/impact", 12.27, .6);
}

// ---------- 4 · Tools arc in, the cursor clicks (12.25 – 17 s) ----------
function scene4() {
  tl.from("#s4 .mark", { scale: .3, rotation: -90, opacity: 0, duration: .7, ease: "pop", transformOrigin: "50% 50%" }, 12.4);
  sfx("ui/pop", 12.5, .5);
  tl.from("#s4 .l1", { y: 110, opacity: 0, duration: .7 }, 12.48);
  tl.from("#s4 .l2", { y: 110, opacity: 0, duration: .7 }, 12.62);

  const targets = [[60, 900], [256, 846], [456, 826], [656, 846], [852, 900]];
  const groups = $$("#s4 .orbg"), t0 = 12.85, dur = .75;
  const at = (i, t) => {
    const p = ease(clamp((t - t0 - i * .1) / dur)), [tx, ty] = targets[i], sx = -260, sy = 1240, cx = (sx + tx) / 2 - 80, cy = 560;
    const x = (1 - p) ** 2 * sx + 2 * (1 - p) * p * cx + p * p * tx, y = (1 - p) ** 2 * sy + 2 * (1 - p) * p * cy + p * p * ty;
    return { x, y, p };
  };
  hooks.push(t => {
    groups.forEach((g, i) => {
      const [main, g1, g2] = [g.querySelector(".main"), g.querySelector(".g1"), g.querySelector(".g2")];
      const m = at(i, t), a = at(i, t - .05), b = at(i, t - .1);
      const vis = t > t0 + i * .1;
      main.style.transform = `translate(${m.x}px, ${m.y}px) rotate(${(1 - m.p) * -40}deg)`; main.style.opacity = vis ? 1 : 0;
      g1.style.transform = `translate(${a.x}px, ${a.y}px) rotate(${(1 - a.p) * -40}deg)`; g1.style.opacity = vis ? (.35 * (1 - a.p) + .0).toFixed(3) : 0;
      g2.style.transform = `translate(${b.x}px, ${b.y}px) rotate(${(1 - b.p) * -40}deg)`; g2.style.opacity = vis ? (.2 * (1 - b.p)).toFixed(3) : 0;
    });
  });
  targets.forEach((_, i) => sfx("ui/tap_hi", t0 + i * .1 + .45, .35, (i - 2) / 3));

  const cta = $("#s4 .cta");
  gsap.set(cta, { xPercent: -50 });
  const ar = $("#s4 .cta .ar"), st = $("#stage").getBoundingClientRect();
  const r = ar.getBoundingClientRect(), tx = r.left - st.left + r.width * .55, ty = r.top - st.top + r.height * .55;
  tl.from(cta, { scale: .6, opacity: 0, duration: .65, ease: "pop" }, 13.7);
  sfx("ui/pop_low", 13.78, .6);

  // the cursor glides to the arrow button and clicks it
  const cur = $("#cursor"), path = { p: 0 };
  tl.to(path, { p: 1, duration: .95, ease: "power3.inOut" }, 14.3);
  hooks.push(() => {
    const p = path.p, sx = 1180, sy = 1880, cx = 1000, cy = 1500;
    const x = (1 - p) ** 2 * sx + 2 * (1 - p) * p * cx + p * p * tx, y = (1 - p) ** 2 * sy + 2 * (1 - p) * p * cy + p * p * ty;
    cur.style.left = x - 12 + "px"; cur.style.top = y - 8 + "px";
  });
  tl.to(cur, { scale: .82, duration: .09, yoyo: true, repeat: 1, ease: "power2.out", transformOrigin: "15% 10%" }, 15.27);
  tl.to(cta, { scale: .965, duration: .09, yoyo: true, repeat: 1, ease: "power2.out" }, 15.27);
  [$(".r1"), $(".r2")].forEach((rp, i) => {
    gsap.set(rp, { left: tx, top: ty });
    tl.fromTo(rp, { scale: .4, opacity: .9 }, { scale: 2.4 + i, opacity: 0, duration: .8, ease: "power2.out", immediateRender: false }, 15.32 + i * .12);
  });
  sfx("ui/tap", 15.3, .8); sfx("ui/success", 15.55, .45);
  tl.to("#s4", { scale: 1.02, duration: 1.6, ease: "sine.inOut", transformOrigin: "50% 40%" }, 15.4);
}

(async () => {
  await document.fonts.load('900 100px "Inter Display"'); await document.fonts.load('800 100px "Inter Display"'); await document.fonts.load('700 100px "Inter Display"'); await document.fonts.ready;
  // a horizontal motion-blur filter for the whip pan
  $("svg.defs").insertAdjacentHTML("beforeend", '<filter id="mbw" x="-20%" y="0" width="140%" height="100%"><feGaussianBlur id="mbwg" stdDeviation="0 0"/></filter>');
  fitWords();
  // scene 4 is measured while visible, so the cursor knows where the button is
  $("#s4").style.visibility = "visible";
  scene1(); scene2(); whip(); scene3(); iris(); scene4();
  $("#s4").style.visibility = "";
  await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
  // make sure the background images are loaded before the first frame
  await Promise.all(["iphone-15-pro-max-mockup", "hoodie-mockup", "mato-logo", "kaven-logo", "wiltz-logo", "luma-logo"].map(n => new Promise(r => { const im = new Image(); im.onload = im.onerror = r; im.src = `../../../previews/${n}.jpg`; })));
  tl.set({}, {}, DURATION);
  window.seek = t => { tl.seek(t, true); hooks.forEach(h => h(t)); };
  Object.assign(window, { SFX, DURATION, FPS, INTRO: 0, SIZE: [W, H] });
  window.seek(0); window.ready = true;
  if (/render/.test(location.search)) return;
  const st = $("#stage"), fit = () => { const k = Math.min(innerWidth / W, innerHeight / H); st.style.transform = `scale(${k})`; st.style.left = (innerWidth - W * k) / 2 + "px"; st.style.top = (innerHeight - H * k) / 2 + "px"; };
  fit(); addEventListener("resize", fit);
  let t = +(new URLSearchParams(location.search).get("t") || 0), playing = !/still/.test(location.search), last = performance.now();
  const loop = now => { if (playing) { t += (now - last) / 1000; if (t > DURATION) t = 0; window.seek(t); } last = now; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  addEventListener("keydown", e => { if (e.code === "Space") playing = !playing; if (e.key === "ArrowRight") t += 1; if (e.key === "ArrowLeft") t = Math.max(0, t - 1); window.seek(t); });
})();
