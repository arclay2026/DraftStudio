/* =====================================================================
   DRAFTY LABS — WATERMARK STUDIO
   Puts a watermark on images, many at once, entirely in the browser:
   nothing is uploaded. The mark is typed text, or a logo the visitor
   drops in, turned one colour (white by default) with its background
   taken out, then laid over the image as a pattern.
   - A logo with transparency keeps its shape from its alpha. A logo on
     a plain background has that colour keyed out (the border pixels say
     what the background is), with a slider for how much is taken.
   - Sizes are a share of the image's shorter side, so the preview and
     the full-size file look the same, and portrait and landscape
     photos match in a batch.
   - The mark (with its soft shadow) is drawn once as a small stamp,
     then tiled, so big photos stay quick.
   - New files are drawn fresh on a canvas, so location and camera
     details don't come along.
   site.js calls window.WatermarkStudio(kit) with its shared helpers.
   ===================================================================== */
(function () {
  "use strict";

  const KEY = "ds-wm", LOGO_KEY = "ds-wm-logo", MAX_FILES = 60;
  const SAMPLE = "previews/hoodie-mockup.jpg";
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const MAX_AREA = isIOS ? 16777216 : 100000000;
  // On a phone the share sheet saves straight to the gallery ("Save Image"); a download lands in Files
  const PHONE = (() => {
    try { return !!(navigator.share && navigator.canShare) && matchMedia("(pointer: coarse)").matches && navigator.canShare({ files: [new File(["x"], "x.jpg", { type: "image/jpeg" })] }); }
    catch (e) { return false; }
  })();
  // apps that open links in their own browser, where downloads often go nowhere
  const IN_APP = /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat|Pinterest/i.test(navigator.userAgent);

  // How each pattern lays the mark out. Each one remembers its own size.
  const LAYOUTS = {
    diagonal: { size: 4,   tiled: true,  angled: true },
    grid:     { size: 3.5, tiled: true,  angled: false },
    mesh:     { size: 2.2, tiled: true,  angled: true },
    band:     { size: 4,   tiled: true,  angled: true },
    centre:   { size: 14,  tiled: false, angled: true },
    corner:   { size: 3.5, tiled: false, angled: false }
  };
  const FONTS = {
    clean:  { css: px => `600 ${px}px Inter, sans-serif` },
    serif:  { css: px => `italic 400 ${px}px "DM Serif Display", serif` },
    bold:   { css: px => `800 ${px}px Inter, sans-serif` },
    spaced: { css: px => `600 ${px}px Inter, sans-serif`, upper: true, track: .26 },
    mono:   { css: px => `500 ${px}px "JetBrains Mono", monospace` }
  };
  // Ready-made looks: a pattern with its size, strength and spacing (the mark and colour stay yours)
  const LOOKS = [
    { name: "Classic",   layout: "diagonal", size: 4,   opacity: 38, spacing: 100, angle: -30, shadow: true },
    { name: "Subtle",    layout: "mesh",     size: 2,   opacity: 22, spacing: 70,  angle: -30, shadow: false },
    { name: "Strong",    layout: "diagonal", size: 6.5, opacity: 60, spacing: 55,  angle: -30, shadow: true },
    { name: "Statement", layout: "centre",   size: 16,  opacity: 55, spacing: 100, angle: 0,   shadow: true },
    { name: "Ribbon",    layout: "band",     size: 4,   opacity: 90, spacing: 90,  angle: -30, shadow: false },
    { name: "Signature", layout: "corner",   size: 3.5, opacity: 85, spacing: 100, angle: 0,   shadow: true }
  ];
  const DEF = {
    mode: "text", text: "© " + (((window.DS_I18N || {}).strings || {})["Your name"] || "Your name"), font: "clean", layout: "diagonal",
    sizes: Object.fromEntries(Object.entries(LAYOUTS).map(([k, v]) => [k, v.size])),
    opacity: 38, angle: -30, spacing: 100, colour: "white", custom: "#ff4f9a", shadow: true, corner: "br", cut: 18, fmt: "original"
  };
  const FORMATS = { jpg: ["image/jpeg", "jpg"], png: ["image/png", "png"], webp: ["image/webp", "webp"] };

  /* ---------- Small helpers ---------- */
  const extOf = n => (n.match(/\.([^.]+)$/) || [, ""])[1].toLowerCase();
  const baseName = n => n.replace(/\.[^.]+$/, "") || "image";
  const toBlob = (c, type, q) => new Promise(r => { try { c.toBlob(r, type, q); } catch (e) { r(null); } });
  const tick = () => new Promise(r => setTimeout(r, 0));
  const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const imageish = f => /^image\//.test(f.type) || /^(jpe?g|png|webp|avif|gif|bmp|svg|heic|heif|tiff?)$/.test(extOf(f.name));
  const hexRGB = h => (h.replace("#", "").match(/\w\w/g) || ["ff", "ff", "ff"]).map(v => parseInt(v, 16));
  const lightness = h => { const [r, g, b] = hexRGB(h); return (r * .299 + g * .587 + b * .114) / 255; };

  /* ---------- Reading images ---------- */
  // createImageBitmap honours a photo's rotation (EXIF); <img> is the fallback (SVG, older Safari, HEIC in Safari)
  async function decode(file) {
    const svg = file.type === "image/svg+xml" || extOf(file.name) === "svg";
    if (!svg && window.createImageBitmap) {
      try {
        const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
        return { src: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close && bmp.close() };
      } catch (e) { /* fall through */ }
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async"; img.src = url;
    try { await img.decode(); } catch (e) { URL.revokeObjectURL(url); throw new Error("open"); }
    let w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) { w = 1200; h = 1200; }
    if (svg && Math.max(w, h) < 1200) { const s = 1200 / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
    return { src: img, w, h, done: () => URL.revokeObjectURL(url) };
  }
  // a smaller copy for the preview and the looks (big reductions in halves, so detail doesn't shimmer)
  function shrink(src, sw, sh, max) {
    const s = Math.min(1, max / Math.max(sw, sh));
    let cur = src, cw = sw, ch = sh;
    const w = Math.max(1, Math.round(sw * s)), h = Math.max(1, Math.round(sh * s));
    while (cw / w > 2.2) {
      const t = canvas(Math.max(w, cw / 2), Math.max(h, ch / 2)), x = t.getContext("2d");
      x.imageSmoothingQuality = "high"; x.drawImage(cur, 0, 0, t.width, t.height);
      cur = t; cw = t.width; ch = t.height;
    }
    const c = canvas(w, h), x = c.getContext("2d");
    x.imageSmoothingQuality = "high"; x.drawImage(cur, 0, 0, w, h);
    return c;
  }

  /* ---------- The logo, turned into a mark ---------- */
  // Keeps the pixels to re-key when the slider moves; gives back a white mask, trimmed to the logo
  function readLogo(src, w, h) {
    const s = Math.min(1, 1400 / Math.max(w, h));
    const c = canvas(w * s, h * s), x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(src, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height);
    const p = d.data, W = c.width, H = c.height;
    let see = 0; for (let i = 3; i < p.length; i += 4) if (p[i] < 250) see++;
    const keyed = see < p.length / 4 * .01;   // fewer than 1% see-through pixels: it has a background
    let bg = [255, 255, 255];
    if (keyed) {
      // the background is whatever colour the edge pixels mostly are
      const edge = [];
      for (let i = 0; i < W; i++) edge.push(i, i + (H - 1) * W);
      for (let j = 0; j < H; j++) edge.push(j * W, j * W + W - 1);
      const ch = k => edge.map(e => p[e * 4 + k]).sort((a, b) => a - b)[edge.length >> 1];
      bg = [ch(0), ch(1), ch(2)];
    }
    return { data: d, W, H, keyed, bg, preview: c };
  }
  function logoMask(L, cut) {
    const { W, H } = L, p = L.data.data, out = new ImageData(W, H), o = out.data;
    const t = cut / 100 * .5, soft = .07, [br, bgc, bb] = L.bg;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      let a;
      if (L.keyed) {
        const d = Math.sqrt((p[i] - br) ** 2 + (p[i + 1] - bgc) ** 2 + (p[i + 2] - bb) ** 2) / 441.7;
        a = Math.max(0, Math.min(1, (d - t) / soft)) * 255;
      } else a = p[i + 3];
      o[i] = o[i + 1] = o[i + 2] = 255; o[i + 3] = a;
      if (a > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return null;
    const full = canvas(W, H); full.getContext("2d").putImageData(out, 0, 0);
    const m = canvas(x1 - x0 + 1, y1 - y0 + 1);
    m.getContext("2d").drawImage(full, x0, y0, m.width, m.height, 0, 0, m.width, m.height);
    return m;
  }

  /* ---------- Drawing the watermark ---------- */
  const markColour = S => S.colour === "dark" ? "#17181c" : S.colour === "custom" ? S.custom : "#ffffff";
  // The mark as a stamp: the text or logo in its colour, with room for its soft shadow
  function stamp(S, mask, px) {
    const col = markColour(S), light = lightness(col) > .55;
    const pad = Math.ceil(px * .35);
    let art;
    if (S.mode === "logo") {
      if (!mask) return null;
      const h = Math.max(4, px * 1.3), w = mask.width / mask.height * h;
      art = canvas(w, h);
      const x = art.getContext("2d");
      x.imageSmoothingQuality = "high"; x.drawImage(mask, 0, 0, art.width, art.height);
      x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, art.width, art.height);
    } else {
      const F = FONTS[S.font] || FONTS.clean;
      const text = (F.upper ? S.text.toUpperCase() : S.text).trim();
      if (!text) return null;
      const m = canvas(1, 1).getContext("2d"); m.font = F.css(px);
      const chars = [...text], track = (F.track || 0) * px;
      const widths = chars.map(c => m.measureText(c).width);
      const w = F.track ? widths.reduce((a, b) => a + b, 0) + track * (chars.length - 1) : m.measureText(text).width;
      art = canvas(w + 2, px * 1.3);
      const x = art.getContext("2d");
      x.font = F.css(px); x.fillStyle = col; x.textBaseline = "middle";
      const y = art.height / 2 + px * .04;
      if (F.track) { let cx = 1; chars.forEach((c, i) => { x.fillText(c, cx, y); cx += widths[i] + track; }); }
      else x.fillText(text, 1, y);
    }
    const st = canvas(art.width + pad * 2, art.height + pad * 2), x = st.getContext("2d");
    if (S.shadow) {
      x.shadowColor = light ? "rgba(0,0,0,.42)" : "rgba(255,255,255,.5)";
      x.shadowBlur = Math.max(1.5, px * .16); x.shadowOffsetY = Math.max(.5, px * .03);
    }
    x.drawImage(art, pad, pad);
    return { c: st, pad, w: art.width, h: art.height, light };
  }

  // Lays the stamp over a W×H picture already drawn on x
  function paint(x, W, H, S, mask) {
    const base = Math.min(W, H), lay = LAYOUTS[S.layout] ? S.layout : "diagonal";
    const px = Math.max(3, (S.sizes[lay] || LAYOUTS[lay].size) / 100 * base);
    const st = stamp(S, mask, px);
    if (!st) return;
    const { c, pad, w, h } = st, sp = S.spacing / 100;
    const at = (cx, cy) => x.drawImage(c, cx - w / 2 - pad, cy - h / 2 - pad);
    x.save();
    x.globalAlpha = S.opacity / 100;
    if (lay === "corner") {
      const m = base * .045;
      const cx = S.corner.includes("l") ? m + w / 2 : W - m - w / 2, cy = S.corner.includes("t") ? m + h / 2 : H - m - h / 2;
      at(cx, cy);
    } else if (lay === "centre") {
      x.translate(W / 2, H / 2); x.rotate(S.angle * Math.PI / 180); at(0, 0);
    } else {
      x.translate(W / 2, H / 2);
      x.rotate((LAYOUTS[lay].angled ? S.angle : 0) * Math.PI / 180);
      const L = Math.hypot(W, H) / 2 + Math.max(w, h);
      if (lay === "band") {
        const bh = h * 2.3, gx = w + Math.max(w * sp * .5, h * 1.6);
        x.save(); x.globalAlpha = Math.min(1, S.opacity / 100) * .5;
        x.fillStyle = st.light ? "#101114" : "#ffffff"; x.fillRect(-L, -bh / 2, L * 2, bh); x.restore();
        for (let i = -Math.ceil(L / gx); i <= Math.ceil(L / gx); i++) at(i * gx, 0);
      } else {
        const mesh = lay === "mesh";
        const gx = w + (mesh ? w * sp * .45 + h * .8 : w * sp + h * 1.2);
        const gy = h * (mesh ? 1.5 + sp * .9 : 2 + sp * 1.7);
        const stagger = lay !== "grid";
        const R = Math.ceil(L / gy), C = Math.ceil(L / gx) + 1;
        for (let r = -R; r <= R; r++) {
          const off = stagger && (r & 1) ? gx / 2 : 0;
          for (let k = -C; k <= C; k++) at(k * gx + off, r * gy);
        }
      }
    }
    x.restore();
  }

  const save = (blob, name) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    // Safari on iPhone asks "Download?" first: the file has to outlive that question
    setTimeout(() => URL.revokeObjectURL(a.href), 120000);
  };

  /* ---------- Zip (stored: images are already compressed) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [], d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const put = (v, fields) => fields.forEach(([o, x, n]) => n === 4 ? v.setUint32(o, x, true) : v.setUint16(o, x, true));
    let off = 0;
    for (const f of files) {
      const data = new Uint8Array(await f.blob.arrayBuffer()), name = enc.encode(f.name), crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      put(lh, [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, time, 2], [12, date, 2], [14, crc, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length, 2], [28, 0, 2]]);
      parts.push(lh, name, data);
      const ch = new DataView(new ArrayBuffer(46));
      put(ch, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, time, 2], [14, date, 2], [16, crc, 4], [20, data.length, 4], [24, data.length, 4], [28, name.length, 2],
        [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]]);
      central.push(ch, name);
      off += 30 + name.length + data.length;
    }
    const size = central.reduce((s, p) => s + p.byteLength, 0), end = new DataView(new ArrayBuffer(22));
    put(end, [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, size, 4], [16, off, 4], [20, 0, 2]]);
    return new Blob([...parts, ...central, end], { type: "application/zip" });
  }

  /* ---------- The tool ---------- */
  window.WatermarkStudio = async function (kit) {
    const { $, $$, toast } = kit;
    const root = $("[data-wm]");
    if (!root) return;

    let S = JSON.parse(JSON.stringify(DEF));
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
      Object.assign(S, saved, { sizes: Object.assign({}, DEF.sizes, saved.sizes || {}) });
    } catch (e) {}
    // an untouched default mark follows the page language
    if (/^© (Your name|Votre nom|Tu nombre|Seu nome|اسمك|你的名字)$/.test(S.text)) S.text = DEF.text;
    if (!LAYOUTS[S.layout]) S.layout = DEF.layout;
    if (!FONTS[S.font]) S.font = DEF.font;
    const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

    // which formats this browser can really write (a browser without WebP hands back a PNG)
    const probe = canvas(2, 2), can = {};
    for (const [k, [type]] of Object.entries(FORMATS)) { const b = await toBlob(probe, type, .8); can[k] = !!b && b.type === type; }
    $$("[data-k='fmt'] option", root).forEach(o => { if (o.value !== "original" && !can[o.value]) o.remove(); });
    if (S.fmt !== "original" && !can[S.fmt]) S.fmt = "original";

    const view = $("[data-wm-canvas]", root), info = $("[data-wm-info]", root), strip = $("[data-wm-strip]", root);
    const input = $("[data-wm-input]", root), logoInput = $("[data-wm-logo-input]", root);
    const dl = $("[data-wm-dl]", root), dlLabel = $("[data-wm-dl] span", root), looksEl = $("[data-wm-looks]", root);
    const chipSrc = $("[data-wm-logo-src]", root), chipOut = $("[data-wm-logo-out]", root);
    let files = [], seq = 0, cur = null, busy = false;
    // finished photos waiting for a tap on Save (the share sheet needs a fresh tap after the work)
    let ready = null;
    const readyKey = () => JSON.stringify(S) + "|" + files.map(f => f.id).join(",");
    const fresh = () => !!ready && ready.key === readyKey() && ready.mask === mask;
    // Phones: the share sheet only opens straight from a tap, and making the photos can take longer than the
    // phone allows. So the photos are made in the background as soon as things settle, and a tap on Save hands
    // them over at once. (Up to 12 photos; more than that are made on the tap as before.)
    let warmT = 0, warmGen = 0;
    const warm = () => {
      if (!PHONE) return;
      clearTimeout(warmT); const gen = ++warmGen;
      if (fresh() || busy || !files.length || files.length > 12 || (S.mode === "logo" ? !mask : !S.text.trim())) return;
      warmT = setTimeout(async () => {
        const key = readyKey(), m = mask, list = files.slice(), out = [];
        for (const f of list) {
          if (gen !== warmGen || busy) return;
          try { out.push(await makeOne(f)); } catch (e) { return; }
          await tick();
        }
        if (gen === warmGen && !busy && key === readyKey() && m === mask) ready = { out, key, mask: m };
      }, 700);
    };
    let sample = null, logo = null, mask = null;   // logo: the pixels read from the file; mask: the white mark made from them

    /* -- the logo: read, keyed, kept for next time -- */
    function showLogo() {
      const has = !!mask;
      root.classList.toggle("has-logo", has);
      chipSrc.innerHTML = ""; chipOut.innerHTML = "";
      if (logo) { const p = logo.preview; const c = canvas(p.width, p.height); c.getContext("2d").drawImage(p, 0, 0); chipSrc.append(c); }
      else if (has) { const c = canvas(mask.width, mask.height); const x = c.getContext("2d"); x.drawImage(mask, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = "#17181c"; x.fillRect(0, 0, c.width, c.height); chipSrc.append(c); }
      if (has) {
        const c = canvas(mask.width, mask.height), x = c.getContext("2d"), col = markColour(S);
        x.drawImage(mask, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
        chipOut.append(c);
        chipOut.closest(".wm-chip").classList.toggle("is-light", lightness(col) <= .55);
      }
      root.classList.toggle("is-keyed", !!(logo && logo.keyed));
    }
    function remask() {
      if (!logo) return;
      mask = logoMask(logo, S.cut);
      if (!mask) toast("Nothing was left of the logo. Lower the background removal.");
      try {
        const url = mask ? mask.toDataURL("image/png") : "";
        if (url && url.length < 1500000) localStorage.setItem(LOGO_KEY, url); else localStorage.removeItem(LOGO_KEY);
      } catch (e) {}
      showLogo();
    }
    async function addLogo(file) {
      if (!file || !imageish(file)) return toast("That file isn't an image");
      try {
        const pic = await decode(file);
        logo = readLogo(pic.src, pic.w, pic.h); pic.done();
        S.mode = "logo"; store();
        remask(); refresh();
      } catch (e) { toast("That logo couldn't be opened. Try a PNG, JPG or SVG."); }
    }
    try {
      const url = localStorage.getItem(LOGO_KEY);
      if (url) { const im = new Image(); im.src = url; await im.decode(); mask = canvas(im.naturalWidth, im.naturalHeight); mask.getContext("2d").drawImage(im, 0, 0); }
    } catch (e) { mask = null; }
    showLogo();

    /* -- settings UI -- */
    const field = k => $(`[data-k="${k}"]`, root);
    const size = () => S.sizes[S.layout];
    const WHEN = {
      text: () => S.mode === "text", logo: () => S.mode === "logo", keyed: () => S.mode === "logo" && !!(logo && logo.keyed),
      corner: () => S.layout === "corner", angled: () => LAYOUTS[S.layout].angled, tiled: () => LAYOUTS[S.layout].tiled, custom: () => S.colour === "custom"
    };
    function paintUI() {
      $$("[data-set]", root).forEach(b => b.setAttribute("aria-pressed", String(S[b.dataset.set] === b.dataset.v)));
      $$("[data-when]", root).forEach(el => { el.hidden = !WHEN[el.dataset.when](); });
      const t = field("text"); if (document.activeElement !== t) t.value = S.text;
      field("size").value = size(); field("opacity").value = S.opacity; field("angle").value = S.angle; field("spacing").value = S.spacing; field("cut").value = S.cut;
      field("custom").value = S.custom; field("shadow").checked = S.shadow; field("fmt").value = S.fmt;
      const sw = field("custom").closest(".qs-color"); sw.style.setProperty("--sw", S.custom); $("span", sw).textContent = S.custom.toUpperCase();
      outs();
      $$("[data-look]", looksEl).forEach(b => {
        const L = LOOKS[+b.dataset.look];
        b.setAttribute("aria-pressed", String(L.layout === S.layout && L.size === size() && L.opacity === S.opacity && L.spacing === S.spacing && (!LAYOUTS[L.layout].angled || L.angle === S.angle) && L.shadow === S.shadow));
      });
      field("fmt").dispatchEvent(new Event("sync"));
    }
    function outs() {
      const o = (k, v) => { const el = $(`[data-out-for="${k}"]`, root); if (el) el.textContent = v; };
      o("size", (+size()).toFixed(size() < 10 ? 1 : 0).replace(/\.0$/, "") + "%"); o("opacity", S.opacity + "%");
      o("angle", (S.angle < 0 ? "−" + -S.angle : S.angle) + "°"); o("spacing", S.spacing + "%"); o("cut", S.cut + "%");
    }

    let raf = 0, looksWait = 0;
    const refresh = (looksToo = true) => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); });
      if (looksToo) { clearTimeout(looksWait); looksWait = setTimeout(renderLooks, 140); }
      paintUI();
    };
    const changed = (looksToo = true) => { store(); refresh(looksToo); if (ready) drawStrip(); warm(); };

    root.addEventListener("click", e => {
      const s = e.target.closest("[data-set]");
      if (s) {
        const k = s.dataset.set, v = s.dataset.v;
        S[k] = v;
        if (k === "mode" && v === "logo" && !mask) setTimeout(() => logoInput.click(), 0);
        if (k === "font") document.fonts.load(FONTS[v].css(40)).then(() => refresh()).catch(() => {});
        if (k === "colour") showLogo();
        return changed();
      }
      const lk = e.target.closest("[data-look]");
      if (lk) {
        const L = LOOKS[+lk.dataset.look];
        Object.assign(S, { layout: L.layout, opacity: L.opacity, spacing: L.spacing, shadow: L.shadow });
        if (LAYOUTS[L.layout].angled) S.angle = L.angle;
        S.sizes[L.layout] = L.size;
        return changed(false);
      }
      // the picker's own click comes back through here too: leave that one alone, or it gets cancelled
      if (e.target !== logoInput && e.target.closest("[data-wm-logo-pick]")) { e.preventDefault(); logoInput.click(); }
    });
    root.addEventListener("input", e => {
      const k = e.target.dataset && e.target.dataset.k;
      if (!k) return;
      if (k === "text") { S.text = e.target.value.slice(0, 60); return changed(); }
      if (k === "custom") { S.custom = e.target.value; showLogo(); return changed(); }
      if (k === "shadow") { S.shadow = e.target.checked; return changed(); }
      if (k === "fmt") { S.fmt = e.target.value; return store(); }
      const v = parseFloat(e.target.value); if (!isFinite(v)) return;
      if (k === "size") S.sizes[S.layout] = Math.round(v * 2) / 2;
      else if (k === "cut") { S.cut = Math.round(v); store(); outs(); clearTimeout(cutWait); cutWait = setTimeout(() => { remask(); refresh(); }, 60); return; }
      else S[k] = Math.round(v);
      changed();
    });
    root.addEventListener("change", e => { if (e.target.dataset && e.target.dataset.k === "fmt") { S.fmt = e.target.value; store(); } });
    let cutWait = 0;
    $("[data-wm-reset]", root).addEventListener("click", () => {
      const keep = { mode: S.mode, text: S.text, fmt: S.fmt };
      S = Object.assign(JSON.parse(JSON.stringify(DEF)), keep);
      showLogo(); changed();
    });

    /* -- images -- */
    const ICON_X = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg>`;
    const ICON_ADD = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;
    function drawStrip() {
      strip.innerHTML = files.map(f => `<div class="wm-thumb${f === cur ? " is-on" : ""}" data-id="${f.id}"><button type="button" class="wm-pick" data-tip="${f.file.name.replace(/"/g, "&quot;")}" aria-label="Show ${f.file.name.replace(/"/g, "&quot;")}"><img src="${f.thumb}" alt=""></button><button type="button" class="wm-x" aria-label="Remove">${ICON_X}</button></div>`).join("")
        + `<button type="button" class="wm-add" data-wm-pick>${ICON_ADD}<span>${files.length ? "Add" : "Add your images"}</span></button>`;
      root.classList.toggle("has-files", files.length > 0);
      dl.disabled = busy;
      if (ready && !fresh()) ready = null;
      const arrow = $(".arr path", dl); if (arrow) arrow.setAttribute("d", files.length ? "M12 4v12M6 11l6 6 6-6M5 20h14" : "M12 5v14M5 12h14");
      dl.classList.toggle("is-again", !!(ready && ready.again && fresh()));
      dlLabel.textContent = !files.length ? "Add images"
        : PHONE && ready && ready.again && fresh() ? "Tap again to save"
        : PHONE ? (files.length > 1 ? `Save ${files.length} photos` : "Save photo")
        : files.length > 1 ? "Download all (.zip)" : "Download";
      warm();
    }
    function add(fl) {
      const pick = [...fl].filter(imageish), skipped = fl.length - pick.length, room = MAX_FILES - files.length;
      if (pick.length > room) toast(`Up to ${MAX_FILES} images at a time`);
      const fresh = pick.slice(0, Math.max(0, room)).map(file => ({ id: ++seq, file, thumb: URL.createObjectURL(file) }));
      files.push(...fresh);
      if (skipped) toast(skipped === 1 ? "That file isn't an image" : `${skipped} files weren't images`);
      if (fresh.length) select(fresh[0]); else drawStrip();
    }
    async function select(f) {
      cur = f; drawStrip();
      if (!f.prev) {
        try { const pic = await decode(f.file); f.prev = shrink(pic.src, pic.w, pic.h, 1800); f.w = pic.w; f.h = pic.h; pic.done(); }
        catch (e) {
          const heic = /^hei[cf]$/.test(extOf(f.file.name)) || /hei[cf]/.test(f.file.type);
          toast(heic ? "iPhone HEIC photos only open in Safari. Try this page in Safari." : "That image couldn't be opened.");
          files = files.filter(x => x !== f); URL.revokeObjectURL(f.thumb);
          return select(files[files.length - 1] || null);
        }
        // keep the decoded copies of a few images only
        files.filter(x => x.prev && x !== f).slice(0, -3).forEach(x => { x.prev = null; });
      }
      if (cur === f) refresh();
    }
    strip.addEventListener("click", e => {
      const th = e.target.closest(".wm-thumb");
      if (!th) return;
      const f = files.find(x => x.id === +th.dataset.id); if (!f) return;
      if (e.target.closest(".wm-x")) {
        const i = files.indexOf(f);
        files.splice(i, 1); URL.revokeObjectURL(f.thumb);
        if (cur === f) return select(files[Math.min(i, files.length - 1)] || null).then(() => { if (!files.length) refresh(); });
        return drawStrip();
      }
      if (f !== cur) select(f);
    });
    root.addEventListener("click", e => { if (e.target.closest("[data-wm-pick]")) input.click(); });
    input.addEventListener("change", () => { add(input.files); input.value = ""; });
    logoInput.addEventListener("change", () => { addLogo(logoInput.files[0]); logoInput.value = ""; });
    $("[data-wm-clear]", root).addEventListener("click", () => {
      files.forEach(f => URL.revokeObjectURL(f.thumb)); files = []; cur = null; drawStrip(); refresh();
    });
    // Drag and drop: onto the logo card it becomes the logo, anywhere else the images join the batch
    let depth = 0;
    const isFiles = e => e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files");
    addEventListener("dragenter", e => { if (!isFiles(e)) return; e.preventDefault(); depth++; root.classList.add("is-drag"); });
    addEventListener("dragleave", e => { if (!isFiles(e)) return; if (--depth <= 0) { depth = 0; root.classList.remove("is-drag"); } });
    addEventListener("dragover", e => { if (!isFiles(e)) return; e.preventDefault(); $$("[data-wm-logo-drop]", root).forEach(z => z.classList.toggle("is-over", z.contains(e.target))); });
    addEventListener("drop", e => {
      if (!isFiles(e)) return;
      e.preventDefault(); depth = 0; root.classList.remove("is-drag");
      $$("[data-wm-logo-drop]", root).forEach(z => z.classList.remove("is-over"));
      const fl = e.dataTransfer.files; if (!fl.length) return;
      if (e.target.closest && e.target.closest("[data-wm-logo-drop]")) addLogo(fl[0]); else add(fl);
    });
    addEventListener("paste", e => {
      if (e.target.closest && e.target.closest("input, textarea, [contenteditable]")) return;
      const fl = [...((e.clipboardData && e.clipboardData.files) || [])];
      if (!fl.length) return;
      e.preventDefault();
      add(fl.map((f, i) => f.name && f.name !== "image.png" ? f : new File([f], `pasted-image${fl.length > 1 ? "-" + (i + 1) : ""}.${(f.type.split("/")[1] || "png").replace("jpeg", "jpg")}`, { type: f.type })));
    });

    /* -- the preview and the looks -- */
    const picture = () => cur && cur.prev ? cur.prev : sample;
    function render() {
      const pic = picture();
      root.classList.toggle("is-sample", !cur);
      if (!pic) return;
      const box = view.parentElement, dpr = Math.min(2, devicePixelRatio || 1);
      const maxW = box.clientWidth, maxH = Math.max(320, innerHeight * .72);
      const s = Math.min(maxW / pic.width, maxH / pic.height);
      const cw = Math.round(pic.width * s), ch = Math.round(pic.height * s);
      const pw = Math.min(pic.width, Math.round(cw * dpr)), ph = Math.round(pw * pic.height / pic.width);
      if (view.width !== pw || view.height !== ph) { view.width = pw; view.height = ph; }
      view.style.width = cw + "px"; view.style.height = ch + "px";
      const x = view.getContext("2d");
      x.clearRect(0, 0, pw, ph); x.imageSmoothingQuality = "high"; x.drawImage(pic, 0, 0, pw, ph);
      paint(x, pw, ph, S, mask);
      const w = cur ? cur.w : 1600, h = cur ? cur.h : 2132;
      info.textContent = cur ? `${cur.file.name} · ${w} × ${h}` : "Sample photo";
      const empty = S.mode === "logo" ? !mask : !S.text.trim();
      root.classList.toggle("is-empty-mark", empty);
      if (empty) $("[data-wm-nomark]", root).textContent = S.mode === "logo" ? "Add your logo to see it here" : "Type your watermark to see it here";
    }
    let lookSrc = null, lookFor = null;
    function renderLooks() {
      const pic = picture(); if (!pic) return;
      if (lookFor !== pic) { lookSrc = shrink(pic, pic.width, pic.height, 360); lookFor = pic; }
      $$("[data-look]", looksEl).forEach(b => {
        const L = LOOKS[+b.dataset.look], c = $("canvas", b);
        // a 4:5 crop from the middle, the same as the tile
        const aw = lookSrc.width, ah = lookSrc.height, r = 4 / 5;
        let sw = aw, sh = aw / r; if (sh > ah) { sh = ah; sw = ah * r; }
        c.width = Math.round(sw); c.height = Math.round(sh);
        const x = c.getContext("2d");
        x.drawImage(lookSrc, (aw - sw) / 2, (ah - sh) / 2, sw, sh, 0, 0, c.width, c.height);
        const T = Object.assign({}, S, { layout: L.layout, opacity: L.opacity, spacing: L.spacing, shadow: L.shadow, angle: LAYOUTS[L.layout].angled ? L.angle : S.angle, sizes: Object.assign({}, S.sizes, { [L.layout]: L.size }) });
        // the looks are small: base the sizes on the whole picture so they read the same as the big one
        x.save(); x.translate(-(aw - sw) / 2, -(ah - sh) / 2); paint(x, aw, ah, T, mask); x.restore();
      });
    }
    looksEl.innerHTML = LOOKS.map((L, i) => `<button type="button" class="wm-look" data-look="${i}" data-tip="${L.name}"><span><canvas></canvas></span><small>${L.name}</small></button>`).join("");
    addEventListener("resize", () => refresh(false));

    /* -- downloading -- */
    function outFormat(f) {
      if (S.fmt !== "original") return S.fmt;
      const t = f.file.type, e = extOf(f.file.name);
      if (/png/.test(t) || e === "png") return "png";
      if ((/webp/.test(t) || e === "webp") && can.webp) return "webp";
      return "jpg";
    }
    async function makeOne(f) {
      const pic = await decode(f.file);
      try {
        let w = pic.w, h = pic.h;
        if (w * h > MAX_AREA) { const k = Math.sqrt(MAX_AREA / (w * h)); w = Math.floor(w * k); h = Math.floor(h * k); }
        const fmt = outFormat(f), [type, ext] = FORMATS[fmt];
        const c = canvas(w, h), x = c.getContext("2d");
        if (fmt === "jpg") { x.fillStyle = "#ffffff"; x.fillRect(0, 0, w, h); }
        x.imageSmoothingQuality = "high"; x.drawImage(pic.src, 0, 0, w, h);
        paint(x, w, h, S, mask);
        const blob = await toBlob(c, type, fmt === "png" ? undefined : .92);
        if (!blob) throw new Error("encode");
        return { name: `${baseName(f.file.name)}-watermarked.${ext}`, blob };
      } finally { pic.done(); }
    }
    const asFiles = out => out.map(o => new File([o.blob], o.name, { type: o.blob.type }));
    // hand the photos to the share sheet; false when this browser won't take them
    async function share(out) {
      const list = asFiles(out);
      if (!navigator.canShare({ files: list })) return false;
      try { await navigator.share({ files: list }); if (ready) ready.again = false; }
      catch (e) {
        if (e.name === "AbortError") return true;             // the sheet was closed: the photos stay ready
        if (e.name === "NotAllowedError") { if (ready) ready.again = true; toast(out.length > 1 ? "Your photos are ready. Tap the button again to save them." : "Your photo is ready. Tap the button again to save it."); return true; }
        return false;
      }
      return true;
    }
    async function download(out) {
      if (out.length === 1) save(out[0].blob, out[0].name);
      else {
        const seen = {};
        out.forEach(o => { const k = o.name.toLowerCase(); if (seen[k]) o.name = o.name.replace(/(\.[^.]+)$/, ` (${++seen[k]})$1`); else seen[k] = 1; });
        save(await zip(out), "watermarked-images.zip");
      }
      if (IN_APP) toast("If nothing downloads, open this page in Chrome or Safari.");
    }
    dl.addEventListener("click", async () => {
      if (!files.length) return input.click();
      if (S.mode === "logo" ? !mask : !S.text.trim()) return toast(S.mode === "logo" ? "Add your logo first" : "Type your watermark first");
      // photos already made with these settings: straight to the share sheet, inside this tap
      if (fresh()) { if (!(await share(ready.out))) await download(ready.out); drawStrip(); return; }
      busy = true; dl.disabled = true; dl.classList.add("is-busy");
      const out = [], fails = [];
      for (let i = 0; i < files.length; i++) {
        dlLabel.textContent = files.length > 1 ? `Watermarking… ${i + 1} of ${files.length}` : "Watermarking…";
        dl.style.setProperty("--p", (i / files.length * 100).toFixed(1) + "%");
        try { out.push(await makeOne(files[i])); } catch (e) { fails.push(files[i].file.name); }
        await tick();
      }
      dl.style.setProperty("--p", "100%");
      try {
        if (out.length && PHONE) { ready = { out, key: readyKey(), mask }; if (!(await share(out))) { ready = null; await download(out); } }
        else if (out.length) await download(out);
      } catch (e) { toast("Couldn't make the zip. Try fewer images at a time."); }
      if (fails.length) toast(fails.length === 1 ? `Couldn't watermark ${fails[0]}` : `${fails.length} images couldn't be watermarked`);
      busy = false; dl.classList.remove("is-busy"); dl.style.removeProperty("--p"); drawStrip();
    });

    /* -- start: fonts, the sample photo, then draw -- */
    paintUI(); drawStrip();
    try {
      const im = new Image(); im.src = SAMPLE; await im.decode();
      sample = shrink(im, im.naturalWidth, im.naturalHeight, 1800);
    } catch (e) {}
    try { await Promise.all(Object.values(FONTS).map(F => document.fonts.load(F.css(40)))); } catch (e) {}
    refresh();
    root.classList.add("is-ready");
  };
})();
