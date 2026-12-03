// Six live lesson diagrams for the Learn page previews. Each returns { el, tl }: an SVG element and a looping GSAP timeline.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const INK = "#16181d", MUTE = "#8a8f9a", LINE = "#dfe2e7", BLUE = "#0071e3";
  const mk = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const svgBox = (paper = "#fff") => { const s = mk("svg", { viewBox: "0 0 400 300", class: "lf" }); mk("rect", { width: 400, height: 300, fill: paper }, s); return s; };
  const arc = (cx, cy, r0, r1, a0, a1) => {
    const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
    return `M${x0} ${y0} A${r1} ${r1} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;
  };
  // A photo clipped to a rounded rect, wrapped in a group so it can move as one block
  let clipN = 0;
  const photo = (parent, href, x, y, w, h, r) => {
    const id = "lfclip" + (++clipN), g = mk("g", {}, parent);
    const cp = mk("clipPath", { id }, g); mk("rect", { x, y, width: w, height: h, rx: r }, cp);
    mk("image", { href, x, y, width: w, height: h, preserveAspectRatio: "xMidYMid slice", "clip-path": `url(#${id})` }, g);
    return g;
  };

  // 1 · Colour: a wheel; a triad triangle turns inside it and the three swatches follow its corners
  function colour() {
    const s = svgBox(), g = mk("g", {}, s), cx = 150, cy = 150;
    for (let i = 0; i < 12; i++) { const a0 = (i * 30 - 90 - 14) * Math.PI / 180, a1 = (i * 30 - 90 + 14) * Math.PI / 180; mk("path", { d: arc(cx, cy, 62, 108, a0, a1), fill: `hsl(${i * 30} 82% 56%)` }, g); }
    mk("circle", { cx, cy, r: 56, fill: "#fff" }, s);
    const tri = mk("g", {}, s);
    const poly = mk("polygon", { fill: "none", stroke: INK, "stroke-width": 2.5, "stroke-linejoin": "round" }, tri);
    const dots = [0, 1, 2].map(() => mk("circle", { r: 9, fill: "#fff", stroke: INK, "stroke-width": 3 }, tri));
    const label = mk("text", { x: cx, y: cy + 30, "text-anchor": "middle", "font-family": "Inter", "font-weight": 600, "font-size": 15, fill: INK }, s); label.textContent = "Triadic";
    const sw = [0, 1, 2].map(i => { const r = mk("rect", { x: 292, y: 86 + i * 46, width: 36, height: 36, rx: 10 }, s); const t = mk("text", { x: 338, y: 109 + i * 46, "font-family": "Inter", "font-size": 12, "font-weight": 600, fill: MUTE }, s); return [r, t]; });
    const st = { a: 0 };
    const draw = () => {
      const pts = [0, 1, 2].map(k => { const a = (st.a + k * 120 - 90) * Math.PI / 180; return [cx + 85 * Math.cos(a), cy + 85 * Math.sin(a), ((st.a + k * 120) % 360 + 360) % 360]; });
      poly.setAttribute("points", pts.map(p => p[0] + "," + p[1]).join(" "));
      pts.forEach((p, k) => { dots[k].setAttribute("cx", p[0]); dots[k].setAttribute("cy", p[1]); const h = Math.round(p[2] / 30) * 30 % 360; sw[k][0].setAttribute("fill", `hsl(${h} 82% 56%)`); sw[k][1].textContent = `${h}°`; });
    };
    draw();
    const tl = gsap.timeline({ repeat: -1, onUpdate: draw });
    [30, 60, 90, 120].forEach((a, i) => tl.to(st, { a, duration: .9, ease: "power3.inOut", onUpdate: draw }, i * 1.5 + .6));
    tl.to({}, { duration: .6 });
    return { el: s, tl };
  }

  // 2 · Typography: guide lines draw across, labels appear, the letters breathe from light to bold
  function type() {
    const s = svgBox();
    const lines = [["Ascender", 108], ["x-height", 136], ["Baseline", 196], ["Descender", 226]];
    const ls = lines.map(([n, y], i) => { const l = mk("line", { x1: 24, x2: 306, y1: y, y2: y, stroke: i === 2 ? BLUE : LINE, "stroke-width": i === 2 ? 2 : 1.5 }, s); const t = mk("text", { x: 314, y: y + 4, "font-family": "Inter", "font-size": 12, "font-weight": 600, fill: i === 2 ? BLUE : MUTE }, s); t.textContent = n; return [l, t]; });
    const word = mk("text", { x: 30, y: 196, "font-family": "Inter", "font-size": 118, fill: INK, "letter-spacing": "-3" }, s); word.textContent = "Hxgf";
    word.style.fontVariationSettings = "'wght' 300";
    const st = { w: 300 };
    const tl = gsap.timeline({ repeat: -1, repeatDelay: .4 });
    ls.forEach(([l, t], i) => { const len = 270; l.style.strokeDasharray = len; tl.fromTo(l, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: .7, ease: "power2.inOut" }, i * .12); tl.fromTo(t, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: .4 }, .3 + i * .12); });
    tl.to(st, { w: 800, duration: 1.4, ease: "power2.inOut", onUpdate: () => (word.style.fontVariationSettings = `'wght' ${st.w}`) }, .9);
    tl.to(st, { w: 300, duration: 1.4, ease: "power2.inOut", onUpdate: () => (word.style.fontVariationSettings = `'wght' ${st.w}`) }, 2.7);
    tl.to(ls.flat(), { opacity: 0, duration: .4 }, 4.2);
    return { el: s, tl };
  }

  // 3 · Layout: twelve columns rise, then a real product section snaps into the grid
  function layout() {
    const s = svgBox(), cols = [];
    const colX = i => 28 + i * 29.5, colEnd = i => colX(i) + 22;
    for (let i = 0; i < 12; i++) cols.push(mk("rect", { x: colX(i), y: 24, width: 22, height: 252, rx: 3, fill: "rgba(229,72,77,.10)" }, s));
    const L = colX(7), T = 62, W = colEnd(5) - 28, H = W * 3 / 4, B = T + H;
    const pic = photo(s, "assets/learn/headset.webp", 28, T, W, H, 10);
    const txt = (str, x, y, size, weight, fill, extra = {}) => { const t = mk("text", { x, y, "font-family": "Inter", "font-size": size, "font-weight": weight, fill, ...extra }, s); t.textContent = str; return t; };
    const btn = mk("g", {}, s);
    mk("rect", { x: L, y: B - 28, width: 82, height: 28, rx: 14, fill: BLUE }, btn);
    btn.appendChild(txt("Pre-order", L + 41, B - 10, 11, 600, "#fff", { "text-anchor": "middle" }));
    const blocks = [
      pic,
      txt("Halo VR", L, T + 16, 22, 700, INK, { "letter-spacing": "-.5" }),
      txt("Light enough to forget.", L, T + 38, 10.5, 500, "#5b616c"),
      txt("4K for each eye.", L, T + 53, 10.5, 500, "#5b616c"),
      txt("Ships in 5 days.", L, T + 68, 10.5, 500, "#5b616c"),
      btn,
      txt("Two 4K displays and a strap that spreads the weight, so an hour", 28, B + 29, 10, 500, MUTE),
      txt("in feels like ten minutes. Works with the apps you already use.", 28, B + 44, 10, 500, MUTE),
    ];
    const tl = gsap.timeline({ repeat: -1, repeatDelay: .6 });
    tl.fromTo(cols, { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1, duration: .6, stagger: .04, ease: "power3.out" }, 0);
    blocks.forEach((b, i) => tl.fromTo(b, { x: (i % 2 ? 60 : -60), y: 30, opacity: 0, rotation: (i % 2 ? 6 : -6), transformOrigin: "50% 50%" }, { x: 0, y: 0, opacity: 1, rotation: 0, duration: .55, ease: "back.out(1.6)" }, .7 + i * .09));
    tl.to(cols, { opacity: .35, duration: .6 }, 2.2).to(cols, { opacity: 1, duration: .6 }, 3.4);
    tl.to(blocks, { opacity: 0, y: -14, duration: .4, stagger: .03 }, 4.2);
    return { el: s, tl };
  }

  // 4 · Hierarchy: everything starts equal, then the headline leads, the photo supports, the rest go quiet; numbers show the reading order
  function hierarchy() {
    const s = svgBox(), QUIET = "#6b717c";
    mk("rect", { x: 70, y: 21, width: 260, height: 261, rx: 16, fill: "#f5f6f8", stroke: LINE }, s);
    const head = mk("text", { x: 92, y: 61, "font-family": "Inter", "font-size": 14, "font-weight": 600, fill: QUIET, "letter-spacing": "-.4" }, s); head.textContent = "Floors, handled.";
    const pic = photo(s, "assets/learn/vacuum.webp", 92, 76, 216, 96, 10);
    const veil = mk("rect", { x: 92, y: 76, width: 216, height: 96, rx: 10, fill: "#e6e8ec", opacity: .72 }, s);
    const body = ["Maps every room, then finds", "its own way back to the dock."].map((str, i) => { const t = mk("text", { x: 92, y: 196 + i * 15, "font-family": "Inter", "font-size": 10.5, "font-weight": 500, fill: QUIET }, s); t.textContent = str; return t; });
    const btnR = mk("rect", { x: 92, y: 228, width: 96, height: 30, rx: 15, fill: "#dfe2e7" }, s);
    const btnT = mk("text", { x: 140, y: 247, "text-anchor": "middle", "font-family": "Inter", "font-size": 11, "font-weight": 600, fill: QUIET }, s); btnT.textContent = "Shop now";
    const badge = (x, y, n) => { const g = mk("g", { opacity: 0 }, s); mk("circle", { cx: x, cy: y, r: 13, fill: INK }, g); const t = mk("text", { x, y: y + 4.5, "text-anchor": "middle", "font-family": "Inter", "font-weight": 700, "font-size": 13, fill: "#fff" }, g); t.textContent = n; return g; };
    const b1 = badge(350, 53, 1), b2 = badge(350, 124, 2), b3 = badge(208, 243, 3);
    const tl = gsap.timeline({ repeat: -1, repeatDelay: .5 });
    tl.to(head, { attr: { "font-size": 22 }, fill: INK, duration: .6, ease: "power3.inOut" }, .5);
    tl.to(head, { attr: { "font-weight": 750 }, duration: .6, ease: "power3.inOut" }, .5);
    tl.to(veil, { opacity: 0, duration: .5 }, .8);
    tl.to(body, { fill: "#9aa0aa", duration: .5 }, 1.0);
    tl.to(btnR, { fill: BLUE, duration: .4 }, 1.2).to(btnT, { fill: "#fff", duration: .4 }, 1.2);
    [b1, b2, b3].forEach((b, i) => tl.fromTo(b, { opacity: 0, scale: .4, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: .4, ease: "back.out(2.2)" }, 1.7 + i * .35));
    tl.to([b1, b2, b3], { opacity: 0, duration: .3 }, 4.0);
    tl.to(head, { attr: { "font-size": 14, "font-weight": 600 }, fill: QUIET, duration: .5 }, 4.1).to(veil, { opacity: .72, duration: .5 }, 4.1).to(body, { fill: QUIET, duration: .5 }, 4.1).to(btnR, { fill: "#dfe2e7", duration: .5 }, 4.1).to(btnT, { fill: QUIET, duration: .5 }, 4.1);
    return { el: s, tl };
  }

  // 5 · Logos: construction circles draw on a grid, then the mark fills in and the name appears
  function logos() {
    const s = svgBox();
    for (let i = 1; i < 10; i++) { mk("line", { x1: i * 40, x2: i * 40, y1: 0, y2: 300, stroke: "#eef0f3" }, s); }
    for (let j = 1; j < 8; j++) { mk("line", { x1: 0, x2: 400, y1: j * 40, y2: j * 40, stroke: "#eef0f3" }, s); }
    const c1 = mk("circle", { cx: 200, cy: 130, r: 78, fill: "none", stroke: BLUE, "stroke-width": 1.5 }, s);
    const c2 = mk("circle", { cx: 236, cy: 104, r: 44, fill: "none", stroke: BLUE, "stroke-width": 1.5, "stroke-dasharray": "4 5" }, s);
    const mark = mk("path", { d: "M200 52 A78 78 0 1 0 278 130 A44 44 0 0 1 200 52Z", fill: BLUE, opacity: 0 }, s);
    mark.setAttribute("d", "M278 130A78 78 0 1 1 200 52A44 44 0 0 0 278 130Z");
    const dot = mk("circle", { cx: 252, cy: 96, r: 12, fill: "#fff", opacity: 0 }, s);
    const name = mk("text", { x: 200, y: 258, "text-anchor": "middle", "font-family": "Inter", "font-weight": 700, "font-size": 34, fill: INK, "letter-spacing": "-1", opacity: 0 }, s); name.textContent = "nova";
    const tl = gsap.timeline({ repeat: -1, repeatDelay: .5 });
    [c1, c2].forEach((c, i) => { const len = 2 * Math.PI * +c.getAttribute("r"); c.style.strokeDasharray = i ? "4 5" : len; if (!i) tl.fromTo(c, { strokeDashoffset: len }, { strokeDashoffset: 0, duration: .9, ease: "power2.inOut" }, 0); else tl.fromTo(c, { opacity: 0, scale: .6, transformOrigin: "236px 104px" }, { opacity: 1, scale: 1, duration: .6, ease: "back.out(1.8)" }, .6); });
    tl.fromTo(mark, { opacity: 0, scale: .92, transformOrigin: "200px 130px" }, { opacity: 1, scale: 1, duration: .6, ease: "power3.out" }, 1.4);
    tl.to([c1, c2], { opacity: .25, duration: .5 }, 1.5);
    tl.fromTo(dot, { opacity: 0, scale: 0, transformOrigin: "252px 96px" }, { opacity: 1, scale: 1, duration: .45, ease: "back.out(2.4)" }, 1.9);
    tl.fromTo(name, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .5 }, 2.1);
    tl.to([mark, dot, name], { opacity: 0, duration: .4 }, 4.1).to([c1, c2], { opacity: 1, duration: .1 }, 4.5);
    return { el: s, tl };
  }

  // 6 · Mockups: a blank card turns in 3D, one of the site's mockups drops onto it, a light sweeps across (a different one each loop)
  function mockups() {
    const wrap = document.createElement("div"); wrap.className = "lf lf-mock";
    wrap.innerHTML = `<div class="mk-stage"><div class="mk-card"><div class="mk-art"></div><div class="mk-sheen"></div></div><div class="mk-shadow"></div></div>`;
    const card = wrap.querySelector(".mk-card"), art = wrap.querySelector(".mk-art"), sheen = wrap.querySelector(".mk-sheen"), sh = wrap.querySelector(".mk-shadow");
    // three of the site's own mockups take turns, one per loop; the card takes each picture's shape so none is cropped
    const SHOTS = [["hoodie-mockup", 1600 / 2132], ["magazine-cover-mockup", 1600 / 2285], ["business-card-mockup", 1600 / 2339]];
    SHOTS.forEach(([n]) => { const im = new Image(); im.src = `previews/md/${n}.webp`; });
    let shot = -1;
    const next = () => { shot = (shot + 1) % SHOTS.length; const [n, r] = SHOTS[shot]; art.style.backgroundImage = `url("previews/md/${n}.webp")`; card.style.aspectRatio = r; };
    const tl = gsap.timeline({ repeat: -1, repeatDelay: .4 });
    tl.call(next, null, 0);
    tl.fromTo(card, { rotationY: -38, rotationX: 14, y: 10 }, { rotationY: -14, rotationX: 8, y: 0, duration: 1.2, ease: "power3.out" }, 0);
    tl.fromTo(art, { opacity: 0, scale: 1.25, y: -30 }, { opacity: 1, scale: 1, y: 0, duration: .6, ease: "power3.out" }, .7);
    tl.fromTo(sheen, { xPercent: -140 }, { xPercent: 140, duration: .9, ease: "power2.inOut" }, 1.3);
    tl.to(card, { rotationY: 16, rotationX: 6, duration: 1.8, ease: "sine.inOut" }, 1.6);
    tl.to(sh, { scaleX: .9, duration: 1.8, ease: "sine.inOut" }, 1.6);
    tl.to(art, { opacity: 0, duration: .35 }, 3.8);
    return { el: wrap, tl };
  }

  window.LearnFigs = { colour, type, layout, hierarchy, logos, mockups };
})();
