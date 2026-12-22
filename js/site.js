/* =====================================================================
   DRAFTY LABS — SITE SCRIPT
   Builds the header, footer, search and every page from js/data.js.
   You shouldn't need to edit this file to add designs.
   ===================================================================== */
window.dsGo = (href) => { location.href = href; };
(function () {
  "use strict";

  const DS = window.DS;
  const ICONS = window.DS_ICONS || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  const CATS = [
    { name: "Mockups",   slug: "mockups",   blurb: "Photoshop scenes with smart objects. Drop your design in, done.", formats: ["PSD"] },
    { name: "Logos",     slug: "logos",     blurb: "Editable logo files, ready to rename and make your own.", formats: ["AI", "SVG", "PDF"] },
    { name: "Templates", slug: "templates", blurb: "Flyers, posters, social posts and cards with editable text.", formats: ["PSD", "AI", "PDF"] }
  ];

  /* ---------- Language ---------- */
  // The markup is written in English. For other languages the page head loads
  // js/i18n/<code>.js first (window.DS_I18N); i18n() then swaps every text
  // node and label that has an entry, including anything added later.
  const LANGS = { en: "English", fr: "Français", es: "Español", pt: "Português", ar: "العربية", zh: "中文" };
  const LANG = document.documentElement.lang in LANGS ? document.documentElement.lang : "en";

  function i18n() {
    const root = document.documentElement;
    const done = () => root.classList.remove("i18n-wait");
    const D = window.DS_I18N;
    if (LANG === "en" || !D) return done();
    const S = D.strings || {};
    const P = (D.patterns || []).map(([re, out]) => [new RegExp(re), out]);
    const one = s => {
      if (S[s] != null) return S[s];
      for (const [re, o] of P) if (re.test(s)) return s.replace(re, (...m) => o.replace(/\$(\d)/g, (_, n) => S[m[n]] || m[n]));
      return null;
    };
    const tr = raw => {
      const s = raw.trim();
      if (!s || !/[A-Za-z]/.test(s)) return null;
      let out = one(s);
      // "Mockups · 3 weeks ago": translate each part on its own
      if (out == null && s.includes(" · ")) {
        const parts = s.split(" · "), got = parts.map(x => one(x));
        if (got.some(x => x != null)) out = parts.map((x, i) => got[i] ?? x).join(" · ");
      }
      return out == null ? null : raw.replace(s, out);
    };
    const ATTRS = ["placeholder", "aria-label", "title", "data-tip", "data-label", "alt"];
    const SKIP = "script, style, code, pre, [data-no-i18n], .qs-preview, .qs-look, .qt-stage svg";
    const attrs = el => ATTRS.forEach(a => {
      const v = el.getAttribute(a);
      if (!v) return;
      const o = tr(v);
      if (o != null && o !== v) el.setAttribute(a, o);
    });
    const walk = node => {
      if (node.nodeType === 3) {
        const p = node.parentElement;
        if (!p || p.closest(SKIP) || p.tagName === "TEXTAREA") return;  // a text box's content is the visitor's own text
        const o = tr(node.nodeValue);
        if (o != null && o !== node.nodeValue) node.nodeValue = o;
        return;
      }
      if (node.nodeType !== 1 || node.closest(SKIP)) return;
      attrs(node);
      node.childNodes.forEach(walk);
    };
    walk(document.body);
    document.title = document.title.split(" · ").map(x => tr(x) || x).join(" · ");
    new MutationObserver(ms => ms.forEach(m => {
      if (m.type === "attributes") { if (!m.target.closest(SKIP)) attrs(m.target); }
      else if (m.type === "characterData") walk(m.target);
      else m.addedNodes.forEach(walk);
    })).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    done();
  }

  /* ---------- Helpers ---------- */
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Library icons (the free icons people download) keep their own line drawing.
  // A few break a line with a <mask>, so every copy gets its own mask id.
  let maskN = 0;
  const libIcon = (id, cls = "") => {
    let body = ICONS[id] || "";
    if (body.includes("__ID__")) body = body.split("__ID__").join("ic" + (++maskN));
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  };
  // Interface icons come from js/ui-icons.js (Phosphor, regular weight)
  const UI_ICONS = window.DS_UI_ICONS || {};
  const MAT = window.DS_MAT_SVG || (() => "");
  const icon = (id, cls = "") => MAT(id, cls) || (UI_ICONS[id]
    ? `<svg class="${cls}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${UI_ICONS[id]}</svg>`
    : libIcon(id, cls));
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"; // the shortcut key, as this computer labels it
  const catOf = name => CATS.find(c => c.name === name || c.slug === slug(name));

  // Newest first; catalogue numbers follow the order things were added (oldest = DS-001)
  const items = DS.items.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  items.slice().reverse().forEach((it, i) => { it.num = "DS–" + String(i + 1).padStart(3, "0"); });

  const isPaid = it => !!it.price;
  // the badge on every picture of a paid item (logos and anything else with a price)
  const PRO = `<span class="pro-tag" role="img" aria-label="Premium"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 8.4 7.6 12 12 5.2l4.4 6.8 4.4-3.6-1.8 9.8H5z" fill="currentColor"/></svg></span>`;
  const proTag = it => isPaid(it) ? PRO : "";
  // "R450", or "From R450" when the price is a starting price
  const priceText = it => (it.priceFrom ? "From " : "") + it.price;
  // Orientation: set it on a design with orientation: "vertical" (etc.), or it's worked out from the first "W × H" in specs
  const orientationOf = it => {
    if (it.orientation) return it.orientation;
    const m = String(it.specs || "").match(/(\d[\d\s,.]*)\s*[×x]\s*(\d[\d\s,.]*)/);
    if (!m) return "";
    const w = parseFloat(m[1].replace(/[\s,]/g, "")), h = parseFloat(m[2].replace(/[\s,]/g, ""));
    const r = w / h;
    return r >= 2 ? "panoramic" : r > 1.05 ? "horizontal" : r < .95 ? "vertical" : "square";
  };
  const formatsOf = it => {
    // free designs whose files aren't up yet show the formats they'll come in
    // free designs whose files aren't up yet (or that come as one ZIP) show the formats inside, from "includes"
    const own = (it.files || []).map(f => f.format.toUpperCase()).filter(f => f !== "ZIP");
    const list = isPaid(it) || !own.length ? (it.includes || []) : own;
    return list.filter(f => f !== "ZIP").filter((f, i, a) => a.indexOf(f) === i);
  };
  const isExternal = p => /^https?:\/\//.test(p);
  // Big files live on Google Drive; their buttons carry the Drive logo
  const DRIVE = `<img class="gd" src="assets/google-drive.svg" alt="" width="14" height="14">`;
  const fmtBadge = (f, extra = "") => `<span class="fmt ${extra}" data-f="${esc(f)}">${esc(f)}</span>`;
  const itemUrl = it => `item.html?id=${encodeURIComponent(it.id)}`;
  // Lighter WebP copies of previews (tools/build-images.py): "sm" for thumbnails,
  // "md" for big previews. Falls back to the original if a copy isn't there yet.
  // width/height from js/preview-sizes.js let the page keep the space before the picture arrives
  const arOf = src => { const d = (window.DS_SIZES || {})[src]; return d ? +(d[0] / d[1]).toFixed(4) : 1; };
  const dims = src => { const d = (window.DS_SIZES || {})[src]; return d ? ` width="${d[0]}" height="${d[1]}"` : ""; };
  const imgSrc = (src, size) => {
    const m = /^previews\/([^/]+)\.(jpe?g|png)$/i.exec(src || "");
    const lite = m ? `previews/${size}/${m[1]}.webp` : src;
    return `src="${esc(lite)}"${dims(src)}${lite !== src ? ` onerror="this.onerror=null;this.src='${esc(src)}'"` : ""}`;
  };
  // Big previews: phones take the 640px copy, larger screens the 1400px one
  const imgSet = (src, sizes) => {
    const m = /^previews\/([^/]+)\.(jpe?g|png)$/i.exec(src || "");
    if (!m) return `src="${esc(src)}"${dims(src)}`;
    return `src="previews/md/${m[1]}.webp"${dims(src)} srcset="previews/sm/${m[1]}.webp 640w, previews/md/${m[1]}.webp 1400w" sizes="${sizes}" onerror="this.onerror=null;this.removeAttribute('srcset');this.src='${esc(src)}'"`;
  };
  const waLink = text => `https://wa.me/${DS.site.whatsapp}?text=${encodeURIComponent(text)}`;
  const mailLink = (subject, body = "") => `mailto:${DS.site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  function toast(msg) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("is-on"), 2200);
  }

  function copy(text, msg) {
    const done = () => toast(msg || "Copied");
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => fallback());
    else fallback();
    function fallback() {
      const ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { toast("Couldn't copy"); }
      ta.remove();
    }
  }

  // Tooltips: one styled bubble for every icon-only control (its aria-label) and anything with data-tip.
  // Native title attributes are converted on first hover so the browser's grey box never shows.
  function tooltips() {
    if (!matchMedia("(hover: hover)").matches) return;
    const tip = document.createElement("div");
    tip.className = "tip"; tip.setAttribute("role", "tooltip"); tip.hidden = true;
    document.body.appendChild(tip);
    const SKIP = ".logo, [data-slides] *, .sel-toggle, .dd-toggle, .sel-menu *, .dd-menu *, .ch-fab, .ch-send";
    let cur = null, timer = 0;
    const textOf = el => {
      if (el.hasAttribute("title")) { el.dataset.tip = el.getAttribute("title"); el.removeAttribute("title"); }
      if (el.dataset.tip) return el.dataset.tip;
      if (el.matches(SKIP) || el.textContent.trim()) return "";
      return el.getAttribute("aria-label") || "";
    };
    const find = t => {
      const el = t.closest && t.closest("[data-tip], [title], button[aria-label], a[aria-label], label[aria-label]");
      return el && textOf(el) ? el : null;
    };
    const place = () => {
      if (!cur) return;
      tip.textContent = textOf(cur);
      const r = cur.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, gap = 9;
      const below = r.top - h - gap < 8;
      const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
      tip.style.left = left + "px";
      tip.style.top = (below ? r.bottom + gap : r.top - h - gap) + "px";
      tip.style.setProperty("--ax", (r.left + r.width / 2 - left) + "px");
      tip.classList.toggle("is-below", below);
    };
    const show = (el, wait) => {
      clearTimeout(timer);
      cur = el;
      timer = setTimeout(() => { if (cur !== el) return; tip.hidden = false; place(); requestAnimationFrame(() => tip.classList.add("is-on")); }, wait);
    };
    const hide = () => { clearTimeout(timer); cur = null; tip.classList.remove("is-on"); tip.hidden = true; };
    document.addEventListener("mouseover", e => { const el = find(e.target); if (el !== cur) el ? show(el, tip.classList.contains("is-on") ? 0 : 280) : hide(); });
    document.addEventListener("focusin", e => { const el = find(e.target); if (el && e.target.matches(":focus-visible")) show(el, 0); });
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide); // a click starts something new (menus, the colour picker)
    addEventListener("scroll", hide, { passive: true });
    document.addEventListener("keydown", e => { if (e.key === "Escape") hide(); });
  }

  // Colour picker: replaces the browser's picker for every <input type="color"> on the site.
  // It writes back to the input and fires "input" while dragging and "change" when it closes,
  // so page code keeps listening to the input as before.
  function colorPicker() {
    const RECENT_KEY = "ds-recent-colours";
    const loadRecent = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch (e) { return []; } };
    const hsvRgb = (h, s, v) => {
      const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
      return [f(5) * 255, f(3) * 255, f(1) * 255];
    };
    const rgbHsv = (r, g, b) => {
      r /= 255; g /= 255; b /= 255;
      const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
      const h = d ? 60 * (mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) : 0;
      return [(h + 360) % 360, mx ? d / mx : 0, mx];
    };
    const hsvHsl = (h, s, v) => { const l = v * (1 - s / 2); return [h, l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l), l]; };
    const hslHsv = (h, s, l) => { const v = l + s * Math.min(l, 1 - l); return [h, v ? 2 * (1 - l / v) : 0, v]; };
    // The Playground's own picker: its dark look, opacity, four colour models, colours already in the design, swatches
    const SWATCHES = ["#ffffff", "#e5e5ea", "#aeaeb2", "#636366", "#2c2c2e", "#000000", "#ff453a", "#ff9f0a", "#ffd60a", "#32d74b",
      "#00c7be", "#64d2ff", "#1f7aff", "#5e5ce6", "#bf5af2", "#ff375f", "#ac8e68", "#f2ede4"];
    const MODES = ["HEX", "RGB", "HSL", "HSB"];
    const pk = document.createElement("div");
    pk.className = "cpick"; pk.hidden = true;
    pk.setAttribute("role", "dialog"); pk.setAttribute("aria-label", "Pick a colour");
    pk.innerHTML = `
      <div class="cp-sv" data-sv><span class="cp-thumb" data-sv-thumb></span></div>
      <div class="cp-row">
        ${"EyeDropper" in window ? `<button type="button" class="cp-drop" data-drop aria-label="Pick from screen" data-tip="Pick from screen">${icon("eyedropper")}</button>` : ""}
        <span class="cp-now" data-now><i data-was title="Back to the colour you started with"></i><b></b></span>
        <div class="cp-bars"><div class="cp-hue" data-hue><span class="cp-thumb" data-hue-thumb></span></div>
        <div class="cp-alpha" data-alpha><span class="cp-thumb" data-alpha-thumb></span></div></div>
      </div>
      <div class="cp-modes" role="tablist" aria-label="Colour model">${MODES.map(m => `<button type="button" role="tab" data-mode="${m}">${m}</button>`).join("")}</div>
      <div class="cp-fields" data-fields></div>
      <div class="cp-lists" data-lists></div>`;
    document.body.appendChild(pk);
    const sv = $("[data-sv]", pk), hue = $("[data-hue]", pk), alpha = $("[data-alpha]", pk);
    let target = null, hsv = [0, 0, 0], a = 1, start = "", startA = 1, pro = false, mode = "HEX";
    try { mode = localStorage.getItem("ds-cp-mode") || "HEX"; } catch (e) {}

    const hex = () => rgbHex(...hsvRgb(...hsv));
    const field = (k, label, v, w = "") => `<label class="${w}"><input data-f="${k}" value="${v}" spellcheck="false" autocomplete="off" inputmode="${k === "hex" ? "text" : "numeric"}" aria-label="${label}"><small>${label}</small></label>`;
    const fieldsFor = () => {
      const c = hex(), [r, g, b] = hexRgb(c), A = Math.round(a * 100);
      if (!pro) return field("hex", "HEX", c.slice(1).toUpperCase(), "cp-hex") + field("r", "R", r) + field("g", "G", g) + field("b", "B", b);
      const tail = field("a", "A %", A);
      if (mode === "RGB") return field("r", "R", r) + field("g", "G", g) + field("b", "B", b) + tail;
      if (mode === "HSL") { const [h, s2, l] = hsvHsl(...hsv); return field("h", "H", Math.round(h)) + field("s", "S", Math.round(s2 * 100)) + field("l", "L", Math.round(l * 100)) + tail; }
      if (mode === "HSB") return field("h", "H", Math.round(hsv[0])) + field("s", "S", Math.round(hsv[1] * 100)) + field("v", "B", Math.round(hsv[2] * 100)) + tail;
      return field("hex", "HEX", c.slice(1).toUpperCase(), "cp-hex") + tail;
    };
    const rgbaCss = (c, al) => { const [r, g, b] = hexRgb(c); return `rgba(${r}, ${g}, ${b}, ${al})`; };
    const render = skipFields => {
      const c = hex();
      sv.style.setProperty("--hue", `hsl(${hsv[0]}, 100%, 50%)`);
      $("[data-sv-thumb]", pk).style.cssText = `left:${hsv[1] * 100}%;top:${(1 - hsv[2]) * 100}%;background:${c}`;
      $("[data-hue-thumb]", pk).style.cssText = `left:${hsv[0] / 360 * 100}%;background:hsl(${hsv[0]}, 100%, 50%)`;
      alpha.style.setProperty("--c", c);
      $("[data-alpha-thumb]", pk).style.cssText = `left:${a * 100}%;--fill:${rgbaCss(c, a)}`;
      $("[data-now] b", pk).style.background = pro ? rgbaCss(c, a) : c;
      if (!skipFields) $("[data-fields]", pk).innerHTML = fieldsFor();
      $$("[data-mode]", pk).forEach(m => m.setAttribute("aria-selected", m.dataset.mode === mode));
    };
    const emit = () => {
      if (!target) return;
      target.value = hex();
      if (pro) target.dataset.alpha = Math.round(a * 1000) / 1000;
      target.dispatchEvent(new Event("input", { bubbles: true }));
    };
    const parse = c => { const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c || ""); return m ? ["#" + m[1].toLowerCase(), m[2] ? parseInt(m[2], 16) / 255 : 1] : null; };
    const set = (c, al, skipFields) => { const p = parse(c); if (!p) return; hsv = rgbHsv(...hexRgb(p[0])); a = al != null ? al : pro ? p[1] : 1; render(skipFields); emit(); };
    const keyOf = () => hex() + (pro && a < .999 ? Math.round(a * 255).toString(16).padStart(2, "0") : "");
    const chip = (c, attr) => { const p = parse(c); return p ? `<button type="button" ${attr}="${c}" style="--c:${rgbaCss(p[0], p[1])}" aria-label="${c}"></button>` : ""; };
    const drawLists = () => {
      const recent = loadRecent().filter(c => pro || c.length === 7);
      let html = "";
      if (pro) {
        const doc = typeof window.DS_DOC_COLORS === "function" ? window.DS_DOC_COLORS().slice(0, 18) : [];
        if (doc.length) html += `<div class="cp-list"><small>In this design</small><div>${doc.map(c => chip(c, "data-pick")).join("")}</div></div>`;
      }
      if (recent.length) html += `<div class="cp-list"><small>Recent</small><div>${recent.map(c => chip(c, "data-pick")).join("")}</div></div>`;
      if (pro) html += `<div class="cp-list"><small>Swatches</small><div>${SWATCHES.map(c => chip(c, "data-pick")).join("")}</div></div>`;
      $("[data-lists]", pk).innerHTML = html;
    };
    const place = () => {
      const r = target.getBoundingClientRect(), w = pk.offsetWidth, h = pk.offsetHeight;
      // A swatch in a side column (Canvas tools) opens beside it, where it covers nothing
      if (target.closest("[data-cp-side]") && r.right + 10 + w < innerWidth) {
        pk.style.left = r.right + 10 + scrollX + "px";
        pk.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.top + r.height / 2 - h / 2)) + scrollY + "px";
        return;
      }
      const below = r.bottom + 10 + h < innerHeight || r.top - h - 10 < 0;
      pk.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + scrollX + "px";
      pk.style.top = Math.max(8, below ? r.bottom + 10 : r.top - h - 10) + scrollY + "px";
    };
    const open = input => {
      if (target === input) return close();
      if (target) close();
      target = input; start = input.value;
      const cx = input.closest(".cx");
      pro = !!cx;
      pk.classList.toggle("is-pro", pro);
      // wear the editor's own colours (dark or light), since the picker lives outside it
      pk.removeAttribute("style");
      if (cx) { const cs = getComputedStyle(cx); ["--x-pop", "--x-field", "--x-fline", "--x-line2", "--x-txt", "--x-txt2", "--x-mute", "--x-hover", "--x-on", "--x-blue", "--x-shadow"].forEach(v => pk.style.setProperty(v, cs.getPropertyValue(v))); pk.style.colorScheme = cs.colorScheme; }
      a = pro && input.dataset.alpha != null && input.dataset.alpha !== "" ? Math.max(0, Math.min(1, +input.dataset.alpha)) : 1; startA = a;
      hsv = rgbHsv(...hexRgb(/^#[0-9a-f]{6}$/i.test(input.value) ? input.value : "#0f0f0f"));
      $("[data-was]", pk).style.background = pro ? rgbaCss(hex(), a) : hex();
      drawLists(); render();
      pk.hidden = false; place();
      requestAnimationFrame(() => pk.classList.add("is-on"));
    };
    const close = () => {
      if (!target) return;
      const t = target, c = hex();
      target = null;
      pk.classList.remove("is-on"); pk.hidden = true;
      if (c !== start.toLowerCase() || Math.abs(a - startA) > .001) {
        const k = keyOf();
        try { localStorage.setItem(RECENT_KEY, JSON.stringify([k].concat(loadRecent().filter(x => x !== k)).slice(0, 18))); } catch (e) {}
        if (t.isConnected) t.dispatchEvent(new Event("change", { bubbles: true }));
      }
    };
    const drag = (el, fn) => el.addEventListener("pointerdown", e => {
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      const move = ev => { const r = el.getBoundingClientRect(); fn(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))); render(); emit(); };
      move(e);
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", () => el.removeEventListener("pointermove", move), { once: true });
    });
    drag(sv, (x, y) => { hsv[1] = x; hsv[2] = 1 - y; });
    drag(hue, x => { hsv[0] = Math.min(359.9, x * 360); });
    drag(alpha, x => { a = Math.round(x * 100) / 100; });
    pk.addEventListener("input", e => {
      const el = e.target.closest("[data-f]"); if (!el) return;
      const f = el.dataset.f, val = k => { const x = $(`[data-f="${k}"]`, pk); return x ? parseFloat(x.value) : NaN; };
      const cl = (v, hi) => Math.max(0, Math.min(hi, isNaN(v) ? 0 : v));
      if (f === "hex") {
        const v = el.value.replace(/[^0-9a-f]/gi, "");
        const full = v.length === 3 ? v.split("").map(x => x + x).join("") : v;
        if (full.length === 6) { hsv = rgbHsv(...hexRgb("#" + full.toLowerCase())); render(true); emit(); }
        else if (full.length === 8 && pro) { hsv = rgbHsv(...hexRgb("#" + full.slice(0, 6).toLowerCase())); a = parseInt(full.slice(6), 16) / 255; render(true); emit(); }
        return;
      }
      if (f === "a") { a = cl(val("a"), 100) / 100; render(true); emit(); return; }
      if ("rgb".includes(f)) hsv = rgbHsv(cl(val("r"), 255), cl(val("g"), 255), cl(val("b"), 255));
      else if (mode === "HSL") hsv = hslHsv(cl(val("h"), 359.9), cl(val("s"), 100) / 100, cl(val("l"), 100) / 100);
      else hsv = [cl(val("h"), 359.9), cl(val("s"), 100) / 100, cl(val("v"), 100) / 100];
      render(true); emit();
    });
    pk.addEventListener("focusout", e => { if (e.target.closest && e.target.closest("[data-f]") && !pk.contains(e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest("[data-f]") : null)) render(); });
    pk.addEventListener("keydown", e => {
      if (e.key === "Enter") return close();
      // arrow keys nudge a number field; Shift for steps of ten
      const el = e.target.closest && e.target.closest("[data-f]");
      if (el && el.dataset.f !== "hex" && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault(); el.value = (parseFloat(el.value) || 0) + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1);
        el.dispatchEvent(new Event("input", { bubbles: true })); render(); const again = $(`[data-f="${el.dataset.f}"]`, pk); if (again) { again.focus(); again.select(); }
      }
    });
    pk.addEventListener("click", e => {
      const m = e.target.closest("[data-mode]"); if (m) { mode = m.dataset.mode; try { localStorage.setItem("ds-cp-mode", mode); } catch (_) {} render(); return; }
      const rc = e.target.closest("[data-pick]"); if (rc) { set(rc.dataset.pick); return; }
      if (e.target.closest("[data-was]")) { hsv = rgbHsv(...hexRgb(/^#[0-9a-f]{6}$/i.test(start) ? start : "#0f0f0f")); a = startA; render(); emit(); return; }
      if (e.target.closest("[data-drop]")) new window.EyeDropper().open().then(r => set(r.sRGBHex.toLowerCase(), a)).catch(() => {});
    });
    // Take over every colour input, now and in content drawn later
    document.addEventListener("click", e => {
      const input = e.target.closest && e.target.closest('input[type="color"]');
      if (input) { e.preventDefault(); open(input); return; }
      if (target && !pk.contains(e.target)) close();
    }, true);
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && target) { hsv = rgbHsv(...hexRgb(/^#[0-9a-f]{6}$/i.test(start) ? start : "#0f0f0f")); a = startA; emit(); close(); }
      const input = e.target.closest && e.target.closest('input[type="color"]');
      if (input && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(input); }
    });
    addEventListener("resize", () => target && place());
  }

  // Saved designs live in the visitor's browser only
  const SAVE_KEY = "ds-saved";
  const loadSaved = () => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || []; } catch (e) { return []; } };
  let saved = loadSaved();
  const isSaved = id => saved.includes(id);
  const toggleSaved = id => {
    saved = isSaved(id) ? saved.filter(x => x !== id) : saved.concat(id);
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); } catch (e) {}
    document.dispatchEvent(new CustomEvent("ds:saved"));
    return isSaved(id);
  };
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-save]"); if (!b) return;
    e.preventDefault();
    const on = toggleSaved(b.dataset.save);
    $$(`[data-save="${b.dataset.save}"]`).forEach(x => { x.setAttribute("aria-pressed", on); x.setAttribute("aria-label", on ? "Remove from saved" : "Save"); });
    toast(on ? "Saved" : "Removed from saved");
  });

  let cardN = 0;
  function card(it) {
    const on = isSaved(it.id);
    const early = cardN++ < 3;
    return `
      <article class="card${slug(it.category) === "logos" ? " is-logo" : ""} reveal" style="--ar:${arOf(it.preview)}">
        <div class="card-media">
          <img ${imgSrc(it.preview, "sm")} alt=""${early ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">${proTag(it)}
          <button class="card-save glass-btn" type="button" data-save="${esc(it.id)}" aria-pressed="${on}" aria-label="${on ? "Remove from saved" : "Save"}">${icon("bookmark")}</button>
          <span class="card-cta glass-btn" aria-hidden="true">${ARR}</span>
        </div>
        <div class="card-body">
          <h3><a href="${itemUrl(it)}">${esc(it.title)}</a></h3>
          <p class="sub">${esc(it.category)}${it.specs ? " · " + esc(it.specs.split("·")[0].trim()) : ""}</p>
        </div>
      </article>`;
  }

  /* ---------- Image lock ----------
     The site's pictures can't be right-clicked ("Save image as", "Copy image", "Open image in new tab"),
     dragged out to the desktop, long-pressed to save on phones, selected and copied, or printed, and
     Ctrl/Cmd+S (save page) does nothing. Pictures people make themselves in the tools (Canvas, Image
     Converter, QR and barcode studios, all blob: or data: images) are left alone so they can still be saved. */
  (() => {
    const own = img => /^(blob|data):/.test(img.currentSrc || img.src || "");
    const imgAt = e => {
      const t = e.target;
      if (t && t.tagName === "IMG") return t;
      // a picture under a link or an overlay: look at everything under the pointer
      const pt = e.touches ? e.touches[0] : e;
      return (document.elementsFromPoint ? document.elementsFromPoint(pt.clientX, pt.clientY) : []).find(el => el.tagName === "IMG");
    };
    document.addEventListener("contextmenu", e => { const img = imgAt(e); if (img && !own(img)) e.preventDefault(); }, true);
    document.addEventListener("dragstart", e => { if (e.target && e.target.tagName === "IMG" && !own(e.target)) e.preventDefault(); }, true);
    document.addEventListener("copy", e => {
      const sel = getSelection && getSelection();
      if (!sel || !sel.rangeCount) return;
      const box = sel.getRangeAt(0).cloneContents();
      if (box.querySelector && box.querySelector("img")) e.preventDefault();
    }, true);
    document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) e.preventDefault(); });
  })();

  /* ---------- Galleries: justified rows ----------
     Packs the cards of every .grid into rows that fill the full width, every picture in a row the same
     height and as wide as its own shape (nothing cropped). A short last row stays at the normal height
     instead of being blown up. Re-runs when a grid's cards change or the window resizes. */
  // Pinterest wall: whole pictures in columns, each card dropped into the shortest column so the
  // bottoms stay nearly level (absolute positions, recalculated on resize)
  const pinwall = grid => {
    const cards = $$(":scope > .card", grid);
    const W = grid.clientWidth, gap = parseFloat(getComputedStyle(grid).columnGap) || 16;
    const cols = W < 600 ? 2 : W < 1000 ? 3 : 4, cw = (W - gap * (cols - 1)) / cols;
    // balance the columns: tallest pictures first, each into the shortest column; then each column keeps
    // the mixed order, so neighbours still alternate kinds
    const hs = cards.map(c => cw / (parseFloat(c.style.getPropertyValue("--ar")) || 1));
    const tot = new Array(cols).fill(0), colOf = [];
    hs.map((v, i) => i).sort((a, b) => hs[b] - hs[a]).forEach(i => { const k = tot.indexOf(Math.min(...tot)); colOf[i] = k; tot[k] += hs[i] + gap; });
    const y = new Array(cols).fill(0);
    cards.forEach((c, i) => {
      const k = colOf[i];
      c.style.width = cw + "px";
      c.style.transform = `translate(${(cw + gap) * k}px, ${y[k]}px)`;
      y[k] += hs[i] + gap;
    });
    grid.style.height = Math.max(0, Math.max(...y) - gap) + "px";
    grid.classList.add("is-justified");
  };
  const justify = grid => {
    const cards = $$(":scope > .card", grid);
    if (!cards.length) { grid.style.height = ""; return; }
    if (grid.classList.contains("is-pins")) return pinwall(grid);
    grid.style.height = "";
    const W = grid.clientWidth - 1, cs = getComputedStyle(grid);
    const gap = parseFloat(cs.columnGap) || 0;
    // a shelf of logos (all square) is a plain four-across grid (two on phones), and a short last row
    // keeps the same size instead of stretching
    const allLogos = cards.every(c => c.classList.contains("is-logo"));
    const cols = W < 600 ? 2 : 4;
    const H = allLogos ? (W - gap * (cols - 1)) / cols - .5 : parseFloat(cs.getPropertyValue("--rowh")) || 360;
    const ar = c => parseFloat(c.style.getPropertyValue("--ar")) || 1;
    const fillOf = (sum, n) => (W - gap * (n - 1)) / sum;   // the height that makes a row exactly full
    const size = (row, h) => row.forEach(c => { c.style.width = Math.floor(ar(c) * h * 100) / 100 + "px"; });
    // a row takes pictures while they can stay at least the target height, then fills the width
    let row = [], sum = 0, prev = null, prevSum = 0;
    // (when the next picture would take the row just under the target, it joins if that's the closer fit)
    const off = h => Math.abs(Math.log(h / H));
    const done = (r, sm) => { prev = r; prevSum = sm; };
    cards.forEach(c => {
      const withIt = fillOf(sum + ar(c), row.length + 1);
      if (row.length && withIt < H) {
        if (off(withIt) < off(fillOf(sum, row.length))) { row.push(c); size(row, withIt); done(row, sum + ar(c)); row = []; sum = 0; return; }
        size(row, fillOf(sum, row.length)); done(row, sum); row = []; sum = 0;
      }
      row.push(c); sum += ar(c);
    });
    if (!row.length) { grid.classList.add("is-justified"); return; }
    // the last row fills the width too. If that would blow it up, it joins the row above, so no picture is left
    // alone at a different size (logos keep their plain grid)
    const last = fillOf(sum, row.length);
    if (allLogos) size(row, H);
    else if (last <= H * 1.5) size(row, last);
    else if (prev && fillOf(prevSum + sum, prev.length + row.length) >= H * .55) size(prev.concat(row), fillOf(prevSum + sum, prev.length + row.length));
    else size(row, H);
    grid.classList.add("is-justified");
  };
  const justifyAll = () => $$(".grid").forEach(justify);
  let justifyQ = 0;
  const justifySoon = () => { if (!justifyQ) justifyQ = requestAnimationFrame(() => { justifyQ = 0; justifyAll(); }); };
  addEventListener("resize", justifySoon);
  new MutationObserver(ms => { if (ms.some(m => m.target.closest && (m.target.matches(".grid") || m.target.querySelector(".grid") || m.target.closest(".grid")))) justifySoon(); })
    .observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", justifySoon);

  /* ---------- Header & footer ---------- */
  // Diagonal arrow used in the round badge on dark pill buttons
  const ARR = icon("arrow-up-right");

  // Extra glyphs for the side menu that the line icons don't have
  Object.assign(ICONS, {
    "ui-qr": '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4"/>',
    "ui-side": '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
    "ui-barcode": '<path d="M3 7.5V6a3 3 0 0 1 3-3h1.5M16.5 3H18a3 3 0 0 1 3 3v1.5M21 16.5V18a3 3 0 0 1-3 3h-1.5M7.5 21H6a3 3 0 0 1-3-3v-1.5M7.5 8v8M10.5 8v8M13.5 8v8M16.5 8v8"/>'
  });

  // Side menu icons: Google Material Symbols, Rounded, weight 400, 24px (Apache 2.0,
  // js/vendor/material-symbols-LICENSE.txt). Sources in assets/side-icons/.
  const SIDE_ICONS = {
    "home": "M240-200h120v-200q0-17 11.5-28.5T400-440h160q17 0 28.5 11.5T600-400v200h120v-360L480-740 240-560v360Zm-80 0v-360q0-19 8.5-36t23.5-28l240-180q21-16 48-16t48 16l240 180q15 11 23.5 28t8.5 36v360q0 33-23.5 56.5T720-120H560q-17 0-28.5-11.5T520-160v-200h-80v200q0 17-11.5 28.5T400-120H240q-33 0-56.5-23.5T160-200Zm320-270Z",
    "browse-all": "M680-640h-80q-17 0-28.5-11.5T560-680q0-17 11.5-28.5T600-720h80v-80q0-17 11.5-28.5T720-840q17 0 28.5 11.5T760-800v80h80q17 0 28.5 11.5T880-680q0 17-11.5 28.5T840-640h-80v80q0 17-11.5 28.5T720-520q-17 0-28.5-11.5T680-560v-80ZM480-160h360q17 0 28.5-11.5T880-200v-200q0-17-11.5-28.5T840-440H480q-17 0-28.5 11.5T440-400v200q0 17 11.5 28.5T480-160ZM120-520h320q17 0 28.5-11.5T480-560v-200q0-17-11.5-28.5T440-800H120q-17 0-28.5 11.5T80-760v200q0 17 11.5 28.5T120-520Zm0 360h200q17 0 28.5-11.5T360-200v-200q0-17-11.5-28.5T320-440H120q-17 0-28.5 11.5T80-400v200q0 17 11.5 28.5T120-160Zm400-200ZM400-600ZM280-360Zm240 120v-120h280v120H520ZM160-600v-120h240v120H160Zm0 360v-120h120v120H160Z",
    "mockups": "m240-522-40 22q-14 8-30 4t-24-18L66-654q-8-14-4-30t18-24l230-132h70q9 0 14.5 5.5T400-820v20q0 33 23.5 56.5T480-720q33 0 56.5-23.5T560-800v-20q0-9 5.5-14.5T580-840h70l230 132q14 8 18 24t-4 30l-80 140q-8 14-23.5 17.5T760-501l-40-20v361q0 17-11.5 28.5T680-120H280q-17 0-28.5-11.5T240-160v-362Zm80-134v456h320v-456l124 68 42-70-172-100q-15 51-56.5 84.5T480-640q-56 0-97.5-33.5T326-758L154-658l42 70 124-68Zm160 177Z",
    "vectors": "M480-720h80v-80h-80v80ZM200-400h80v-80h-80v80Zm480 240h80v-80h-80v80ZM520-760ZM240-440Zm480 240Zm-120 40v-20L320-320H200q-33 0-56.5-23.5T120-400v-80q0-33 23.5-56.5T200-560h92l108-124v-116q0-33 23.5-56.5T480-880h80q33 0 56.5 23.5T640-800v80q0 33-23.5 56.5T560-640h-92L360-516v126l245 122q8-23 28.5-37.5T680-320h80q33 0 56.5 23.5T840-240v80q0 33-23.5 56.5T760-80h-80q-33 0-56.5-23.5T600-160Z",
    "logos": "M200 -120Q183 -120 171.5 -131.5Q160 -143 160 -160V-257Q160 -273 166 -287.5Q172 -302 183 -313L687 -816Q699 -828 714 -834Q729 -840 744 -840Q760 -840 774.5 -834Q789 -828 800 -816L856 -760Q868 -749 874 -734.5Q880 -720 880 -704Q880 -689 874 -674Q868 -659 856 -647L353 -143Q342 -132 327.5 -126Q313 -120 297 -120ZM240 -200H296L689 -592L661 -621L632 -649L240 -256ZM800 -703 743 -760ZM661 -621 632 -649 689 -592ZM560 -120Q634 -120 697 -157Q760 -194 760 -260Q760 -292 744 -315.5Q728 -339 702 -359Q688 -369 672 -369Q656 -369 645 -357Q634 -345 634 -327.5Q634 -310 648 -300Q662 -289 671 -280Q680 -271 680 -260Q680 -237 643.5 -218.5Q607 -200 560 -200Q543 -200 531.5 -188.5Q520 -177 520 -160Q520 -143 531.5 -131.5Q543 -120 560 -120ZM360 -720Q360 -706 342.5 -694.5Q325 -683 262 -654Q182 -619 151 -590.5Q120 -562 120 -520Q120 -494 132 -474Q144 -454 163 -439Q176 -428 192 -429.5Q208 -431 219 -444Q230 -457 229 -473Q228 -489 215 -500Q208 -505 204 -510Q200 -515 200 -520Q200 -532 218 -544Q236 -556 294 -581Q382 -619 411 -650Q440 -681 440 -720Q440 -775 396 -807.5Q352 -840 280 -840Q235 -840 199.5 -824Q164 -808 145 -785Q134 -772 136 -756Q138 -740 151 -730Q164 -719 180 -721Q196 -723 207 -734Q221 -748 238 -754Q255 -760 280 -760Q321 -760 340.5 -748Q360 -736 360 -720Z",
    "templates": "M120-440v-320q0-33 23.5-56.5T200-840h240v400H120Zm240-80Zm160-320h240q33 0 56.5 23.5T840-760v160H520v-240Zm0 720v-400h320v320q0 33-23.5 56.5T760-120H520ZM120-360h320v240H200q-33 0-56.5-23.5T120-200v-160Zm240 80Zm240-400Zm0 240Zm-400-80h160v-240H200v240Zm400-160h160v-80H600v80Zm0 240v240h160v-240H600ZM200-280v80h160v-80H200Z",
    "palettes": "M480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 32.5-156t88-127Q256-817 330-848.5T488-880q80 0 151 27.5t124.5 76q53.5 48.5 85 115T880-518q0 115-70 176.5T640-280h-74q-9 0-12.5 5t-3.5 11q0 12 15 34.5t15 51.5q0 50-27.5 74T480-80Zm0-400Zm-177 23q17-17 17-43t-17-43q-17-17-43-17t-43 17q-17 17-17 43t17 43q17 17 43 17t43-17Zm120-160q17-17 17-43t-17-43q-17-17-43-17t-43 17q-17 17-17 43t17 43q17 17 43 17t43-17Zm200 0q17-17 17-43t-17-43q-17-17-43-17t-43 17q-17 17-17 43t17 43q17 17 43 17t43-17Zm120 160q17-17 17-43t-17-43q-17-17-43-17t-43 17q-17 17-17 43t17 43q17 17 43 17t43-17ZM480-160q9 0 14.5-5t5.5-13q0-14-15-33t-15-57q0-42 29-67t71-25h70q66 0 113-38.5T800-518q0-121-92.5-201.5T488-800q-136 0-232 93t-96 227q0 133 93.5 226.5T480-160Z",
    "qr": "M120-560v-240q0-17 11.5-28.5T160-840h240q17 0 28.5 11.5T440-800v240q0 17-11.5 28.5T400-520H160q-17 0-28.5-11.5T120-560Zm80-40h160v-160H200v160Zm-80 440v-240q0-17 11.5-28.5T160-440h240q17 0 28.5 11.5T440-400v240q0 17-11.5 28.5T400-120H160q-17 0-28.5-11.5T120-160Zm80-40h160v-160H200v160Zm320-360v-240q0-17 11.5-28.5T560-840h240q17 0 28.5 11.5T840-800v240q0 17-11.5 28.5T800-520H560q-17 0-28.5-11.5T520-560Zm80-40h160v-160H600v160Zm160 480v-80h80v80h-80ZM520-360v-80h80v80h-80Zm80 80v-80h80v80h-80Zm-80 80v-80h80v80h-80Zm80 80v-80h80v80h-80Zm80-80v-80h80v80h-80Zm0-160v-80h80v80h-80Zm80 80v-80h80v80h-80Z",
    "barcode": "M120 -800H156V-160H120ZM192 -800H264V-250H192ZM300 -800H336V-250H300ZM372 -800H480V-250H372ZM516 -800H552V-250H516ZM624 -800H696V-250H624ZM732 -800H768V-250H732ZM804 -800H840V-160H804Z",
    "convert": "M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm0-80h560v-560H200v560Zm40-80h480L570-480 450-320l-90-120-120 160Zm-40 80v-560 560Z",
    "pdf": "M320-240h320v-80H320v80Zm0-160h320v-80H320v80ZM240-80q-33 0-56.5-23.5T160-160v-640q0-33 23.5-56.5T240-880h320l240 240v480q0 33-23.5 56.5T720-80H240Zm280-520v-200H240v640h480v-440H520ZM240-800v200-200 640-640Z",
    "watermark": "M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm0-80h560v-560H200v560ZM501.8 -678.7L616.3 -529.9A172 172 0 1 1 343.7 -529.9L458.2 -678.7Q480 -713 501.8 -678.7ZM354.5 -384.2A132 132 0 0 0 418 -308.5A24 24 0 0 0 440.6 -350.8A84 84 0 0 1 400.1 -399A24 24 0 0 0 354.5 -384.2Z",
    "canvas": "M440-80q-33 0-56.5-23.5T360-160v-160H240q-33 0-56.5-23.5T160-400v-280q0-66 47-113t113-47h440q17 0 28.5 11.5T800-800v400q0 33-23.5 56.5T720-320H600v160q0 33-23.5 56.5T520-80h-80ZM240-560h480v-200h-40v120q0 17-11.5 28.5T640-600q-17 0-28.5-11.5T600-640v-120h-40v40q0 17-11.5 28.5T520-680q-17 0-28.5-11.5T480-720v-40H320q-33 0-56.5 23.5T240-680v120Zm0 160h480v-80H240v80Zm0 0v-80 80Z",
    "websites": "M160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h640q33 0 56.5 23.5T880-720v480q0 33-23.5 56.5T800-160H160Zm0-80h640v-400H160v400Z",
    "portfolio": "M160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h207q16 0 30.5 6t25.5 17l57 57h320q33 0 56.5 23.5T880-640v400q0 33-23.5 56.5T800-160H160Zm0-80h640v-400H447l-80-80H160v480Zm0 0v-480 480Z",
    "pricing": "M856-390 570-104q-12 12-27 18t-30 6q-15 0-30-6t-27-18L103-457q-11-11-17-25.5T80-513v-287q0-33 23.5-56.5T160-880h287q16 0 31 6.5t26 17.5l352 353q12 12 17.5 27t5.5 30q0 15-5.5 29.5T856-390ZM513-160l286-286-353-354H160v286l353 354ZM260-640q25 0 42.5-17.5T320-700q0-25-17.5-42.5T260-760q-25 0-42.5 17.5T200-700q0 25 17.5 42.5T260-640Zm220 160Z",
    "learn": "M242-249q-20-11-31-29.5T200-320v-192l-96-53q-11-6-16-15t-5-20q0-11 5-20t16-15l338-184q9-5 18.5-7.5T480-829q10 0 19.5 2.5T518-819l381 208q10 5 15.5 14.5T920-576v256q0 17-11.5 28.5T880-280q-17 0-28.5-11.5T840-320v-236l-80 44v192q0 23-11 41.5T718-249L518-141q-9 5-18.5 7.5T480-131q-10 0-19.5-2.5T442-141L242-249Zm238-203 274-148-274-148-274 148 274 148Zm0 241 200-108v-151l-161 89q-9 5-19 7.5t-20 2.5q-10 0-20-2.5t-19-7.5l-161-89v151l200 108Zm0-241Zm0 121Zm0 0Z",
    "license": "M395-475q-35-35-35-85t35-85q35-35 85-35t85 35q35 35 35 85t-35 85q-35 35-85 35t-85-35Zm85 355L293-58q-20 7-36.5-5T240-95v-254q-38-42-59-96t-21-115q0-134 93-227t227-93q134 0 227 93t93 227q0 61-21 115t-59 96v254q0 20-16.5 32T667-58l-187-62Zm170-270q70-70 70-170t-70-170q-70-70-170-70t-170 70q-70 70-70 170t70 170q70 70 170 70t170-70ZM320-159l160-41 160 41v-124q-35 20-75.5 31.5T480-240q-44 0-84.5-11.5T320-283v124Zm160-62Z",
    "settings": "M433 -80Q406 -80 386.5 -98Q367 -116 363 -142L354 -208Q341 -213 329.5 -220Q318 -227 307 -235L245 -209Q220 -198 195 -207Q170 -216 156 -239L109 -321Q95 -344 101 -370Q107 -396 128 -413L181 -453Q180 -460 180 -466.5Q180 -473 180 -480Q180 -487 180 -493.5Q180 -500 181 -507L128 -547Q107 -564 101 -590Q95 -616 109 -639L156 -721Q170 -744 195 -753Q220 -762 245 -751L307 -725Q318 -733 330 -740Q342 -747 354 -752L363 -818Q367 -844 386.5 -862Q406 -880 433 -880H527Q554 -880 573.5 -862Q593 -844 597 -818L606 -752Q619 -747 630.5 -740Q642 -733 653 -725L715 -751Q740 -762 765 -753Q790 -744 804 -721L851 -639Q865 -616 859 -590Q853 -564 832 -547L779 -507Q780 -500 780 -493.5Q780 -487 780 -480Q780 -473 780 -466.5Q780 -460 778 -453L831 -413Q852 -396 858 -370Q864 -344 850 -321L802 -239Q788 -216 763 -207Q738 -198 713 -209L653 -235Q642 -227 630 -220Q618 -213 606 -208L597 -142Q593 -116 573.5 -98Q554 -80 527 -80ZM440 -160H519L533 -266Q564 -274 590.5 -289.5Q617 -305 639 -327L738 -286L777 -354L691 -419Q696 -433 698 -448.5Q700 -464 700 -480Q700 -496 698 -511.5Q696 -527 691 -541L777 -606L738 -674L639 -632Q617 -655 590.5 -670.5Q564 -686 533 -694L520 -800H441L427 -694Q396 -686 369.5 -670.5Q343 -655 321 -633L222 -674L183 -606L269 -542Q264 -527 262 -512Q260 -497 260 -480Q260 -464 262 -449Q264 -434 269 -419L183 -354L222 -286L321 -328Q343 -305 369.5 -289.5Q396 -274 427 -266ZM482 -340Q540 -340 581 -381Q622 -422 622 -480Q622 -538 581 -579Q540 -620 482 -620Q423 -620 382.5 -579Q342 -538 342 -480Q342 -422 382.5 -381Q423 -340 482 -340ZM480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Q480 -480 480 -480Z",
    "fold": "M200 -120Q167 -120 143.5 -143.5Q120 -167 120 -200V-760Q120 -793 143.5 -816.5Q167 -840 200 -840H760Q793 -840 816.5 -816.5Q840 -793 840 -760V-200Q840 -167 816.5 -143.5Q793 -120 760 -120ZM320 -200V-760H200Q200 -760 200 -760Q200 -760 200 -760V-200Q200 -200 200 -200Q200 -200 200 -200ZM400 -200H760Q760 -200 760 -200Q760 -200 760 -200V-760Q760 -760 760 -760Q760 -760 760 -760H400ZM320 -200H200Q200 -200 200 -200Q200 -200 200 -200Q200 -200 200 -200Q200 -200 200 -200H320Z"
  };
  // the tools get their own colourful 3D icons (js/tool-icons.js); everything else keeps the line icons
  const T3 = { qr: "qr", barcode: "bar", convert: "conv", canvas: "canvas", palettes: "pal" };
  // Canvas keeps its own mark in the menu: the four-petal logo from the Canvas editor, one petal in blue
  const CANVAS_MARK = `<svg class="side-mark" viewBox="107 107 786 786" aria-hidden="true"><path d="M490.39,820.79c-8.01,0,-15.98,-0.3,-23.85,-0.9,-152.81,-11.59,-274.85,-133.61,-286.43,-286.43,-0.6,-7.88,-0.9,-15.85,-0.9,-23.85,106.74,0,176.84,0,222.92,12.53,21.1,5.77,37.16,14.12,49.39,26.35,12.23,12.23,20.58,28.29,26.35,49.39v0.04c12.53,46.08,12.53,116.17,12.53,222.87Z" fill="currentColor"/><path d="M490.39,179.21c0,106.7,0,176.8,-12.53,222.87v0.04c-5.77,21.1,-14.12,37.16,-26.35,49.39,-12.23,12.23,-28.29,20.58,-49.39,26.35,-46.08,12.53,-116.17,12.53,-222.92,12.53,0,-8.01,0.3,-15.98,0.9,-23.85C191.7,313.73,313.73,191.7,466.54,180.11c7.88,-0.6,15.85,-0.9,23.85,-0.9Z" fill="currentColor"/><path d="M820.79,509.61c0,8.01,-0.3,15.98,-0.9,23.85,-11.59,152.81,-133.61,274.85,-286.43,286.43,-7.88,0.6,-15.85,0.9,-23.85,0.9,0,-106.7,0,-176.8,12.53,-222.87,5.73,-21.1,14.12,-37.2,26.35,-49.43,12.23,-12.23,28.29,-20.58,49.39,-26.35,46.08,-12.53,116.17,-12.53,222.92,-12.53Z" fill="currentColor"/><path d="M820.79,490.39c-106.74,0,-176.84,0,-222.92,-12.53,-21.1,-5.77,-37.16,-14.12,-49.39,-26.35,-12.23,-12.23,-20.63,-28.33,-26.35,-49.43v-0.04c-12.53,-46.08,-12.53,-116.17,-12.53,-222.83,8.01,0,15.98,0.3,23.85,0.9,152.81,11.59,274.85,133.61,286.43,286.43,0.6,7.88,0.9,15.85,0.9,23.85Z" fill="#1f7aff"/></svg>`;
  // The Tools in the menu: their original line icons, white on a small tile in each tool's own colours
  const TOOL_TILE = { palettes: ["#c59bff", "#6b5cff"], qr: ["#ffb36b", "#ff5f6d"], barcode: ["#2fe0b0", "#0e9fb8"], convert: ["#b8f05a", "#1fa65a"], watermark: ["#ff8fab", "#e8336d"], pdf: ["#6cb2ff", "#1f6bff"] };
  window.DS_TOOLS = { tile: TOOL_TILE, icon: SIDE_ICONS };
  const sideTile = id => `<span class="side-tile" style="--t1:${TOOL_TILE[id][0]};--t2:${TOOL_TILE[id][1]}" aria-hidden="true"><svg viewBox="0 -960 960 960" fill="currentColor"><path d="${SIDE_ICONS[id]}"/></svg></span>`;
  const sideIcon = id => id === "canvas-mark" ? CANVAS_MARK : T3[id] && document.getElementById("t3-defs") ? `<svg class="t3" viewBox="0 0 120 120" aria-hidden="true"><use href="#t3-i-${T3[id]}"/></svg>`
    : `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="${SIDE_ICONS[id]}"/></svg>`;

  // the phone tab dock's menu button: three grey squares and one orange dot
  const TAB_GRID = '<span class="tab-grid" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';

  /* Side menu: a dashboard-style rail on the left. On phones it becomes a
     drawer behind a slim top bar. */
  function header(active) {
    const GROUPS = [
      { items: [["index.html", "Home", "home", "home"], ["browse.html", "Browse all", "browse", "browse-all"]] },
      { title: "Files", items: [["browse.html?cat=mockups", "Mockups", "mockups", "mockups"],
        ["browse.html?cat=logos", "Logos", "logos", "logos"], ["browse.html?cat=templates", "Templates", "templates", "templates"]] },
      { title: "Create", items: [["canvas.html", "Playground", "canvas", "canvas-mark"]] },
      { title: "Studio", items: [["websites.html", "Websites", "websites", "websites", true]]
        .concat((DS.clientLogos || []).length ? [["portfolio.html", "Portfolio", "portfolio", "portfolio", true]] : [])
        .concat([["pricing.html", "Pricing", "pricing", "pricing"]]) },
      { title: "Tools", fold: true, items: [["palettes.html", "Palettes", "palettes", "palettes"], ["qr.html", "QR Code Studio", "qr", "qr"], ["barcode.html", "Barcode Studio", "barcode", "barcode"], ["convert.html", "Image Converter", "convert", "convert"], ["watermark.html", "Watermark Studio", "watermark", "watermark", true], ["pdf.html", "PDF Studio", "pdf", "pdf", true]] },
      { title: "Help", items: [["learn.html", "Learn", "learn", "learn"], ["license.html", "License", "license", "license"]] }
    ];
    // A fifth `true` marks a page as new: it gets a NEW badge (a dot when the menu is folded)
    const link = ([href, label, key, ic, fresh]) =>
      `<a class="side-link${fresh ? " has-new" : ""}" href="${href}" data-label="${label}"${active === key ? ' aria-current="page"' : ""}>${TOOL_TILE[ic] ? sideTile(ic) : sideIcon(ic)}<span>${label}</span>${fresh ? '<em class="side-new" data-no-i18n>New</em>' : ""}</a>`;
    // Phones: a charcoal tab dock at the bottom. The page you're on opens into an orange tab with its name.
    const TAB_ON = { home: "home", browse: "browse", mockups: "browse", logos: "browse", templates: "browse", canvas: "canvas" }[active];
    const tab = ([key, href, label, ic]) => `<a class="tab${TAB_ON === key ? " is-on" : ""}" href="${href}" aria-label="${label}"${TAB_ON === key ? ' aria-current="page"' : ""}>${ic}<b class="tab-l">${label}</b></a>`;
    const el = $("[data-header]");
    if (!el) return;
    document.addEventListener("click", e => {
      const b = e.target.closest(".side-drop-btn"); if (!b) return;
      const g = b.closest("[data-side-drop]"), open = !g.classList.contains("is-open");
      g.classList.toggle("is-open", open); b.setAttribute("aria-expanded", open);
      const dock = $(".side-dock", g); if (dock) { dock.setAttribute("aria-hidden", open); $$("a", dock).forEach(a => (open ? a.setAttribute("tabindex", "-1") : a.removeAttribute("tabindex"))); }
      try { localStorage.setItem("ds-side-tools", open ? "1" : "0"); } catch (err) {}
    });
    el.outerHTML = `
      <a class="skip" href="#main">Skip to content</a>
      <header class="topbar">
        <a class="logo" href="index.html" aria-label="Drafty Labs home"><img class="logo-l" src="assets/logo-mono.svg?v=m3" alt="Drafty Labs" width="120" height="28"><img class="logo-d" src="assets/logo-mono-dark.svg?v=m3" alt="Drafty Labs" width="120" height="28"></a>
        ${active === "canvas" ? `<button class="icon-btn" type="button" aria-label="Search" data-open-search>${icon("search")}</button>
        <button class="icon-btn menu-btn" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="side">${icon("menu")}</button>`
          : /^(pricing|websites|checkout|portfolio)$/.test(active) ? "" : '<a class="tb-web" href="pricing.html"><i aria-hidden="true"></i>Need a website?</a>'}
      </header>
      ${active === "canvas" ? "" : `<nav class="tabbar" aria-label="Quick links">
        ${[["home", "index.html", "Home", sideIcon("home")], ["browse", "browse.html", "Browse", sideIcon("browse-all")]].map(tab).join("")}
        <button class="tab" type="button" aria-label="Search" data-open-search>${icon("search")}</button>
        ${tab(["canvas", "canvas.html", "Playground", sideIcon("canvas-mark")])}
        <i class="tab-sep" aria-hidden="true"></i>
        <button class="tab menu-btn" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="side">${TAB_GRID}</button>
      </nav>`}
      <aside class="side" id="side" aria-label="Main">
        <div class="side-top">
          <a class="logo" href="index.html" aria-label="Drafty Labs home">
            <img class="logo-full logo-l" src="assets/logo-mono.svg?v=m3" alt="Drafty Labs" width="120" height="28">
            <img class="logo-full logo-d" src="assets/logo-mono-dark.svg?v=m3" alt="Drafty Labs" width="120" height="28">
            <span class="logo-mark" aria-hidden="true"><img class="logo-l" src="assets/logo-mono-mark.svg?v=m1" alt="" width="28" height="28"><img class="logo-d" src="assets/logo-mono-mark-dark.svg?v=m1" alt="" width="28" height="28"></span>
          </a>
          <button class="side-fold" type="button" aria-label="Collapse menu" data-side-fold>${sideIcon("fold")}</button>
        </div>
        <nav class="side-nav" aria-label="Main">
          ${GROUPS.map(g => g.fold ? (() => {
            // a group that folds: open when you're on one of its pages, otherwise as you left it last time
            const here = g.items.some(it => it[2] === active);
            let open = here; try { const v = localStorage.getItem("ds-side-tools"); if (!here && v !== null) open = v === "1"; } catch (e) {}
            return `<div class="side-group side-drop${open ? " is-open" : ""}" data-side-drop><button class="side-label side-drop-btn" type="button" aria-expanded="${open}">${g.title}${icon("chevron-down")}</button><div class="side-dock" aria-hidden="${open}">${g.items.map(([href, label, , ic]) => `<a class="side-dock-ic" href="${href}" data-tip="${label}" aria-label="${label}"${open ? ' tabindex="-1"' : ""}>${TOOL_TILE[ic] ? sideTile(ic) : sideIcon(ic)}</a>`).join("")}</div><div class="side-drop-body"><div>${g.items.map(link).join("")}</div></div></div>`;
          })() : `<div class="side-group">${g.title ? `<p class="side-label">${g.title}</p>` : ""}${g.items.map(link).join("")}</div>`).join("")}
        </nav>
        <div class="side-foot">
          <button class="side-link set-btn" type="button" data-label="Settings" aria-expanded="false" aria-controls="settings" data-open-settings>${sideIcon("settings")}<span>Settings</span></button>
        </div>
      </aside>
      <div class="side-scrim" data-side-close></div>`;
  }

  // Social accounts as icon buttons (the platforms' own logos, in assets/brand/social)
  const SOCIAL = [
    ["instagram", "Instagram", '<img src="assets/brand/social/instagram.svg?v=s1" alt="" width="20" height="20">'],
    ["tiktok", "TikTok", '<img class="so-d" src="assets/brand/social/tiktok-dark.svg?v=s1" alt="" width="20" height="20"><img class="so-l" src="assets/brand/social/tiktok-light.svg?v=s1" alt="" width="20" height="20">'],
    ["youtube", "YouTube", '<img src="assets/brand/social/youtube.svg?v=s1" alt="" width="22" height="16">']];
  const socialRow = s => {
    const on = SOCIAL.filter(([k]) => s[k]);
    return on.length ? `<div class="f-social">${on.map(([k, name, img]) =>
      `<a class="f-so" href="${esc(s[k])}" target="_blank" rel="noopener" aria-label="Drafty Labs on ${name}" data-tip="${name}">${img}</a>`).join("")}</div>` : "";
  };

  function footer() {
    const el = $("[data-footer]");
    if (!el) return;
    const s = DS.site;
    const wa = s.whatsapp || "";
    const waPretty = wa.length > 9 ? `+${wa.slice(0, 2)} ${wa.slice(2, 4)} ${wa.slice(4, 7)} ${wa.slice(7)}` : wa;
    el.outerHTML = `
      <footer class="footer">
        <div class="af">
          <a class="logo af-logo" href="index.html" aria-label="Drafty Labs home"><img class="logo-l" src="assets/logo-mono-mark.svg?v=m1" alt="" width="20" height="20"><img class="logo-d" src="assets/logo-mono-mark-dark.svg?v=m1" alt="" width="20" height="20"></a>
          <span class="af-c">© ${new Date().getFullYear()} ${esc(s.name)}</span>
          <nav class="af-links" aria-label="More">
            <a href="license.html">License</a>
            <a href="license.html#faq">FAQ</a>
            <a href="${waLink("Hi Drafty Labs, I'd like to request a design: ")}" target="_blank" rel="noopener">Request a design</a>
            <a href="mailto:${esc(s.email)}">Email</a>
            ${wa ? `<a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener" aria-label="WhatsApp ${esc(waPretty)}">WhatsApp</a>` : ""}
          </nav>
          ${socialRow(s)}
        </div>
      </footer>`;
  }

  /* ---------- Search overlay ---------- */
  // Search results for a query: files and categories (search pop-up and home search)
  function searchHtml(raw) {
    const input = { value: raw };
    const q = input.value.trim().toLowerCase();
    const hit = x => x.toLowerCase().includes(q);
    const its = items.filter(it => !q || hit([it.title, it.category, (it.tags || []).join(" "), formatsOf(it).join(" ")].join(" "))).slice(0, 6);
    const cats = CATS.filter(c => !q || hit(c.name + " " + c.formats.join(" ")));
    // the site's pages and tools too, so a search finds "QR", "canvas", "pricing"…
    const PAGES = [["qr.html", "QR Code Studio", "qr", "Designed QR codes · qr code wifi whatsapp link"], ["barcode.html", "Barcode Studio", "barcode", "Barcodes · ean upc code 128 barcode"], ["convert.html", "Image Converter", "convert", "Convert and compress images · image converter compress resize jpg png webp avif heic photo"], ["watermark.html", "Watermark Studio", "watermark", "Watermark your photos · watermark logo copyright protect photo name stamp"], ["pdf.html", "PDF Studio", "pdf", "Edit PDFs · pdf editor sign merge split redact rotate pages"],
      ["canvas.html", "Playground", "canvas-mark", "Design editor · design editor draw fonts canvas playground"], ["palettes.html", "Palettes", "palettes", "Colour palettes · colour color palette generator"],
      ["learn.html", "Learn", "learn", "Design Basics course · lessons course tutorial learn"], ["websites.html", "Websites", "websites", "Websites built for business · website web design"],
      ["pricing.html", "Pricing", "pricing", "Website packages · price pricing packages store"], ["license.html", "License", "license", "Free means free · license licence commercial"]];
    const pages = q ? PAGES.filter(([, n, , k]) => hit(n + " " + k)).slice(0, 4) : [];
    let html = "";
    if (pages.length) html += `<div class="group">Pages &amp; tools</div>` + pages.map(([h, n, ic, k]) => `
      <a href="${h}"><span class="thumb">${sideIcon(ic)}</span><span><span class="t">${n}</span><br><span class="s">${k.split(" · ")[0]}</span></span></a>`).join("");
    if (its.length) html += `<div class="group">Files</div>` + its.map(it => `
      <a href="${itemUrl(it)}"><span class="thumb"><img ${imgSrc(it.preview, "sm")} alt="" loading="lazy"></span>
        <span><span class="t">${esc(it.title)}</span><br><span class="s">${esc(it.category)} · ${formatsOf(it).join(", ")}</span></span></a>`).join("");
    if (cats.length) html += `<div class="group">Categories</div>` + cats.map(c => `
      <a href="browse.html?cat=${c.slug}"><span class="thumb">${icon("folder")}</span>
        <span><span class="t">${c.name}</span><br><span class="s">${c.formats.join(" · ")}</span></span></a>`).join("");
    if (q) html += `<a href="browse.html?q=${encodeURIComponent(input.value.trim())}"><span class="thumb">${icon("arrow-right")}</span><span><span class="t">See all results for “${esc(input.value.trim())}”</span></span></a>`;
    if (!its.length && !cats.length && !pages.length) html = `<div class="none">Nothing matches “${esc(input.value)}” yet.<br>Press Enter to search all files.</div>`;
    return html;
  }


  // Arrow keys move through results; Enter opens one, or all results for the query
  function searchKeys(e, input, results, active) {
    const links = $$("a", results);
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && links.length) {
      e.preventDefault();
      active = (active + (e.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
      links.forEach((l, i) => l.classList.toggle("is-active", i === active));
      links[active].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (links[active]) dsGo(links[active].href);
      else if (input.value.trim()) dsGo(`browse.html?q=${encodeURIComponent(input.value.trim())}`);
    }
    return active;
  }

  /* Home: the big search bar above the headline, with results right under it */
  function heroSearch() {
    const form = $("[data-hsearch]");
    if (!form) return;
    const input = $("input", form), results = $("[data-hsearch-results]", form);
    let active = -1;
    const show = on => { form.classList.toggle("is-open", on); input.setAttribute("aria-expanded", on); };
    // suggestions only once something is typed; clicking into an empty field shows nothing
    const render = () => { active = -1; if (!input.value.trim()) { show(false); return; } results.innerHTML = searchHtml(input.value); show(true); };
    input.addEventListener("focus", render);
    input.addEventListener("input", render);
    input.addEventListener("keydown", e => {
      if (e.key === "Escape") { show(false); input.blur(); return; }
      active = searchKeys(e, input, results, active);
    });
    form.addEventListener("submit", e => { e.preventDefault(); if (input.value.trim()) dsGo(`browse.html?q=${encodeURIComponent(input.value.trim())}`); else input.focus(); });
    document.addEventListener("pointerdown", e => { if (!form.contains(e.target)) show(false); });
    // Placeholder cycles through ideas while the field is empty and idle
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ideas = $$("[data-hsearch-ideas] span", form).map(x => x.textContent);
    let n = 0;
    if (!calm && ideas.length) setInterval(() => {
      if (document.activeElement === input || input.value) return;
      n = (n + 1) % ideas.length;
      input.classList.add("is-swap");
      setTimeout(() => { input.placeholder = ideas[n]; input.classList.remove("is-swap"); }, 220);
    }, 2800);
  }

  /* Ctrl+K "jump to" palette: pages, tools, actions and recent visits. Files are found by the big
     search on the home page; typing a file name here hands it over with "Search files for …". */
  const RECENT = "ds-recent-pages";
  function rememberVisit() {
    const page = (location.pathname.split("/").pop() || "index.html");
    if (/^(index\.html)?$/.test(page) || /checkout|account/.test(page)) return;
    let t = document.title.split(" · ")[0], img = "";
    if (page === "item.html") {
      const id = new URLSearchParams(location.search).get("id"), it = items.find(x => x.id === id);
      if (!it) return; t = it.title; img = it.preview;
    }
    const h = page + (page === "item.html" ? location.search : "");
    try {
      const list = JSON.parse(localStorage.getItem(RECENT) || "[]").filter(r => r.h !== h);
      list.unshift({ h, t, img });
      localStorage.setItem(RECENT, JSON.stringify(list.slice(0, 8)));
    } catch (e) {}
  }

  function searchModal() {
    const root = document.documentElement;
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const wrap = document.createElement("div");
    wrap.className = "search-modal is-jump";
    wrap.innerHTML = `
      <div class="search-box" role="dialog" aria-modal="true" aria-label="Jump to">
        <label class="search-field">${icon("search")}<span class="sr-only">Jump to</span>
          <input type="search" placeholder="Jump to a page, tool or action…" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="jump-list">
          <span class="kbd">Esc</span>
        </label>
        <div class="search-results" id="jump-list" role="listbox"></div>
        <div class="jump-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
      </div>`;
    document.body.appendChild(wrap);
    const input = $("input", wrap), results = $(".search-results", wrap);
    const here = location.pathname.split("/").pop() || "index.html";
    const dark = () => root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    const tile = id => TOOL_TILE[id] ? sideTile(id) : sideIcon(id);

    // [kind, title, subtitle, icon html, href or action, keywords]
    const tools = [
      ["palettes.html", "Palettes", "Colour palettes", tile("palettes"), "colour color palette generator scheme"],
      ["qr.html", "QR Code Studio", "Designed QR codes", tile("qr"), "qr code wifi whatsapp link"],
      ["barcode.html", "Barcode Studio", "EAN, UPC and Code 128", tile("barcode"), "barcode ean upc code 128"],
      ["convert.html", "Image Converter", "Convert and compress images", tile("convert"), "image converter compress resize jpg png webp avif heic photo"],
      ["watermark.html", "Watermark Studio", "Watermark your photos", tile("watermark"), "watermark logo copyright protect photo name stamp"],
      ["pdf.html", "PDF Studio", "Edit, sign and organise PDFs", tile("pdf"), "pdf editor sign merge split redact rotate pages document"],
      ["canvas.html", "Playground", "Design editor in your browser", CANVAS_MARK, "design editor draw fonts canvas playground"]
    ].map(([h, t, s, ic, k]) => ({ group: "Tools", t, s, ic, h, k }));
    const pages = [
      ["index.html", "Home", "Start page", "home", "home start"],
      ["browse.html", "Browse all", "Every file in one place", "browse-all", "browse all files"],
      ["browse.html?cat=mockups", "Mockups", "PSD mockups", "mockups", "mockup psd"],
      ["browse.html?cat=logos", "Logos", "Vector and exclusive logos", "logos", "logo vector exclusive"],
      ["browse.html?cat=templates", "Templates", "Editable templates", "templates", "template"],
      ["websites.html", "Websites", "Websites built for business", "websites", "website web design"],
      ["portfolio.html", "Portfolio", "Brands I've built", "portfolio", "portfolio work clients"],
      ["pricing.html", "Pricing", "Website packages", "pricing", "price pricing packages cost store"],
      ["learn.html", "Learn", "Design Basics course", "learn", "learn course lessons tutorial"],
      ["license.html", "License", "What you can do with the files", "license", "license licence commercial use faq"]
    ].map(([h, t, s, ic, k]) => ({ group: "Pages", t, s, ic: sideIcon(ic), h, k }));
    const lessons = [["colour", "Colour"], ["type", "Typography"], ["layout", "Layout"], ["hierarchy", "Hierarchy"], ["logos", "Logos"], ["mockups", "Mockups"]]
      .map(([k, t]) => ({ group: "Learn", t: t + " lesson", s: "Design Basics", ic: sideIcon("learn"), h: `learn.html#lesson-${k}`, k: "lesson learn " + t }));
    const actions = () => [
      { t: dark() ? "Switch to light mode" : "Switch to dark mode", s: "Appearance", ic: icon(dark() ? "sun" : "moon"), act: "theme", k: "theme dark light mode appearance night" },
      $("[data-side-fold]") && matchMedia("(min-width: 900px)").matches
        ? { t: root.hasAttribute("data-rail") ? "Expand the side menu" : "Collapse the side menu", s: "Layout", ic: sideIcon("fold"), act: "fold", key: [MOD, "\\"], k: "sidebar side menu collapse expand fold" } : null,
      { t: "Chat on WhatsApp", s: "Ask me anything", ic: `<img class="jw" src="assets/brand/whatsapp.svg?v=wa1" alt="" width="18" height="18">`, h: waLink("Hi Drafty Labs, "), ext: 1, k: "whatsapp chat contact message" },
      { t: "Book a website", s: "Chat on WhatsApp", ic: sideIcon("websites"), h: waLink("Hi Drafty Labs, I'd like to book a website."), ext: 1, k: "book website hire quote" },
      { t: "Get a custom logo", s: "Chat on WhatsApp", ic: sideIcon("logos"), h: waLink("Hi Drafty Labs, I'd like a custom logo designed."), ext: 1, k: "custom logo design hire" },
      { t: "Copy link to this page", s: "Share", ic: icon("link"), act: "copy", k: "copy link share url" },
      { t: "Open settings", s: "Language, text size, downloads", ic: icon("settings"), act: "settings", k: "settings preferences language text size" },
      matchMedia("(hover: hover)").matches ? { t: "Keyboard shortcuts", s: "Every key the site knows", ic: icon("command"), act: "keys", key: ["?"], k: "keyboard shortcuts keys hotkeys help" } : null
    ].filter(Boolean).map(a => Object.assign(a, { group: "Actions" }));
    const recent = () => {
      let list = [];
      try { list = JSON.parse(localStorage.getItem(RECENT) || "[]"); } catch (e) {}
      return list.filter(r => r.h !== here + (here === "item.html" ? location.search : "")).slice(0, 4).map(r => {
        const known = [...tools, ...pages].find(x => x.h === r.h);
        if (known) return Object.assign({}, known, { group: "Recent" });
        return { group: "Recent", t: r.t, s: r.h.startsWith("item.html") ? "File" : "Page", h: r.h,
          ic: r.img ? `<img ${imgSrc(r.img, "sm")} alt="" loading="lazy">` : icon("clock"), k: "" };
      });
    };

    let rows = [], active = 0;
    const score = (r, q) => {
      const t = r.t.toLowerCase(), k = (r.k || "") + " " + r.s.toLowerCase();
      if (t.startsWith(q)) return 3;
      if (t.split(/\s+/).some(w => w.startsWith(q))) return 2;
      return t.includes(q) || k.includes(q) ? 1 : 0;
    };
    const render = () => {
      const raw = input.value.trim(), q = raw.toLowerCase();
      if (!q) rows = [...recent(), ...tools, ...pages, ...actions()];
      else {
        rows = [...tools, ...pages, ...actions(), ...lessons].map(r => [r, score(r, q)]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]);
        // group the matches again so the headings stay together, best group first
        const order = [...new Set(rows.map(r => r.group))];
        rows = order.flatMap(g => rows.filter(r => r.group === g));
        rows.push({ group: "Files", t: `Search files for “${raw}”`, s: "Mockups, logos and templates", ic: icon("search"), h: `browse.html?q=${encodeURIComponent(raw)}`, k: "" });
      }
      active = 0;
      let g = "", html = "";
      rows.forEach((r, i) => {
        if (r.group !== g) { g = r.group; html += `<div class="group" role="presentation">${g}</div>`; }
        html += `<a href="${esc(r.h || "#")}" data-i="${i}" role="option" id="jump-${i}"${r.ext ? ' target="_blank" rel="noopener"' : ""}${r.act ? ` data-act="${r.act}"` : ""}>
          <span class="thumb">${r.ic}</span><span class="jt"><span class="t">${esc(r.t)}</span><span class="s">${esc(r.s)}</span></span>${r.ext ? `<span class="jk">${icon("arrow-up-right")}</span>` : ""}${r.key ? `<span class="jk jk-keys">${r.key.map(k => `<kbd>${esc(k)}</kbd>`).join("")}</span>` : ""}</a>`;
      });
      results.innerHTML = html;
      mark();
    };
    const mark = () => {
      $$("a", results).forEach((a, i) => { a.classList.toggle("is-active", i === active); a.setAttribute("aria-selected", i === active); });
      const a = $(`a[data-i="${active}"]`, results);
      if (a) { a.scrollIntoView({ block: "nearest" }); input.setAttribute("aria-activedescendant", a.id); }
    };
    const run = a => {
      const act = a.dataset.act;
      if (!act) { close(); if (a.target === "_blank") open_(a.href); else dsGo(a.href); return; }
      close();
      if (act === "theme") {
        const t = dark() ? "light" : "dark";
        try { localStorage.setItem("ds-theme", t); } catch (e) {}
        if (!root.hasAttribute("data-theme-lock")) root.dataset.theme = t;
        const meta = $('meta[name="theme-color"]'); if (meta) meta.setAttribute("content", getComputedStyle(document.body).backgroundColor);
      } else if (act === "fold") { const f = $("[data-side-fold]"); if (f) f.click(); }
      else if (act === "copy") copy(location.href, "Link copied");
      else if (act === "settings") { const b = $("[data-open-settings]"); if (b) b.click(); }
      else if (act === "keys" && window.DSKeys) window.DSKeys();
    };
    const open_ = h => window.open(h, "_blank", "noopener");
    const open = () => { const mm = $("#mobile-menu.is-open"); if (mm) $(".menu-btn").click(); wrap.classList.add("is-open"); document.body.style.overflow = "hidden"; input.value = ""; render(); results.scrollTop = 0; input.focus(); };
    const close = () => { wrap.classList.remove("is-open"); document.body.style.overflow = ""; };
    input.addEventListener("input", render);
    input.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); if (!rows.length) return;
        active = (active + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length; mark();
      } else if (e.key === "Enter") {
        e.preventDefault(); const a = $(`a[data-i="${active}"]`, results); if (a) run(a);
      }
    });
    results.addEventListener("click", e => { const a = e.target.closest("a"); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); run(a); });
    results.addEventListener("pointermove", e => { const a = e.target.closest("a"); if (a && +a.dataset.i !== active) { active = +a.dataset.i; $$("a", results).forEach((x, i) => { x.classList.toggle("is-active", i === active); x.setAttribute("aria-selected", i === active); }); } });
    wrap.addEventListener("click", e => { if (e.target === wrap) close(); });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && wrap.classList.contains("is-open")) close();
      // Ctrl+K / Cmd+K from any page (Canvas keeps its own command palette)
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !/canvas\.html/.test(location.pathname)) {
        e.preventDefault();
        if (wrap.classList.contains("is-open")) close(); else open();
        return;
      }
      // "/" goes to the file search on the home page; elsewhere it opens this palette
      if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName)) {
        e.preventDefault();
        const hs = $("[data-hsearch] input");
        if (hs) { hs.scrollIntoView({ block: "center", behavior: "smooth" }); hs.focus({ preventScroll: true }); } else open();
      }
    });
    $$("[data-open-search]").forEach(b => b.addEventListener("click", open));
    rememberVisit();
  }

  /* ---------- Top bar (desktop): menu toggle and page name, search in the middle, quick links on the right ----------
     Sits at the top of the page beside the side menu and stays put while you scroll. Not on Canvas, which has
     its own menu bar. Phones keep their own top bar. */
  function topNav() {
    const shell = $(".shell"), kind = document.body.dataset.page;
    if (!shell || kind === "canvas") return;
    const cur = $('.side-link[aria-current="page"]');
    const name = cur ? cur.dataset.label : document.title.split(" · ")[0];
    const mac = /Mac|iPhone|iPad/.test(navigator.platform);
    const el = document.createElement("header");
    el.className = "tnav";
    el.innerHTML = `
      <div class="tnav-l">
        <button class="tnav-icon" type="button" data-tnav-fold aria-label="Collapse menu">${sideIcon("fold")}</button>
        <span class="tnav-hist">
          <button class="tnav-icon" type="button" data-tnav-back aria-label="Back" data-tip="Back  ${mac ? "⌘[" : "Alt ←"}">${icon("chevron-left")}</button>
          <button class="tnav-icon" type="button" data-tnav-fwd aria-label="Forward" data-tip="Forward  ${mac ? "⌘]" : "Alt →"}">${icon("chevron-right")}</button>
        </span>
        <span class="tnav-page">${esc(name || "Drafty Labs")}</span>
      </div>
      <button class="tnav-search" type="button" data-tnav-search>
        ${icon("search")}<span>Jump to…</span>
        <span class="tnav-keys" aria-hidden="true"><kbd>${mac ? "⌘" : "Ctrl"}</kbd><kbd>K</kbd></span>
      </button>
      <nav class="tnav-r" aria-label="Quick links">
        <a class="tnav-btn tnav-wa" href="https://wa.me/${DS.site.whatsapp}?text=${encodeURIComponent("Hi Drafty Labs, ")}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp"><img src="assets/brand/whatsapp.svg?v=wa1" alt="" width="16" height="16">WhatsApp</a>
        <a class="tnav-btn" href="learn.html">Learn</a>
        ${DS.site.chat === false ? "" : `<button class="tnav-btn" type="button" data-tnav-ask><img src="assets/drafty.svg?v=d4" alt="" width="18" height="18">Ask</button>`}
        <a class="tnav-icon tnav-ring" href="browse.html" aria-label="Browse all files" data-tip="Browse all files">${sideIcon("browse-all")}</a>
        <a class="tnav-me" href="account.html" aria-label="Your account"><svg viewBox="0 0 32 32" aria-hidden="true"><defs><clipPath id="tnav-av"><circle cx="16" cy="16" r="16"/></clipPath></defs><g clip-path="url(#tnav-av)"><rect width="32" height="32" class="av-bg"/><circle cx="16" cy="12.4" r="5.6" class="av-fg"/><ellipse cx="16" cy="30.5" rx="11" ry="9.5" class="av-fg"/></g></svg></a>
      </nav>`;
    shell.prepend(el);
    document.documentElement.classList.add("has-tnav");
    // the toggle drives the side menu's own fold button, so the two never disagree
    const fold = $("[data-side-fold]"), tf = $("[data-tnav-fold]", el);
    const sync = () => tf.setAttribute("aria-label", document.documentElement.hasAttribute("data-rail") ? "Expand menu" : "Collapse menu");
    tf.addEventListener("click", () => { if (fold) fold.click(); sync(); });
    sync();
    $("[data-tnav-search]", el).addEventListener("click", () => { const b = $("[data-open-search]"); if (b) b.click(); });
    const ask = $("[data-tnav-ask]", el);
    if (ask) ask.addEventListener("click", () => { const f = $(".ch-fab"); if (f) f.click(); });
    const onScroll = () => el.classList.toggle("is-scrolled", scrollY > 4);
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    // Back and forward, like an app window. Browsers with the Navigation API say whether each way is
    // open; elsewhere Back is on when you came from another page of the site, and Forward stays on.
    const back = $("[data-tnav-back]", el), fwd = $("[data-tnav-fwd]", el);
    const nav = window.navigation;
    const paintHist = () => {
      const canBack = nav && "canGoBack" in nav ? nav.canGoBack : history.length > 1 && sameSiteReferrer();
      back.disabled = !canBack;
      fwd.disabled = nav && "canGoForward" in nav ? !nav.canGoForward : false;
    };
    back.addEventListener("click", () => history.back());
    fwd.addEventListener("click", () => history.forward());
    if (nav && nav.addEventListener) nav.addEventListener("currententrychange", paintHist);
    addEventListener("pageshow", paintHist);
    paintHist();
    tf.dataset.tip = `${tf.getAttribute("aria-label")}  ${mac ? "⌘" : "Ctrl "}\\`;
    new MutationObserver(() => { tf.dataset.tip = `${tf.getAttribute("aria-label")}  ${mac ? "⌘" : "Ctrl "}\\`; }).observe(tf, { attributes: true, attributeFilter: ["aria-label"] });
  }
  const sameSiteReferrer = () => { try { return !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { return false; } };


  /* ---------- Skeleton loading for pictures ----------
     Any picture that hasn't arrived yet shimmers in its own spot, then fades in. Tiny icons are left alone. */
  function skeletons() {
    const watch = img => {
      if (img.dataset.sk || img.complete && img.naturalWidth) return;
      img.dataset.sk = "1";
      const r = img.getBoundingClientRect();
      if (r.width && r.width < 36 && r.height < 36) return;
      img.classList.add("sk-wait");
      const done = () => { img.classList.remove("sk-wait"); if (img.naturalWidth) img.classList.add("sk-in"); };
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
    };
    $$("img").forEach(watch);
    new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      if (n.tagName === "IMG") watch(n); else n.querySelectorAll && n.querySelectorAll("img").forEach(watch);
    }))).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- Smooth scrolling ----------
     Mark the page while it's being scrolled so decorative animations pause (see .is-scrolling in the CSS).
     The class goes on once per scroll gesture and comes off ~160ms after the last scroll event. */
  function scrollCalm() {
    const html = document.documentElement;
    let t = 0;
    // capture: also catches scrolling inside panels (quick view, chat, menus), whose scroll events don't bubble
    document.addEventListener("scroll", () => {
      if (!html.classList.contains("is-scrolling")) html.classList.add("is-scrolling");
      clearTimeout(t);
      t = setTimeout(() => html.classList.remove("is-scrolling"), 160);
    }, { passive: true, capture: true });
  }

  /* ---------- Logo request: a three-step form that sends a neat brief to WhatsApp ----------
     Opened by any [data-logo-request] button. Answers are kept while the page is open. */
  const LOGO_WA = DS.site.whatsapp;   // logo requests go to the site's WhatsApp (js/data.js)
  function logoRequest() {
    // each kind of logo shown with Drafty Labs as the example
    const TYPES = [
      ["Wordmark", "The name in a custom font", `<svg class="lr-ex is-word" viewBox="360.7 451.2 498.4 97.6" aria-hidden="true"><path fill="currentColor" d="M361.74,452.72v74.77h26.37c22.28,0,35.39-13.89,35.39-37.51s-13.16-37.25-35.39-37.25h-26.37ZM373.35,462.72h13.68c15.8,0,24.61,9.74,24.61,27.36s-8.76,27.36-24.61,27.36h-13.68v-54.71ZM433.18,527.49h11.19v-32.64c0-7.72,4.46-12.54,11.66-12.54,2.18,0,4.15.26,5.03.62v-10.41c-.83-.15-2.23-.41-3.84-.41-6.42,0-11.29,3.78-13.11,10.15h-.26v-9.28h-10.67v54.51ZM482.81,528.42c7.15,0,14.04-3.84,17.2-9.9h.26v8.96h10.73v-37.56c0-10.93-8.45-17.93-21.66-17.93s-21.87,7.25-22.49,17.1h10.57c.98-4.87,5.03-7.98,11.5-7.98,6.84,0,10.93,3.63,10.93,9.69v4.2l-14.92.88c-12.95.73-20.26,6.58-20.26,16.11s7.46,16.42,18.13,16.42ZM485.92,519.56c-6.01,0-9.95-3.11-9.95-7.88s3.78-7.61,10.47-8.08l13.42-.83v4.3c0,7.1-6.11,12.49-13.94,12.49ZM525.07,527.49h11.24v-45.65h10.88v-8.76h-11.04v-5.13c0-4.82,2.28-7.25,7.15-7.25,1.5,0,3.01.1,4.09.31v-8.29c-1.45-.26-3.99-.52-6.27-.52-11.09,0-16.06,4.97-16.06,15.54v5.34h-7.51v8.76h7.51v45.65ZM559.26,460.08v12.9h-7.93v8.86h7.93v31.3c0,10.52,4.3,14.72,15.34,14.72,2.49,0,4.97-.21,6.22-.52v-8.86c-.73.16-2.54.26-3.68.26-4.56,0-6.63-2.12-6.63-6.84v-30.05h10.36v-8.86h-10.36v-12.9h-11.24ZM595.42,547.8c11.35,0,16.68-4.25,21.35-17.46l20.47-57.36h-11.81l-13.83,44.35h-.16l-13.83-44.35h-12.13l19.69,54.56c0,.05-.98,3.26-.98,3.37-1.71,5.6-4.46,7.77-9.69,7.77-.93,0-2.8,0-3.63-.21v9.07c.83.15,3.68.26,4.56.26ZM691.52,517.44h-34.82v-64.72h-11.61v74.77h46.42v-10.05ZM716.07,528.42c7.15,0,14.04-3.84,17.2-9.9h.26v8.96h10.72v-37.56c0-10.93-8.44-17.93-21.66-17.93s-21.86,7.25-22.49,17.1h10.57c.99-4.87,5.02-7.98,11.5-7.98,6.84,0,10.93,3.63,10.93,9.69v4.2l-14.92.88c-12.95.73-20.26,6.58-20.26,16.11s7.46,16.42,18.13,16.42ZM719.18,519.56c-6.01,0-9.95-3.11-9.95-7.88s3.78-7.61,10.47-8.08l13.42-.83v4.3c0,7.1-6.12,12.49-13.94,12.49ZM784.09,528.42c13.83,0,22.75-10.88,22.75-28.19s-8.96-28.13-22.69-28.13c-7.72,0-13.94,3.83-17.2,10.15h-.26v-29.53h-11.19v74.77h10.88v-9.28h.21c3.37,6.32,9.53,10.21,17.51,10.21ZM781.08,481.53c8.81,0,14.25,7.25,14.25,18.7s-5.44,18.7-14.25,18.7-14.46-7.36-14.46-18.7,5.96-18.7,14.46-18.7ZM814.54,488.42c0,7.62,4.97,12.75,14.82,15.13l9.74,2.38c5.7,1.45,7.77,3.37,7.77,6.84,0,4.4-4.15,7.2-10.88,7.2s-10.88-2.9-11.76-8.13h-11.09c.88,10,9.43,16.68,22.33,16.68s22.64-6.84,22.64-16.79c0-8.03-4.15-12.18-15.13-14.82l-9.17-2.12c-5.65-1.4-8.34-3.68-8.34-7.05,0-4.3,4.04-7.25,10.1-7.25s10.26,3.06,10.78,7.98h10.52c-.36-9.69-8.86-16.47-20.98-16.47-12.75,0-21.35,6.68-21.35,16.42Z"/></svg>`],
      ["Lettermark", "Initials or one letter", `<svg class="lr-ex is-letter" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="currentColor"/><text x="20" y="27" text-anchor="middle" font-family="Inter Display, Inter, sans-serif" font-size="17" font-weight="800" letter-spacing="-.8" fill="var(--lr-on)">DL</text><rect x="27.5" y="7" width="5" height="5" rx="2.5" fill="#1f7aff"/></svg>`],
      ["Icon + name", "A symbol beside the name", `<svg class="lr-ex is-full" viewBox="141.38 416 717.23 168" aria-hidden="true"><path fill="currentColor" d="M222.88,583.49c-2.08,0-4.16-.08-6.21-.24-39.77-3.01-71.54-34.78-74.55-74.55-.16-2.05-.24-4.12-.24-6.21,27.78,0,46.03,0,58.02,3.26,5.49,1.5,9.67,3.68,12.85,6.86,3.18,3.18,5.36,7.36,6.86,12.85h0c3.26,12,3.26,30.25,3.26,58.02ZM216.67,416.74c-39.77,3.01-71.54,34.78-74.55,74.55-.16,2.05-.24,4.12-.24,6.21,27.78,0,46.03,0,58.02-3.26,5.49-1.5,9.67-3.68,12.85-6.86,3.18-3.18,5.36-7.36,6.86-12.85h0c3.26-12,3.26-30.25,3.26-58.02-2.08,0-4.16.08-6.21.24ZM250.85,505.76c-5.49,1.5-9.67,3.68-12.85,6.86-3.18,3.18-5.37,7.37-6.86,12.87-3.26,11.99-3.26,30.24-3.26,58.01,2.08,0,4.16-.08,6.21-.24,39.77-3.01,71.54-34.78,74.55-74.55.16-2.05.24-4.12.24-6.21-27.78,0-46.03,0-58.02,3.26Z"/><path fill="#1f7aff" d="M308.64,491.29c-3.01-39.77-34.78-71.54-74.55-74.55-2.05-.16-4.12-.24-6.21-.24,0,27.76,0,46.01,3.26,58h0c1.49,5.5,3.68,9.69,6.86,12.88,3.18,3.18,7.36,5.36,12.85,6.86,11.99,3.26,30.24,3.26,58.02,3.26,0-2.08-.08-4.16-.24-6.21Z"/><path fill="currentColor" transform="translate(0 9.9)" d="M361.74,452.72v74.77h26.37c22.28,0,35.39-13.89,35.39-37.51s-13.16-37.25-35.39-37.25h-26.37ZM373.35,462.72h13.68c15.8,0,24.61,9.74,24.61,27.36s-8.76,27.36-24.61,27.36h-13.68v-54.71ZM433.18,527.49h11.19v-32.64c0-7.72,4.46-12.54,11.66-12.54,2.18,0,4.15.26,5.03.62v-10.41c-.83-.15-2.23-.41-3.84-.41-6.42,0-11.29,3.78-13.11,10.15h-.26v-9.28h-10.67v54.51ZM482.81,528.42c7.15,0,14.04-3.84,17.2-9.9h.26v8.96h10.73v-37.56c0-10.93-8.45-17.93-21.66-17.93s-21.87,7.25-22.49,17.1h10.57c.98-4.87,5.03-7.98,11.5-7.98,6.84,0,10.93,3.63,10.93,9.69v4.2l-14.92.88c-12.95.73-20.26,6.58-20.26,16.11s7.46,16.42,18.13,16.42ZM485.92,519.56c-6.01,0-9.95-3.11-9.95-7.88s3.78-7.61,10.47-8.08l13.42-.83v4.3c0,7.1-6.11,12.49-13.94,12.49ZM525.07,527.49h11.24v-45.65h10.88v-8.76h-11.04v-5.13c0-4.82,2.28-7.25,7.15-7.25,1.5,0,3.01.1,4.09.31v-8.29c-1.45-.26-3.99-.52-6.27-.52-11.09,0-16.06,4.97-16.06,15.54v5.34h-7.51v8.76h7.51v45.65ZM559.26,460.08v12.9h-7.93v8.86h7.93v31.3c0,10.52,4.3,14.72,15.34,14.72,2.49,0,4.97-.21,6.22-.52v-8.86c-.73.16-2.54.26-3.68.26-4.56,0-6.63-2.12-6.63-6.84v-30.05h10.36v-8.86h-10.36v-12.9h-11.24ZM595.42,547.8c11.35,0,16.68-4.25,21.35-17.46l20.47-57.36h-11.81l-13.83,44.35h-.16l-13.83-44.35h-12.13l19.69,54.56c0,.05-.98,3.26-.98,3.37-1.71,5.6-4.46,7.77-9.69,7.77-.93,0-2.8,0-3.63-.21v9.07c.83.15,3.68.26,4.56.26ZM691.52,517.44h-34.82v-64.72h-11.61v74.77h46.42v-10.05ZM716.07,528.42c7.15,0,14.04-3.84,17.2-9.9h.26v8.96h10.72v-37.56c0-10.93-8.44-17.93-21.66-17.93s-21.86,7.25-22.49,17.1h10.57c.99-4.87,5.02-7.98,11.5-7.98,6.84,0,10.93,3.63,10.93,9.69v4.2l-14.92.88c-12.95.73-20.26,6.58-20.26,16.11s7.46,16.42,18.13,16.42ZM719.18,519.56c-6.01,0-9.95-3.11-9.95-7.88s3.78-7.61,10.47-8.08l13.42-.83v4.3c0,7.1-6.12,12.49-13.94,12.49ZM784.09,528.42c13.83,0,22.75-10.88,22.75-28.19s-8.96-28.13-22.69-28.13c-7.72,0-13.94,3.83-17.2,10.15h-.26v-29.53h-11.19v74.77h10.88v-9.28h.21c3.37,6.32,9.53,10.21,17.51,10.21ZM781.08,481.53c8.81,0,14.25,7.25,14.25,18.7s-5.44,18.7-14.25,18.7-14.46-7.36-14.46-18.7,5.96-18.7,14.46-18.7ZM814.54,488.42c0,7.62,4.97,12.75,14.82,15.13l9.74,2.38c5.7,1.45,7.77,3.37,7.77,6.84,0,4.4-4.15,7.2-10.88,7.2s-10.88-2.9-11.76-8.13h-11.09c.88,10,9.43,16.68,22.33,16.68s22.64-6.84,22.64-16.79c0-8.03-4.15-12.18-15.13-14.82l-9.17-2.12c-5.65-1.4-8.34-3.68-8.34-7.05,0-4.3,4.04-7.25,10.1-7.25s10.26,3.06,10.78,7.98h10.52c-.36-9.69-8.86-16.47-20.98-16.47-12.75,0-21.35,6.68-21.35,16.42Z"/></svg>`],
      ["Emblem", "The logo inside a badge", `<svg class="lr-ex is-emblem" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="23" fill="currentColor"/><circle cx="24" cy="24" r="19.5" fill="none" stroke="var(--lr-on)" stroke-opacity=".35" stroke-width=".8"/><g transform="translate(24 24) scale(.15) translate(-274.07 -500)"><path fill="var(--lr-on)" d="M271.84,574.5c-1.86,0-3.71-.07-5.54-.21-35.49-2.69-63.83-31.03-66.52-66.52-.14-1.83-.21-3.68-.21-5.54,24.79,0,41.07,0,51.77,2.91,4.9,1.34,8.63,3.28,11.47,6.12,2.84,2.84,4.78,6.57,6.12,11.47h0c2.91,10.71,2.91,26.99,2.91,51.77Z"/><path fill="var(--lr-on)" d="M271.84,425.5c0,24.78,0,41.06-2.91,51.76h0c-1.34,4.91-3.28,8.64-6.12,11.48-2.84,2.84-6.57,4.78-11.47,6.12-10.7,2.91-26.98,2.91-51.77,2.91,0-1.86.07-3.71.21-5.54,2.69-35.49,31.03-63.83,66.52-66.52,1.83-.14,3.68-.21,5.54-.21Z"/><path fill="var(--lr-on)" d="M348.57,502.23c0,1.86-.07,3.71-.21,5.54-2.69,35.49-31.03,63.83-66.52,66.52-1.83.14-3.68.21-5.54.21,0-24.78,0-41.06,2.91-51.76,1.33-4.9,3.28-8.64,6.12-11.48,2.84-2.84,6.57-4.78,11.47-6.12,10.7-2.91,26.98-2.91,51.77-2.91Z"/><path fill="#1f7aff" d="M348.57,497.77c-24.79,0-41.07,0-51.77-2.91-4.9-1.34-8.63-3.28-11.47-6.12s-4.79-6.58-6.12-11.48h0c-2.91-10.71-2.91-26.99-2.91-51.76,1.86,0,3.71.07,5.54.21,35.49,2.69,63.83,31.03,66.52,66.52.14,1.83.21,3.68.21,5.54Z"/></g></svg>`],
      ["Mascot", "A friendly character", `<img class="lr-ex is-mascot" src="assets/drafty.svg?v=d4" alt="" width="40" height="40">`]];
    const INDUSTRY = ["Construction", "Food & drink", "Beauty", "Fashion", "Tech", "Retail", "Other"];
    const FEEL = ["Modern", "Bold", "Elegant", "Playful", "Minimal", "Classic", "Luxury", "Friendly"];
    const COLOURS = [["Black", "#111111"], ["White", "#ffffff"], ["Blue", "#1f7aff"], ["Red", "#e5383b"], ["Orange", "#ff8a1a"], ["Gold", "#d4a017"], ["Green", "#2bb673"], ["Purple", "#7a5cff"], ["Pink", "#ff4f9a"]];
    const USES = ["Social media", "Signage", "Clothing", "Packaging", "Website", "Business cards"];
    const WHEN = ["As soon as possible", "Within a week", "Within 2 weeks", "No rush"];
    const st = { brand: "", slogan: "", industry: "", type: "", feel: [], colours: [], anyColour: false, uses: [], when: "", notes: "", name: "", email: "" };
    let step = 0, root = null, lastFocus = null;

    const chips = (key, list, multi, max) => list.map(v => `<button type="button" class="lr-chip" data-k="${key}" data-v="${esc(v)}"${multi ? ` data-multi${max ? ` data-max="${max}"` : ""}` : ""} aria-pressed="false">${esc(v)}</button>`).join("");
    const html = () => `
      <div class="lr-scrim" data-lr-close></div>
      <div class="lr-card" role="dialog" aria-modal="true" aria-labelledby="lr-title">
        <header class="lr-head">
          ${DS.site.chat === false ? "" : `<img class="lr-drafty" src="assets/drafty.svg?v=d4" alt="" width="40" height="40">`}
          <div><span class="lr-eyebrow">Logo request</span><h2 id="lr-title">Let's design your logo.</h2></div>
          <button class="lr-x" type="button" data-lr-close aria-label="Close">${icon("close")}</button>
        </header>
        <div class="lr-steps" aria-hidden="true"><i></i><i></i><i></i></div>
        <p class="lr-steplabel" aria-live="polite"></p>
        <div class="lr-body">
          <section class="lr-step" data-step="0">
            <div class="lr-pair">
            <label class="lr-field"><span>Brand name <em>*</em></span><input type="text" data-f="brand" maxlength="60" placeholder="e.g. Kaven Construction" autocomplete="organization"><small class="lr-miss" role="alert"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><rect x="9" y="5" width="2" height="6.5" rx="1" fill="#fff"/><circle cx="10" cy="14.4" r="1.2" fill="#fff"/></svg><span></span></small></label>
            <label class="lr-field"><span>Slogan <small>optional</small></span><input type="text" data-f="slogan" maxlength="80" placeholder="e.g. Built to last"></label>
            </div>
            <div class="lr-field"><span>What does the business do?</span><div class="lr-chips">${chips("industry", INDUSTRY)}</div></div>
          </section>
          <section class="lr-step" data-step="1" hidden>
            <div class="lr-field"><span>What kind of logo? <em>*</em></span>
              <div class="lr-types">${TYPES.map(([n, d, svg]) => `<button type="button" class="lr-type" data-k="type" data-v="${n}" aria-pressed="false"><span class="lr-ex-box">${svg}</span><b>${n}</b><small>${d}</small></button>`).join("")}</div><small class="lr-miss" role="alert"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><rect x="9" y="5" width="2" height="6.5" rx="1" fill="#fff"/><circle cx="10" cy="14.4" r="1.2" fill="#fff"/></svg><span></span></small></div>
            <div class="lr-field"><span>How should it feel? <small>up to 3</small></span><div class="lr-chips">${chips("feel", FEEL, true, 3)}</div></div>
            <div class="lr-field"><span>Colours <small>pick any</small></span>
              <div class="lr-swatches">${COLOURS.map(([n, c]) => `<button type="button" class="lr-sw" data-k="colours" data-v="${n}" data-multi aria-pressed="false" aria-label="${n}" data-tip="${n}" style="--c:${c}"></button>`).join("")}
                <button type="button" class="lr-chip" data-k="anyColour" data-v="1" aria-pressed="false">You choose</button></div></div>
          </section>
          <section class="lr-step" data-step="2" hidden>
            <div class="lr-field"><span>Where will it be used?</span><div class="lr-chips">${chips("uses", USES, true)}</div></div>
            <div class="lr-field"><span>When do you need it?</span><div class="lr-chips">${chips("when", WHEN)}</div></div>
            <label class="lr-field"><span>Anything else? <small>optional</small></span><textarea data-f="notes" rows="3" maxlength="600" placeholder="Ideas, logos you like, things to avoid…"></textarea></label>
            <div class="lr-two">
              <label class="lr-field"><span>Your name <small>optional</small></span><input type="text" data-f="name" maxlength="60" placeholder="So I know who I'm talking to" autocomplete="name"></label>
              <label class="lr-field"><span>Email <em>*</em></span><input type="email" data-f="email" maxlength="120" placeholder="you@example.com" autocomplete="email" inputmode="email"><small class="lr-miss" role="alert"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><rect x="9" y="5" width="2" height="6.5" rx="1" fill="#fff"/><circle cx="10" cy="14.4" r="1.2" fill="#fff"/></svg><span></span></small></label>
            </div>
            <p class="lr-hint">I'll send your finished logo files to this email.</p>
          </section>
        </div>
        <p class="lr-err" role="alert"></p>
        <footer class="lr-foot">
          <button type="button" class="lr-back" data-lr-back>Back</button>
          <button type="button" class="lr-next" data-lr-next>Continue</button>
          <a class="lr-send" href="#" target="_blank" rel="noopener" data-lr-send hidden><span class="wa-ic" aria-hidden="true"></span>Send on WhatsApp</a>
        </footer>
      </div>`;

    const LABELS = ["Step 1 of 3 · Your brand", "Step 2 of 3 · The look", "Step 3 of 3 · The details"];
    const message = () => {
      const L = [];
      const add = (k, v) => { if (v && (!Array.isArray(v) || v.length)) L.push(`*${k}:* ${Array.isArray(v) ? v.join(", ") : v}`); };
      add("Brand", st.brand); add("Slogan", st.slogan); add("Business", st.industry);
      add("Logo type", st.type); add("Feel", st.feel); add("Colours", st.anyColour ? "You choose" : st.colours);
      add("Used on", st.uses); add("Needed", st.when); add("Notes", st.notes);
      return `Hi Drafty Labs! I'd like a logo designed.\n\n${L.join("\n")}\n\n${st.name ? `— ${st.name}\n` : ""}*Email for the files:* ${st.email.trim()}`;
    };
    const err = msg => { $(".lr-err", root).textContent = msg || ""; };
    const show = n => {
      step = n; err("");
      $$(".lr-step", root).forEach(s => { s.hidden = +s.dataset.step !== n; });
      $$(".lr-steps i", root).forEach((b, i) => b.classList.toggle("is-on", i <= n));
      $(".lr-steplabel", root).textContent = LABELS[n];
      $("[data-lr-back]", root).style.visibility = n ? "visible" : "hidden";
      $("[data-lr-next]", root).hidden = n === 2;
      const send = $("[data-lr-send]", root); send.hidden = n !== 2;
      $(".lr-body", root).scrollTop = 0;
      const f = $(`.lr-step[data-step="${n}"] input, .lr-step[data-step="${n}"] button`, root); if (f) f.focus({ preventScroll: true });
    };
    // a skipped required question lights up red and pulses where it is, with a note under it
    const miss = (el, msg) => {
      const f = el.closest(".lr-field");
      f.classList.remove("is-missing"); void f.offsetWidth;  // restart the pulse on every try
      f.classList.add("is-missing"); $(".lr-miss span", f).textContent = msg;
      f.scrollIntoView({ block: "nearest", behavior: "smooth" });
      if (navigator.vibrate) navigator.vibrate([12, 40, 12]);
    };
    const unmiss = el => { const f = el && el.closest(".lr-field"); if (f) f.classList.remove("is-missing"); };
    const valid = () => {
      if (step === 0 && !st.brand.trim()) { const i = $('[data-f="brand"]', root); miss(i, "Add your brand name to continue."); i.focus({ preventScroll: true }); return false; }
      if (step === 1 && !st.type) { miss($(".lr-types", root), "Pick the kind of logo you'd like."); return false; }
      return true;
    };
    const close = () => {
      if (!root) return;
      root.classList.remove("is-open"); document.documentElement.classList.remove("lr-lock");
      const r = root; setTimeout(() => { r.hidden = true; }, 300);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    };
    const build = () => {
      root = document.createElement("div"); root.className = "lr"; root.hidden = true; root.innerHTML = html();
      document.body.append(root);
      root.addEventListener("input", e => { const f = e.target.dataset.f; if (f) { st[f] = e.target.value; if ((f === "brand" && st.brand.trim()) || f === "email") unmiss(e.target); } });
      root.addEventListener("click", e => {
        if (e.target.closest("[data-lr-close]")) return close();
        if (e.target.closest("[data-lr-back]")) return show(Math.max(0, step - 1));
        if (e.target.closest("[data-lr-next]")) { if (valid()) show(step + 1); return; }
        const send = e.target.closest("[data-lr-send]");
        if (send) {
          const em = $('[data-f="email"]', root), v = st.email.trim();
          if (!v || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
            e.preventDefault();
            miss(em, v ? "That email doesn't look right. Check it for typos." : "Add your email so I can send you the finished logo.");
            em.focus({ preventScroll: true }); return;
          }
          send.href = `https://wa.me/${LOGO_WA}?text=${encodeURIComponent(message())}`; setTimeout(close, 400); return;
        }
        const b = e.target.closest("[data-k]"); if (!b) return;
        const k = b.dataset.k, v = b.dataset.v;
        if (k === "anyColour") {
          st.anyColour = !st.anyColour; b.setAttribute("aria-pressed", st.anyColour);
          if (st.anyColour) { st.colours = []; $$('[data-k="colours"]', root).forEach(x => x.setAttribute("aria-pressed", "false")); }
          return;
        }
        if (b.hasAttribute("data-multi")) {
          const list = st[k], on = list.includes(v), max = +b.dataset.max || 99;
          if (!on && list.length >= max) { err(`Pick up to ${max}.`); return; }
          st[k] = on ? list.filter(x => x !== v) : list.concat(v); b.setAttribute("aria-pressed", !on); err("");
          if (k === "colours" && !on && st.anyColour) { st.anyColour = false; $('[data-k="anyColour"]', root).setAttribute("aria-pressed", "false"); }
        } else {
          st[k] = st[k] === v ? "" : v;
          $$(`[data-k="${k}"]`, root).forEach(x => x.setAttribute("aria-pressed", x.dataset.v === st[k]));
          if (k === "type" && st.type) unmiss(b);
        }
      });
      root.addEventListener("keydown", e => {
        if (e.key === "Escape") close();
        if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); if (step < 2 && valid()) show(step + 1); }
        if (e.key === "Tab") {  // keep focus inside the form
          const f = $$('button:not([hidden]), a[href]:not([hidden]), input, textarea', $(".lr-card", root)).filter(x => x.offsetParent);
          if (!f.length) return;
          if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
          else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
        }
      });
    };
    const open = () => {
      if (!root) build();
      lastFocus = document.activeElement;
      root.hidden = false; document.documentElement.classList.add("lr-lock");
      requestAnimationFrame(() => root.classList.add("is-open"));
      show(step);
    };
    document.addEventListener("click", e => {
      const b = e.target.closest("[data-logo-request]");
      if (!b || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); open();
    });
    window.DSLogoRequest = open;
  }

  /* ---------- Shared behaviour ---------- */
  function chrome() {
    // The page sits on a raised panel beside the side menu
    const main = $("main"), foot = $(".footer");
    if (main) {
      const shell = document.createElement("div");
      shell.className = "shell";
      main.before(shell);
      shell.append(main);
      if (foot) shell.append(foot);
    }

    const bar = $(".topbar");
    const onScroll = () => bar && bar.classList.toggle("is-scrolled", scrollY > 8);
    addEventListener("scroll", onScroll, { passive: true }); onScroll();

    // Desktop: fold the menu down to an icon rail (remembered). Phones: drawer.
    const root = document.documentElement, side = $("#side"), mb = $(".menu-btn");
    const fold = $("[data-side-fold]");
    const setRail = on => {
      if (on) root.dataset.rail = ""; else delete root.dataset.rail;
      fold.setAttribute("aria-label", on ? "Expand menu" : "Collapse menu");
      try { on ? localStorage.setItem("ds-rail", "1") : localStorage.removeItem("ds-rail"); } catch (e) {}
    };
    fold && fold.addEventListener("click", () => { side.classList.remove("is-peek"); setRail(!root.hasAttribute("data-rail")); });
    // 900–1023 px: always the rail (without touching the saved choice); back to the saved choice when wider
    const mid = matchMedia("(min-width: 900px) and (max-width: 1023.98px)");
    const autoRail = () => {
      let saved = false; try { saved = !!localStorage.getItem("ds-rail"); } catch (e) {}
      if (mid.matches) { root.dataset.rail = ""; root.dataset.railAuto = ""; }
      else { delete root.dataset.railAuto; if (!saved) delete root.dataset.rail; }
    };
    autoRail(); mid.addEventListener("change", autoRail);
    // Folded: hovering (or tabbing into) the rail slides the full menu out over the page
    let peekT = 0;
    const peek = (on, wait) => {
      clearTimeout(peekT);
      peekT = setTimeout(() => side.classList.toggle("is-peek", on && root.hasAttribute("data-rail") && matchMedia("(min-width: 900px)").matches), wait);
    };
    if (side) {
      side.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") peek(true, 90); });
      side.addEventListener("pointerleave", () => peek(false, 160));
      side.addEventListener("focusin", () => peek(true, 0));
      side.addEventListener("focusout", e => { if (!side.contains(e.relatedTarget)) peek(false, 0); });
    }
    if (fold) fold.setAttribute("aria-label", root.hasAttribute("data-rail") ? "Expand menu" : "Collapse menu");
    const setDrawer = open => {
      side.classList.toggle("is-open", open);
      document.body.classList.toggle("side-open", open);
      mb.setAttribute("aria-expanded", open);
      mb.innerHTML = open ? icon("close") : mb.classList.contains("tab") ? TAB_GRID : icon("menu");
      mb.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      document.body.style.overflow = open ? "hidden" : "";
    };
    window.DSCloseDrawer = () => side.classList.contains("is-open") && setDrawer(false);
    mb && mb.addEventListener("click", () => setDrawer(!side.classList.contains("is-open")));
    $("[data-side-close]").addEventListener("click", () => setDrawer(false));
    document.addEventListener("keydown", e => { if (e.key === "Escape" && side.classList.contains("is-open")) setDrawer(false); });
    matchMedia("(min-width: 900px)").addEventListener("change", e => e.matches && window.DSCloseDrawer());
    $$("[data-open-search]").forEach(b => b.addEventListener("click", () => window.DSCloseDrawer()));

    $$("[data-top]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); scrollTo({ top: 0 }); }));
    searchModal();
  }

  function reveal(root = document) {
    const els = $$(".reveal:not(.is-in)", root);
    if (!("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("is-in")); return; }
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach((e, i) => { e.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(e); });
  }

  /* =====================================================================
     PAGES
     ===================================================================== */

  /* ---------- Home ---------- */
  function home() {
    // Pinterest-style walls (Logos and Templates cards): three columns of tiles in mixed shapes drift in
    // opposite directions (each column holds its tiles twice, so the loop is seamless), and the wall
    // eases up to speed while its card is hovered. It rests off screen and stays still for reduced motion.
    const SHAPES = [["1 / 1", "5 / 6", "4 / 3"], ["5 / 6", "3 / 2", "1 / 1", "4 / 3"], ["4 / 3", "1 / 1", "5 / 6", "1 / 1", "3 / 2"]];
    const pinWall = (wall, pins, shapes) => {
      wall.innerHTML = [0, 1, 2].map(c => {
        const k = (c * 3) % pins.length, list = pins.slice(k).concat(pins.slice(0, k));
        const tiles = list.map((t, i) => `<span class="pin" style="aspect-ratio:${t.shape || shapes[c][i % shapes[c].length]};--i:${i + c}">${t.html}</span>`).join("");
        return `<div class="pin-col"><div class="pin-track">${tiles}${tiles}</div></div>`;
      }).join("");
      const tracks = $$(".pin-track", wall);
      // load every tile first (no lazy loading: tiles scroll into view on their own), so nothing pops in mid-drift
      const imgs = $$("img", wall);
      imgs.forEach(im => { im.loading = "eager"; im.decoding = "async"; });
      if (!tracks[0].animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const anims = tracks.map((t, c) => t.animate(
        c % 2 ? [{ transform: "translateY(-50%)" }, { transform: "translateY(0)" }] : [{ transform: "translateY(0)" }, { transform: "translateY(-50%)" }],
        { duration: 30000 + c * 7000, iterations: Infinity }));
      let loaded = false, seen = false;
      anims.forEach(a => a.pause());
      const run = () => anims.forEach(a => (loaded && seen ? a.play() : a.pause()));
      const done = () => { if (!loaded) { loaded = true; run(); } };
      Promise.all(imgs.map(im => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()))).then(done);
      setTimeout(done, 4000);   // never wait forever on a slow image
      let rate = 1, target = 1, raf = 0;   // ease the speed up and down instead of jumping
      const step = () => {
        rate += (target - rate) * .06;
        if (Math.abs(target - rate) < .01) rate = target;
        anims.forEach(a => { a.playbackRate = rate; });
        raf = rate === target ? 0 : requestAnimationFrame(step);
      };
      const speed = r => { target = r; if (!raf) raf = requestAnimationFrame(step); };
      const card = wall.closest(".cat") || wall;
      card.addEventListener("mouseenter", () => { if (matchMedia("(hover: hover)").matches) speed(4.5); });
      card.addEventListener("mouseleave", () => speed(1));
      if ("IntersectionObserver" in window) new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; run(); })).observe(wall);
      else { seen = true; run(); }
    };
    // Logos: the newest logos, each on its brand colour and on white (alternating so neighbours differ)
    const logoWall = $("[data-logo-pins]");
    if (logoWall) {
      const logos = items.filter(it => it.category === "Logos" && !it.sold).slice(0, 6);
      const look = (it, alt) => (alt ? it.preview : (it.gallery && it.gallery[0])) || it.preview;
      const pins = logos.map((it, i) => look(it, i % 2)).concat(logos.map((it, i) => look(it, (i + 1) % 2)))
        .map(src => ({ html: `<img ${imgSrc(src, "sm")} alt="" loading="lazy">${logos.some(it => isPaid(it) && (it.preview === src || (it.gallery || []).includes(src))) ? PRO : ""}` }));
      if (pins.length >= 4) pinWall(logoWall, pins, SHAPES);
    }
    // Templates: real template previews first, then a set of mini layouts drawn in CSS
    const tplWall = $("[data-tpl-pins]");
    if (tplWall) {
      const MINI = [
        ["sale", "4 / 5", `<b>Summer<br>sale</b><i></i><i></i><em>50% off</em>`],
        ["open", "3 / 4", `<b>Grand<br>opening</b><i></i><span class="dot"></span>`],
        ["card", "3 / 2", `<span class="mk"></span><b>Alex Mokoena</b><i></i><i></i>`],
        ["post", "1 / 1", `<span class="ph"></span><i></i><i></i>`],
        ["event", "5 / 7", `<small>Fri 28</small><b>Live<br>music</b><em>Tickets</em>`],
        ["menu", "3 / 4", `<b>Menu</b><i></i><i></i><i></i><i></i>`],
        ["story", "9 / 14", `<b>Now<br>open</b><small>Braamfontein</small>`],
        ["invoice", "4 / 5", `<small>Invoice</small><i></i><i></i><i></i><span class="tot"></span>`]];
      const real = items.filter(it => it.category === "Templates").slice(0, 4).map(it => ({ html: `<img ${imgSrc(it.preview, "sm")} alt="" loading="lazy">` }));
      const mini = MINI.map(([k, shape, inner]) => ({ shape, html: `<span class="mt mt-${k}">${inner}</span>` }));
      pinWall(tplWall, real.concat(mini), SHAPES);
    }
    // "Pick a shelf": three tall panels; the one you point at widens. Each holds a tight collage of real
    // work (whole pictures stacked in columns, hairline seams, repeated so the columns always run past the
    // bottom: no empty gaps). The collage is a fixed width, so a closed panel shows a slice of it rather
    // than reshuffling, and the open panel's collage drifts slowly upward.
    const panels = $("[data-shelf-panels]");
    if (panels) {
      const pics = cat => {
        const list = [];
        items.filter(it => it.category === cat && !it.sold).forEach(it => { list.push(it.preview); (it.gallery || []).forEach(g => list.push(g)); });
        return list;
      };
      const TPL = [
        ["4 / 5", "ink", "Poster · A3", "Summer<br>Sessions", "Fri 28 · Doors 19:00"],
        ["1 / 1", "coral", "Social post", "50%<br>off", "This weekend only"],
        ["3 / 4", "cream", "Menu", "Small<br>Plates", "Kitchen open till 22:00"],
        ["9 / 14", "blue", "Story", "Now<br>open", "Now open in Braamfontein"],
        ["3 / 2", "paper", "Business card", "Alex<br>Studio", "hello@studio.co"],
        ["4 / 5", "sand", "Flyer", "Grand<br>Opening", "Saturday · 10:00"]];
      const tplCard = t => `<span class="xp-t is-${t[1]}" style="aspect-ratio:${t[0]}"><small>${t[2]}</small><b>${t[3]}</b><i></i><em>${t[4]}</em></span>`;
      const wall = (k, list, tile) => {
        const w = $(`[data-shelf="${k}"] .xp-wall`, panels);
        if (!w || !list.length) return;
        // three columns, each starting at a different picture, so neighbours never repeat side by side
        const col = k => { const start = Math.round(k * list.length / 3); let c = list.slice(start).concat(list.slice(0, start)); while (c.length < 8) c = c.concat(c); return c; };
        w.innerHTML = `<div class="xp-cols">${[0, 1, 2].map(k => `<div class="xp-col">${col(k).map(tile).join("")}</div>`).join("")}</div>`;
      };
      const img = src => `<img ${imgSrc(src, "sm")} alt="" loading="lazy" decoding="async">`;
      wall("mockups", pics("Mockups"), img);
      wall("logos", pics("Logos"), img);
      wall("templates", TPL, tplCard);
      const ps = $$(".xp-p", panels);
      // every collage is exactly as wide as an open panel, so the open one shows it whole
      const fitWalls = () => {
        if (matchMedia("(max-width: 899.98px)").matches) { $$(".xp-wall", panels).forEach(w => { w.style.width = ""; }); return; }
        const gap = parseFloat(getComputedStyle(panels).columnGap) || 12;
        const open = (panels.clientWidth - gap * (ps.length - 1)) * 2.6 / (2.6 + ps.length - 1);
        $$(".xp-wall", panels).forEach(w => { w.style.width = open + "px"; });
      };
      fitWalls(); addEventListener("resize", fitWalls);
      ps.forEach(p => {
        const open = () => ps.forEach(q => q.classList.toggle("on", q === p));
        p.addEventListener("pointerenter", open);
        p.addEventListener("focus", open);
      });
    }
    heroFx();
    const heroPanel = $("[data-hero]");
    if (heroPanel && "IntersectionObserver" in window) new IntersectionObserver(es => es.forEach(e => heroPanel.classList.toggle("is-off", !e.isIntersecting))).observe(heroPanel);
    heroSearch();

    $$("[data-item-count]").forEach(el => { el.textContent = items.length; });

    // Shelves: open a panel on hover / focus
    const shelves = $("[data-shelves]");
    if (shelves) {
      const panels = $$(".shelf", shelves);
      const open = p => panels.forEach(x => x.classList.toggle("is-open", x === p));
      panels.forEach(p => {
        p.addEventListener("mouseenter", () => { if (matchMedia("(hover: hover)").matches) open(p); });
        p.addEventListener("focus", () => open(p));
      });
      if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { shelves.classList.add("in-view"); io.disconnect(); } }), { threshold: .3 });
        io.observe(shelves);
      }
    }

    // Fresh drops: a featured latest drop, the next ones beside it, and a request card
    const drops = $("[data-latest]"), seg = $("[data-latest-filters]");
    if (drops) {
      const thumb = $(".seg-thumb", seg);
      seg.insertAdjacentHTML("beforeend", [{ name: "All", slug: "all" }].concat(CATS).map((c, i) =>
        `<button type="button" data-cat="${c.slug}" aria-pressed="${i === 0}">${c.name}</button>`).join(""));
      const moveThumb = () => {
        const b = $("[aria-pressed=true]", seg); if (!b) return;
        thumb.style.width = b.offsetWidth + "px";
        thumb.style.transform = `translateX(${b.offsetLeft}px)`;
      };
      const draw = cat => {
        const list = items.filter(i => cat === "all" || slug(i.category) === cat).slice(0, 5);
        const c = catOf(cat);
        const latest = list[0];
        $("[data-drops-note]").textContent = latest ? `Last drop ${ago(latest.date)}` : "";
        if (!list.length) { drops.className = "drops is-empty"; drops.innerHTML = requestCard(c, true); reveal(drops); return; }
        // one row of the latest drops: whole pictures, all the same height, together filling the width
        drops.className = "drops is-rail";
        drops.innerHTML = list.map(it => `<a class="drop-tile reveal${slug(it.category) === "logos" ? " is-logo" : ""}" href="${itemUrl(it)}" style="--ar:${arOf(it.preview)}" aria-label="${esc(it.title)}"><img ${imgSrc(it.preview, "md")} alt="" loading="lazy" decoding="async">${proTag(it)}</a>`).join("");
        reveal(drops);
      };
      seg.addEventListener("click", e => {
        const b = e.target.closest("[data-cat]"); if (!b) return;
        $$("[data-cat]", seg).forEach(x => x.setAttribute("aria-pressed", x === b));
        moveThumb();
        draw(b.dataset.cat);
      });
      addEventListener("resize", moveThumb);
      (document.fonts ? document.fonts.ready : Promise.resolve()).then(moveThumb);
      moveThumb();
      draw("all");
    }


    const lx = $("[data-lx]");
    if (lx) licenseChecker(lx);

    // Icon showcase: colour swatches, hover preview, icon grid
    const pt = $("[data-pt]");
    if (pt) paletteTeaser(pt);

    const qt = $("[data-qt]");
    if (qt) qrTeaser(qt);

    // CTA links
    $$("[data-wa]").forEach(a => { a.href = waLink(a.dataset.wa); a.target = "_blank"; a.rel = "noopener"; });
    $$("[data-mail]").forEach(a => { a.href = mailLink(a.dataset.mail); });
  }

  /* ---------- Hero effects (home) ---------- */
  /* ---------- Hero wall: a tilted wall of the real files drifting behind the headline ----------
     Logos (on their brand colour and on white) and mockups, in columns of mixed shapes on a plane tilted
     in 3D. Each column holds its tiles twice and drifts by half its height, so the loop is seamless;
     neighbouring columns drift opposite ways. A soft veil keeps the text clear and the wall fades out
     before the banner. It rests off screen, while scrolling, and for reduced motion. */
  function heroFx() {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onScreen = (el, fn, threshold = .2) => {
      if (!("IntersectionObserver" in window)) return fn(true);
      new IntersectionObserver(es => es.forEach(e => fn(e.isIntersecting)), { threshold }).observe(el);
    };

    // Rotating word: each word's letters drop in on a spring and tumble out, and the download pill "clicks"
    // right before every new word. Reduced motion keeps the first word still.
    const rot = $("[data-rotator]");
    if (rot) {
      const pill = $(".h-pill");
      const wait = ms => new Promise(r => setTimeout(r, ms));
      const letters = (el, text) => {
        el.setAttribute("data-no-i18n", "");
        el.innerHTML = [...text].map((ch, k) => `<i style="--i:${k};--r:${((k * 37) % 23) - 11}deg">${ch === " " ? "&nbsp;" : esc(ch)}</i>`).join("");
      };
      const base = $$("span", rot);
      base.forEach(w => letters(w, w.textContent.trim()));
      rot.classList.add("is-play");
      let cur = base.find(w => w.classList.contains("is-on")) || base[0];
      const fit = () => {
        rot.classList.toggle("is-fixed", innerWidth < 900);
        rot.style.width = cur.offsetWidth + "px";
      };
      (document.fonts ? document.fonts.ready : Promise.resolve()).then(fit);
      addEventListener("resize", fit);
      const click = () => { if (!pill) return; pill.classList.remove("is-click"); void pill.offsetWidth; pill.classList.add("is-click"); };
      // swap to a word: the old one tumbles out, the pill clicks, the new one drops in
      const show = async next => {
        click();
        await wait(140);
        const prev = cur;
        prev.classList.remove("is-on"); prev.classList.add("is-out");
        next.classList.remove("is-out"); next.classList.add("is-on");
        cur = next; fit();
        setTimeout(() => prev.classList.remove("is-out"), 800);
      };
      if (!calm) (async () => {
        let i = base.indexOf(cur);
        for (;;) {
          await wait(2300);
          if (document.hidden) continue;
          i = (i + 1) % base.length;
          await show(base[i]);
        }
      })();
    }

    // Floating chips follow the pointer (no glow)
    const panel = $("[data-hero]");
    if (panel && matchMedia("(hover: hover)").matches && !calm) {
      const chips = $$(".fchip", panel);
      panel.addEventListener("pointermove", e => {
        const r = panel.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        const dx = x / r.width - .5, dy = y / r.height - .5;
        chips.forEach((c, n) => {
          const depth = [18, 26, 12][n] || 16;
          c.style.setProperty("--px", (-dx * depth) + "px");
          c.style.setProperty("--py", (-dy * depth) + "px");
        });
      });
    }

    // Photo card: crossfading slideshow of the mockups, with story-style bars
    const box = $("[data-slides]");
    if (box) {
      const slides = items.filter(i => slug(i.category) === "mockups").slice(0, 5);
      if (!slides.length) slides.push(...items.slice(0, 3));
      const pos = { "hoodie-mockup": "42%", "magazine-cover-mockup": "45%", "logo-sign-mockup": "40%" };
      box.insertAdjacentHTML("afterbegin", slides.map((it, n) => `<figure class="slide${n === 0 ? " is-on" : ""}" style="--pos:${pos[it.id] || "40%"}"><img ${imgSet(it.preview, "(max-width: 900px) 92vw, 60vw")} alt="${esc(it.title)}"${n ? ' loading="lazy"' : ' fetchpriority="high"'} decoding="async"></figure>`).join(""));
      const figs = $$(".slide", box), bars = $(".slides-bars", box), link = $(".slides-link", box), title = $("[data-slide-title]", box);
      bars.innerHTML = slides.length > 1 ? slides.map(() => "<i></i>").join("") : "";
      let n = 0, t = null;
      const go = k => {
        n = k;
        figs.forEach((f, j) => f.classList.toggle("is-on", j === n));
        $$("i", bars).forEach((b, j) => { b.className = j < n ? "done" : ""; });
        const bar = $$("i", bars)[n]; if (bar) { void bar.offsetWidth; bar.className = "is-on"; }
        link.href = itemUrl(slides[n]);
        link.setAttribute("aria-label", slides[n].title);
        title.textContent = `${slides[n].title.split("—")[0].trim()} · ${isPaid(slides[n]) ? priceText(slides[n]) : "free " + (formatsOf(slides[n])[0] || "")}`;
        title.style.animation = "none"; void title.offsetWidth; title.style.animation = "";
      };
      go(0);
      if (slides.length > 1 && !calm) {
        const start = () => { if (!t) t = setInterval(() => go((n + 1) % slides.length), 5000); };
        const stop = () => { clearInterval(t); t = null; };
        onScreen(box, vis => vis ? start() : stop());
      }
    }

    // Dot card: a neon dot sign at night. The Drafty Labs mark lights up petal by petal
    // (each petal is one tube that stutters as it strikes), hums, then powers off with
    // an afterglow. Drawn on a canvas; still and lit when motion is reduced.
    const dots = $("[data-dots]");
    if (dots) {
      const MARK = [  // assets/brand/drafty-labs-mark.svg, mapped into viewBox 174 174 652 652; the last petal is the blue one
        "M490.39,179.21c0,106.7,0,176.8,-12.53,222.87v0.04c-5.77,21.1,-14.12,37.16,-26.35,49.39,-12.23,12.23,-28.29,20.58,-49.39,26.35,-46.08,12.53,-116.17,12.53,-222.92,12.53,0,-8.01,0.3,-15.98,0.9,-23.85C191.7,313.73,313.73,191.7,466.54,180.11c7.88,-0.6,15.85,-0.9,23.85,-0.9Z",
        "M490.39,820.79c-8.01,0,-15.98,-0.3,-23.85,-0.9,-152.81,-11.59,-274.85,-133.61,-286.43,-286.43,-0.6,-7.88,-0.9,-15.85,-0.9,-23.85,106.74,0,176.84,0,222.92,12.53,21.1,5.77,37.16,14.12,49.39,26.35,12.23,12.23,20.58,28.29,26.35,49.39v0.04c12.53,46.08,12.53,116.17,12.53,222.87Z",
        "M820.79,509.61c0,8.01,-0.3,15.98,-0.9,23.85,-11.59,152.81,-133.61,274.85,-286.43,286.43,-7.88,0.6,-15.85,0.9,-23.85,0.9,0,-106.7,0,-176.8,12.53,-222.87,5.73,-21.1,14.12,-37.2,26.35,-49.43,12.23,-12.23,28.29,-20.58,49.39,-26.35,46.08,-12.53,116.17,-12.53,222.92,-12.53Z",
        "M820.79,490.39c-106.74,0,-176.84,0,-222.92,-12.53,-21.1,-5.77,-37.16,-14.12,-49.39,-26.35,-12.23,-12.23,-20.63,-28.33,-26.35,-49.43v-0.04c-12.53,-46.08,-12.53,-116.17,-12.53,-222.83,8.01,0,15.98,0.3,23.85,0.9,152.81,11.59,274.85,133.61,286.43,286.43,0.6,7.88,0.9,15.85,0.9,23.85Z"
      ];
      // tube colours: three ice-white petals and one electric blue
      const TUBE = [[196, 222, 255], [196, 222, 255], [196, 222, 255], [40, 132, 255]], HALO = [.07, .07, .07, .16];
      const LOOP = 8.4, ON = [.5, .95, 1.35, 1.95], OFF = 6.2, BLEED = 48;
      const cv = document.createElement("canvas"), x = cv.getContext("2d");
      dots.appendChild(cv);
      let W = 0, H = 0, dpr = 1, cell = 12, cols = 0, rows = 0, ox = 0, oy = 0, lit = [], base = null, sprites = [], t0 = 0, raf = 0;
      const hash = n => { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); };
      const sprite = (rad, stops) => {
        const c = document.createElement("canvas"); c.width = c.height = Math.ceil(rad * 2);
        const g = c.getContext("2d"), gr = g.createRadialGradient(rad, rad, 0, rad, rad, rad);
        stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
        return c;
      };
      const layout = () => {
        const r = dots.getBoundingClientRect(), gw = r.width, gh = r.height;
        if (!gw || !gh) return false;
        W = gw + BLEED * 2; H = gh + BLEED * 2;
        dpr = Math.min(2, devicePixelRatio || 1);
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
        // fine pitch (about 44 dots across the mark) so the star's thin gaps and curves read sharply
        cell = Math.max(4.5, Math.min(8, Math.min(gw, gh) / 48));
        cols = Math.floor(gw / cell); rows = Math.floor(gh / cell);
        ox = BLEED + (gw - cols * cell) / 2 + cell / 2; oy = BLEED + (gh - rows * cell) / 2 + cell / 2;
        const dot = cell * .36;
        // the mark, rasterised at one pixel per dot (supersampled), one colour channel per petal
        const n = Math.round(Math.min(cols, rows) * .8), S = 4, m = document.createElement("canvas");
        m.width = cols * S; m.height = rows * S;
        const g = m.getContext("2d"), k = n * S / 652;
        g.setTransform(k, 0, 0, k, ((cols - n) / 2) * S - 174 * k, ((rows - n) / 2) * S - 174 * k);
        const data = MARK.map(d => { g.clearRect(-1e4, -1e4, 2e4, 2e4); g.fillStyle = "#fff"; g.fill(new Path2D(d)); return g.getImageData(0, 0, m.width, m.height).data; });
        lit = [];
        for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) {
          data.forEach((px, p) => {
            let a = 0;
            for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) a += px[((rr * S + yy) * m.width + cc * S + xx) * 4 + 3];
            a /= S * S * 255;
            if (a > .5) lit.push({ x: ox + cc * cell, y: oy + rr * cell, p, a: Math.min(1, a * 1.15), v: .9 + hash(rr * 97 + cc) * .1 });
          });
        }
        // the unlit board: dark glass bulbs with a faint rim
        base = document.createElement("canvas"); base.width = cv.width; base.height = cv.height;
        const b = base.getContext("2d"); b.scale(dpr, dpr);
        for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) {
          const cx = ox + cc * cell, cy = oy + rr * cell, gr = b.createRadialGradient(cx - dot * .3, cy - dot * .35, 0, cx, cy, dot);
          gr.addColorStop(0, "#2a2d33"); gr.addColorStop(.7, "#17191d"); gr.addColorStop(1, "#111316");
          b.fillStyle = gr; b.beginPath(); b.arc(cx, cy, dot, 0, Math.PI * 2); b.fill();
        }
        // glow sprites per tube colour: a wide soft halo, a tight bloom and a white-hot core
        sprites = TUBE.map(([R, G, B], p) => ({
          halo: sprite(cell * 3.4 * dpr, [[0, `rgba(${R},${G},${B},${HALO[p]})`], [.3, `rgba(${R},${G},${B},${HALO[p] * .4})`], [1, `rgba(${R},${G},${B},0)`]]),
          bloom: sprite(cell * .7 * dpr, [[0, `rgba(${R},${G},${B},.75)`], [.5, `rgba(${R},${G},${B},.28)`], [1, `rgba(${R},${G},${B},0)`]]),
          core: sprite(dot * 1.05 * dpr, [[0, "rgba(255,255,255,1)"], [.55, `rgba(${Math.min(255, R + 40)},${Math.min(255, G + 30)},255,.95)`], [.85, `rgba(${R},${G},${B},.7)`], [1, `rgba(${R},${G},${B},0)`]])
        }));
        return true;
      };
      // How bright a petal's tube is at time t (0 to 1): strike stutter, steady hum, power-off afterglow
      const level = (p, t, loop) => {
        const on = ON[p], off = OFF + (3 - p) * .12;
        if (t < on) return 0;
        if (t < on + .55) {  // striking: a few hard flickers, faster as the gas catches
          const u = (t - on) / .55, seg = Math.floor(u * 14);
          return hash(seg * 13 + p * 7 + loop * 3) < .35 + u * .6 ? .35 + u * .65 : .06;
        }
        if (t < off) {
          let v = .96 + .04 * Math.sin(t * 9 + p) * Math.sin(t * 23 + p * 2);  // gentle hum
          if (p === 3 && Math.abs(t - 4.6) < .06) v *= .45;  // the blue tube blinks once, like an old sign
          return v;
        }
        const d = t - off;  // power off: a drop, then the phosphor afterglow fades
        return d < .05 ? .9 : Math.max(0, .4 * Math.exp(-d * 5));
      };
      const draw = now => {
        const t = ((now - t0) / 1000) % LOOP, loop = Math.floor((now - t0) / 1000 / LOOP);
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalCompositeOperation = "source-over";
        x.clearRect(0, 0, cv.width, cv.height);
        x.drawImage(base, 0, 0);
        const lv = [0, 1, 2, 3].map(p => (calm ? 1 : level(p, t, loop)));
        x.globalCompositeOperation = "lighter";
        for (const pass of ["halo", "bloom", "core"]) {
          for (const d of lit) {
            const v = lv[d.p] * d.a * d.v;
            if (v < .01) continue;
            const sp = sprites[d.p][pass], w = sp.width;
            x.globalAlpha = Math.min(1, pass === "halo" ? v * .9 : v);
            x.drawImage(sp, d.x * dpr - w / 2, d.y * dpr - w / 2);
          }
        }
        x.globalAlpha = 1;
      };
      const loopFn = now => { draw(now); raf = requestAnimationFrame(loopFn); };
      const start = () => { if (!raf && layout()) { if (!t0) t0 = performance.now(); raf = requestAnimationFrame(loopFn); } };
      const stop = () => { cancelAnimationFrame(raf); raf = 0; };
      if ("ResizeObserver" in window) new ResizeObserver(() => { if (layout()) draw(performance.now()); }).observe(dots);
      if (calm) { if (layout()) draw(0); }
      else onScreen(dots, vis => (vis ? start() : stop()));
      const num = $("[data-count-to]");
      if (num && !calm) {
        let done = false;
        onScreen(num, vis => {
          if (!vis || done) return; done = true;
          const to = +num.dataset.countTo, t0 = performance.now();
          const tick = now => { const p = Math.min(1, (now - t0) / 1400); num.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(tick); };
          requestAnimationFrame(tick);
        }, .6);
      }
    }
  }

  /* ---------- Format explorer (home) ---------- */
  const APPS = {
    photoshop: { name: "Photoshop", icon: "photoshop" },
    photopea: { name: "Photopea", icon: "photopea", free: true },
    affinity: { name: "Affinity", icon: "affinity" },
    illustrator: { name: "Illustrator", icon: "illustrator" },
    inkscape: { name: "Inkscape", icon: "inkscape", free: true },
    figma: { name: "Figma", icon: "figma", free: true },
    canva: { name: "Canva", icon: "canva", free: true }
  };
  const FORMATS = [
    { ext: "PSD", name: "Photoshop documents", short: "Layered mockups and templates",
      desc: "Layered files with smart objects. Double-click the smart object, paste your design, save, and the mockup updates with realistic lighting and folds.",
      best: ["Mockups", "Social templates", "Photo edits"], apps: ["photoshop", "photopea", "affinity"] },
    { ext: "AI", name: "Illustrator artwork", short: "The original vector source",
      desc: "The master file. Every shape, colour and letter stays fully editable, so you can rename a logo, recolour it or pull it apart.",
      best: ["Logos", "Illustrations", "Brand assets"], apps: ["illustrator", "affinity", "inkscape"] },
    { ext: "SVG", name: "Scalable vectors", short: "Works almost everywhere",
      desc: "Lightweight vectors that stay razor sharp at any size. Drop them into websites, Figma, Canva or a Cricut and they just work.",
      best: ["Websites", "Icons", "Cut files"], apps: ["figma", "canva", "inkscape"] },
    { ext: "EPS", name: "Print-ready vectors", short: "What printers ask for",
      desc: "The classic vector format for print shops, sign makers and embroidery. Send it as is and it prints crisp at any size.",
      best: ["Signage", "Merch printing", "Embroidery"], apps: ["illustrator", "affinity", "inkscape"] },
    { ext: "PDF", name: "Share & print", short: "Send it anywhere",
      desc: "Opens on any device. Vector PDFs keep their sharp edges, so they're perfect for client previews and sending straight to print.",
      best: ["Client previews", "Print", "Presentations"], apps: ["illustrator", "affinity", "canva"] },
    { ext: "PNG", name: "Ready to post", short: "Transparent, high-res images",
      desc: "High-resolution images with transparent backgrounds. No design app needed: post it, place it, or drop it into a slide.",
      best: ["Social posts", "Slides", "Quick use"], apps: ["canva", "figma", "photopea"] }
  ];

  function formatExplorer(root) {
    const ARROW = icon("arrow-right");
    root.innerHTML = `
      <div class="fx-list" role="tablist" aria-label="File formats">
        ${FORMATS.map((f, i) => `
          <button class="fx-row" type="button" role="tab" id="fx-tab-${f.ext}" aria-controls="fx-panel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-i="${i}">
            <span class="ext">.${f.ext.toLowerCase()}</span>
            <span class="meta"><b>${f.name}</b><span>${f.short}</span></span>
            <span class="bar"></span>
          </button>`).join("")}
      </div>
      <div class="fx-panel" id="fx-panel" role="tabpanel"></div>`;
    const panel = $(".fx-panel", root), rows = $$(".fx-row", root);
    let cur = 0, timer = null;

    const show = (i, focus) => {
      cur = i;
      const f = FORMATS[i];
      const n = items.filter(it => formatsOf(it).includes(f.ext)).length;
      root.dataset.f = f.ext;
      rows.forEach((r, j) => { r.setAttribute("aria-selected", j === i); r.tabIndex = j === i ? 0 : -1; });
      if (focus) rows[i].focus();
      panel.setAttribute("aria-labelledby", "fx-tab-" + f.ext);
      panel.innerHTML = `
        <span class="watermark" aria-hidden="true">.${f.ext.toLowerCase()}</span>
        <div class="fx-top fx-anim">
          <div class="fx-doc" aria-hidden="true"><i></i><i></i><i></i><i></i><span class="tag">${f.ext}</span></div>
          <div class="fx-head">
            <span class="eyebrow"><span class="dot"></span>.${f.ext.toLowerCase()} file</span>
            <h3>${f.name}</h3>
          </div>
        </div>
        <p class="fx-desc fx-anim">${f.desc}</p>
        <div class="fx-anim">
          <span class="fx-label">Opens in</span>
          <div class="fx-apps">${f.apps.map(a => APPS[a]).map(a => `<span class="fx-app"><img src="assets/apps/${a.icon}.svg" alt="">${a.name}${a.free ? " <small>Free</small>" : ""}</span>`).join("")}</div>
        </div>
        <div class="fx-anim">
          <span class="fx-label">Best for</span>
          <div class="fx-best">${f.best.map(b => `<span>${b}</span>`).join("")}</div>
        </div>
        <div class="fx-foot fx-anim">
          <a class="btn btn-dark btn-lg" href="browse.html?format=${f.ext}">Browse .${f.ext.toLowerCase()} files <span class="arr">${ARR}</span></a>
          <span class="count">${n ? `${n} file${n === 1 ? "" : "s"} available` : "New files coming soon"}</span>
        </div>`;
      panel.classList.remove("is-swapping"); void panel.offsetWidth; panel.classList.add("is-swapping");
    };

    // Auto-advance like a slideshow until the visitor interacts with it
    const stopAuto = () => { clearInterval(timer); timer = null; root.classList.remove("is-auto"); };
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.classList.add("is-auto");
      timer = setInterval(() => show((cur + 1) % FORMATS.length), 6000);
    }

    rows.forEach((r, i) => {
      r.addEventListener("click", () => { stopAuto(); show(i); });
      r.addEventListener("mouseenter", () => { if (matchMedia("(hover: hover)").matches) { stopAuto(); show(i); } });
      r.addEventListener("keydown", e => {
        const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (d) { e.preventDefault(); stopAuto(); show((cur + d + FORMATS.length) % FORMATS.length, true); }
      });
    });
    panel.addEventListener("pointerenter", stopAuto);
    show(0);
  }

  /* ---------- License checker (home) ---------- */
  const USES = [
    { q: "Client work", tone: "yes", a: "Use any free file in work you deliver to clients, and charge for that work." },
    { q: "Merch you sell", tone: "yes", a: "T-shirts, hoodies, mugs, stickers. Put my designs in your product and sell it." },
    { q: "Social media posts", tone: "yes", a: "Posts, stories, ads and thumbnails. No credit needed (a tag is always nice)." },
    { q: "Websites & apps", tone: "yes", a: "Icons, logos and graphics in sites and apps, personal or commercial." },
    { q: "Print & packaging", tone: "yes", a: "Flyers, posters, labels, boxes. Print as many copies as you need." },
    { q: "Pitch decks", tone: "yes", a: "Make your slides look expensive. Nobody needs to know." },
    { q: "My own brand logo", tone: "but", a: "You can, but free logos can be downloaded by anyone. For a logo only you own, buy an exclusive one." },
    { q: "Reselling the files", tone: "no", a: "Please don't sell my files as they are, alone or in a bundle. Make something new with them instead." },
    { q: "Re-uploading them", tone: "no", a: "Don't post my files on other download sites. Link to Drafty Labs instead, so people get the latest version." },
    { q: "Claiming you made them", tone: "no", a: "Use them in your work, sure. Just don't present the original files as your own design." }
  ];
  const WORD = { yes: "Yes.", no: "No.", but: "Yes, but…" };
  const STAMP = { yes: "Free to<br>use", no: "Not<br>allowed", but: "Read the<br>fine print" };

  function licenseChecker(root) {
    const ticket = $("[data-lx-ticket]", root), uses = $("[data-lx-uses]", root);
    const mark = t => t === "yes" ? icon("check") : t === "no" ? icon("close") : icon("lightbulb");
    uses.innerHTML = USES.map((u, i) => `<button type="button" data-i="${i}" data-tone="${u.tone}" aria-pressed="${i === 0}"><i>${mark(u.tone)}</i>${esc(u.q)}</button>`).join("");
    const show = i => {
      const u = USES[i];
      ticket.dataset.tone = u.tone;
      ticket.innerHTML = `
        <span class="lx-stamp" aria-hidden="true">${STAMP[u.tone]}</span>
        <p class="lx-q lx-anim">Can I use Drafty Labs files for <b>${esc(u.q.toLowerCase())}</b>?</p>
        <div class="lx-a lx-anim"><span class="word">${WORD[u.tone]}</span><p>${esc(u.a)}</p></div>
        <div class="lx-foot"><span>Drafty Labs license</span><span>Free files · v1</span></div>`;
      ticket.classList.remove("is-swap"); void ticket.offsetWidth; ticket.classList.add("is-swap");
      $$("button", uses).forEach(b => b.setAttribute("aria-pressed", +b.dataset.i === i));
    };
    uses.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) show(+b.dataset.i); });
    uses.addEventListener("mouseover", e => { const b = e.target.closest("[data-i]"); if (b && matchMedia("(hover: hover)").matches && b.getAttribute("aria-pressed") !== "true") show(+b.dataset.i); });
    show(0);
  }

  /* ---------- Palettes teaser (home) ---------- */
  // Cycles through a few hand-picked palettes; click a swatch to copy it, a row to jump to it.
  function paletteTeaser(root) {
    const P = DS.palettes || [];
    const picks = [0, 4, 7, 16, 9, 25, 33, 5].filter(i => P[i]);
    if (!picks.length) return;
    const sw = $("[data-pt-sw]", root), rows = $("[data-pt-rows]", root), dots = $("[data-pt-dots]", root), meta = $(".pt-meta", root);
    const max = Math.max(...picks.map(i => P[i].colors.length));
    sw.innerHTML = Array.from({ length: max }, (_, k) => `<button type="button" style="--i:${k}"><span></span></button>`).join("");
    dots.innerHTML = picks.map(() => "<i></i>").join("");
    let n = 0, timer = 0;
    const show = k => {
      n = (k + picks.length) % picks.length;
      const p = P[picks[n]];
      $$("button", sw).forEach((b, i) => {
        const c = p.colors[i];
        b.hidden = !c; if (!c) return;
        b.style.setProperty("--c", c); b.style.setProperty("--ink", inkOn(c));
        b.dataset.copy = c; b.setAttribute("aria-label", `Copy ${c}`);
        $("span", b).textContent = c.slice(1).toUpperCase();
      });
      $("[data-pt-name]", root).textContent = p.name;
      $("[data-pt-mood]", root).textContent = `${p.mood} · ${p.colors.length} colours`;
      $("[data-pt-open]", root).href = "palettes.html#" + p.colors.map(c => c.slice(1)).join("-");
      $$("i", dots).forEach((d, i) => d.classList.toggle("on", i === n));
      rows.innerHTML = [1, 2, 3].map(d => {
        const j = (n + d) % picks.length, q = P[picks[j]];
        return `<button type="button" data-pt-go="${j}" style="--i:${d - 1}" aria-label="Show ${esc(q.name)}">${q.colors.map(c => `<i style="background:${c}"></i>`).join("")}</button>`;
      }).join("");
      // Restart the swap choreography: colour wave, sheen, labels and rows ease in
      [sw, meta, rows].forEach(el => { el.classList.remove("is-swap"); void el.offsetWidth; el.classList.add("is-swap"); });
    };
    const play = () => { clearInterval(timer); if (!matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setInterval(() => show(n + 1), 3200); };
    rows.addEventListener("click", e => { const b = e.target.closest("[data-pt-go]"); if (b) { show(+b.dataset.ptGo); play(); } });
    dots.addEventListener("click", e => { const i = $$("i", dots).indexOf(e.target); if (i > -1 && i !== n) { show(i); play(); } });
    sw.addEventListener("click", e => { const b = e.target.closest("[data-copy]"); if (b) copy(b.dataset.copy.toUpperCase(), `${b.dataset.copy.toUpperCase()} copied`); });
    root.addEventListener("mouseenter", () => clearInterval(timer));
    root.addEventListener("mouseleave", play);
    show(0); play();
  }

  /* ---------- QR Studio teaser (home) ---------- */
  // A live QR code that morphs between looks in a ripple, gets "scanned" by a laser
  // and tilts in 3D toward the pointer. Every module is its own <rect>, so shape,
  // size, rotation and colour all animate with plain CSS transitions.
  function qrTeaser(root) {
    if (!window.qrcode) return;
    const q = window.qrcode(0, "M");
    q.addData("https://arclay2026.github.io/DraftStudio/qr.html");
    q.make();
    const n = q.getModuleCount(), m = 2, S = n + m * 2, mid = (n - 1) / 2;
    const finder = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
    const svg = $("[data-qt-svg]", root);
    svg.setAttribute("viewBox", `0 0 ${S} ${S}`);
    let cells = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (finder(x, y) || !q.isDark(y, x)) continue;
      const d = Math.hypot(x - mid, y - mid);
      cells += `<rect class="qt-m" x="${x + m}" y="${y + m}" width="1" height="1" style="--d:${d.toFixed(2)};--px:${(x / n).toFixed(3)};--py:${(y / n).toFixed(3)}"/>`;
    }
    const eyes = [[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) =>
      `<rect class="qt-ring" x="${x + m + .5}" y="${y + m + .5}" width="6" height="6"/><rect class="qt-ball" x="${x + m + 2}" y="${y + m + 2}" width="3" height="3"/>`).join("");
    svg.innerHTML = `<rect class="qt-bg" width="${S}" height="${S}"/>${cells}${eyes}`;
    const mods = $$(".qt-m", svg), card = $("[data-qt-card]", root);

    const LOOKS = [
      { name: "Studio",  rx: .28, s: .9,  rot: 0,  c1: "#0f0f0f", c2: "#0f0f0f", bg: "#ffffff", ring: 1.6, ball: .8 },
      { name: "Neon",    rx: .5,  s: .84, rot: 0,  c1: "#2de2e6", c2: "#f6019d", bg: "#0d0221", ring: 3,   ball: 1.5 },
      { name: "Diamond", rx: .06, s: .74, rot: 45, c1: "#283618", c2: "#606c38", bg: "#fefae0", ring: .6,  ball: .2, eye: "#bc6c25" },
      { name: "Sunset",  rx: .5,  s: .9,  rot: 0,  c1: "#c2410c", c2: "#7f1d1d", bg: "#fff7ed", ring: 2.2, ball: 1.5 },
      { name: "Classic", rx: 0,   s: 1,   rot: 0,  c1: "#0f0f0f", c2: "#0f0f0f", bg: "#ffffff", ring: 0,   ball: 0 },
      { name: "Ocean",   rx: .5,  s: .82, rot: 0,  c1: "#00b4d8", c2: "#03045e", bg: "#eaf6fb", ring: 3,   ball: .7 },
      { name: "Violet",  rx: .2,  s: .7,  rot: 45, c1: "#7b2cbf", c2: "#f72585", bg: "#ffffff", ring: 1.2, ball: 1.5 }
    ];
    const mix = (a, b, t) => { const A = hexRgb(a), B = hexRgb(b); return rgbHex(...A.map((v, i) => v + (B[i] - v) * t)); };
    const dots = $("[data-qt-dots]", root);
    dots.innerHTML = LOOKS.map(() => "<i></i>").join("");
    let n0 = 0;
    const apply = k => {
      n0 = (k + LOOKS.length) % LOOKS.length;
      const L = LOOKS[n0];
      root.style.setProperty("--qt-bg", L.bg);
      root.style.setProperty("--qt-rx", L.rx);
      root.style.setProperty("--qt-s", L.s);
      root.style.setProperty("--qt-rot", L.rot + "deg");
      root.style.setProperty("--qt-ring", L.ring);
      root.style.setProperty("--qt-ball", L.ball);
      root.style.setProperty("--qt-eye", L.eye || L.c1);
      root.style.setProperty("--qt-glow", L.c2 === L.c1 ? "#1f7aff" : L.c2);
      // Each module takes its own colour along the diagonal, so gradients morph smoothly too
      mods.forEach(r => { const t = (+r.style.getPropertyValue("--px") + +r.style.getPropertyValue("--py")) / 2; r.style.fill = mix(L.c1, L.c2, t); });
      $("[data-qt-name]", root).textContent = L.name;
      $$("[data-qt-sw]", root).forEach((s, i) => { s.style.background = [L.c1, L.c2, L.bg][i]; });
      $$("i", dots).forEach((d, i) => d.classList.toggle("on", i === n0));
      card.classList.remove("is-scan"); void card.offsetWidth; card.classList.add("is-scan");
    };

    // Autoplay only while the card is on screen
    let timer = 0, visible = false;
    const play = () => { clearInterval(timer); if (visible && !matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setInterval(() => apply(n0 + 1), 3600); };
    let started = false;
    if ("IntersectionObserver" in window) new IntersectionObserver(es => {
      visible = es[0].isIntersecting;
      if (visible && !started) { started = true; apply(n0); } // first view: replay the ripple build
      play();
    }, { threshold: .3 }).observe(root);
    dots.addEventListener("click", e => { const i = $$("i", dots).indexOf(e.target); if (i > -1) { apply(i); play(); } });

    // Smooth 3D tilt toward the pointer (eased every frame)
    const stage = $("[data-qt-stage]", root), tilt = $("[data-qt-tilt]", root);
    let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    const loop = () => {
      cx += (tx - cx) * .08; cy += (ty - cy) * .08;
      tilt.style.transform = `rotateX(${cy.toFixed(2)}deg) rotateY(${cx.toFixed(2)}deg)`;
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > .01 ? requestAnimationFrame(loop) : 0;
    };
    const aim = (x, y) => { tx = x; ty = y; if (!raf) raf = requestAnimationFrame(loop); };
    if (matchMedia("(hover: hover)").matches) {
      stage.addEventListener("pointermove", e => { const r = stage.getBoundingClientRect(); aim(((e.clientX - r.left) / r.width - .5) * 16, -((e.clientY - r.top) / r.height - .5) * 16); });
      stage.addEventListener("pointerleave", () => aim(0, 0));
    }
    apply(0);
  }

  /* ---------- Fresh drops pieces (home) ---------- */
  function ago(date) {
    if (!date) return "";
    const days = Math.round((Date.now() - new Date(date + "T00:00").getTime()) / 864e5);
    const rtf = new Intl.RelativeTimeFormat(LANG, { numeric: "auto" });
    if (days <= 0) return rtf.format(0, "day");
    if (days === 1) return rtf.format(-1, "day");
    if (days < 7) return rtf.format(-days, "day");
    if (days < 31) return rtf.format(-Math.round(days / 7), "week");
    if (days < 365) return rtf.format(-Math.round(days / 30), "month");
    return rtf.format(-Math.round(days / 365), "year");
  }

  function dropAction(it) {
    if (isPaid(it)) return { label: `Buy · ${priceText(it)}`, href: itemUrl(it) };
    const files = it.files || [];
    const zip = files.find(f => f.format.toUpperCase() === "ZIP");
    const one = files.length === 1 ? files[0] : null;
    const f = zip || one;
    if (f) return { label: `Download free ${zip ? "· all formats" : "· ." + f.format.toLowerCase()}`, href: f.path, ext: isExternal(f.path), dl: !isExternal(f.path) };
    return { label: "Get it free", href: itemUrl(it) };
  }

  function featuredDrop(it) {
    const a = dropAction(it);
    return `
      <article class="drop drop-feat${slug(it.category) === "logos" ? " is-logo" : ""} reveal" style="--ar:${arOf(it.preview)}">
        <div class="drop-media">
          <img ${imgSet(it.preview, "(max-width: 900px) 92vw, 40vw")} alt="" loading="lazy" decoding="async">
          <div class="drop-top">
            <span class="drop-new"><i></i>Latest drop</span>${proTag(it)}
          </div>
        </div>
        <div class="drop-panel">
          <div class="drop-meta"><span>${it.num}</span><span>${esc(it.category)}</span><span>Added ${ago(it.date)}</span></div>
          <h3><a href="${itemUrl(it)}">${esc(it.title)}</a></h3>
          ${it.specs ? `<div class="drop-fmts"><span class="drop-spec">${esc(it.specs.split("·")[0].trim())}</span></div>` : ""}
          <div class="drop-actions">
            <a class="btn ${/^Download/.test(a.label) ? "btn-dl" : "btn-dark"}" href="${esc(a.href)}"${a.ext ? ' target="_blank" rel="noopener"' : ""}${a.dl ? " download" : ""}>${esc(a.label)} <span class="arr${a.ext ? " gd-arr" : ""}">${a.ext ? DRIVE : ARR}</span></a>
            <a class="btn" href="${itemUrl(it)}">Details</a>
          </div>
        </div>
      </article>`;
  }

  function dropCard(it) {
    return `
      <article class="drop drop-card${slug(it.category) === "logos" ? " is-logo" : ""} reveal" style="--ar:${arOf(it.preview)}">
        <div class="drop-media"><img ${imgSrc(it.preview, "sm")} alt="" loading="lazy" decoding="async">${proTag(it)}</div>
        <div class="drop-info">
          <span><b><a href="${itemUrl(it)}">${esc(it.title)}</a></b><small>${esc(it.category)} · ${ago(it.date)}</small></span>
          <span class="go" aria-hidden="true">${ARR}</span>
        </div>
      </article>`;
  }

  function requestCard(cat, empty) {
    const what = cat ? cat.name.toLowerCase().replace(/s$/, "") : "design";
    return `
      <article class="drop drop-req reveal">
        <span class="req-icon">${icon("plus")}</span>
        <div>
          <h3>${empty ? `Fresh ${esc(cat ? cat.name.toLowerCase() : "files")} <br>are on the way.` : `Your ${esc(what)} <br>could be next.`}</h3>
          <p>${empty ? "Nothing on this shelf yet. Tell me what you'd like and it could be the first drop." : "Tell me what you need. Popular requests become free drops for everyone."}</p>
        </div>
        <a class="btn btn-dark" href="${waLink(`Hi Drafty Labs, I'd like to request a ${what}: `)}" target="_blank" rel="noopener" data-logo-request>Request a drop <span class="arr">${ARR}</span></a>
      </article>`;
  }

  function emptyState(cat) {
    const name = cat ? cat.name.toLowerCase() : "files";
    return `<div class="empty">
      <h3>Fresh ${esc(name)} are on the way.</h3>
      <p>Nothing here yet. Tell me what you'd like to see and I'll draft it.</p>
      <a class="btn btn-dark" href="${waLink(`Hi Drafty Labs, I'd like to request ${cat ? "some " + name : "a design"}: `)}" target="_blank" rel="noopener"><span class="wa-ic" aria-hidden="true"></span> Request on WhatsApp</a>
    </div>`;
  }

  /* ---------- Browse ---------- */
  function browse() {
    const params = new URLSearchParams(location.search);
    const state = { cat: params.get("cat") || "all", q: params.get("q") || "", fmt: params.get("format") || "", lic: params.get("license") || "", ori: params.get("orientation") || "", color: params.get("color") || "", letter: (params.get("letter") || "").toUpperCase(), type: params.get("type") || "", sort: params.get("sort") || "new" };
    if (state.sort === "free") { state.sort = "new"; state.lic = "free"; } // old "Free only" sort links
    const grid = $("[data-results]"), count = $("[data-count]");
    const cats = $("[data-cats]"), fmts = $("[data-fmts]"), q = $("[data-q]"), sort = $("[data-sort]");
    const allFmts = ["PSD", "AI", "SVG", "EPS", "PDF", "PNG"];

    // Category dropdown
    const options = [{ name: "All files", slug: "all" }].concat(CATS, [{ name: "Saved", slug: "saved" }]);
    const countOf = c => c.slug === "all" ? items.length : c.slug === "saved" ? saved.length : items.filter(it => slug(it.category) === c.slug).length;
    const menu = $("[data-dd-menu]", cats), ddBtn = $("[data-dd-btn]", cats);
    const renderMenu = () => {
      menu.innerHTML = options.map((c, i) => `${c.slug === "saved" ? '<span class="dd-sep"></span>' : ""}
        <button type="button" role="option" data-cat="${c.slug}" aria-selected="${state.cat === c.slug}">
          <span class="dd-name">${c.name}</span>
          ${c.slug === "saved" ? `<span class="dd-n" data-saved-n>${countOf(c)}</span>` : ""}
          ${icon("check", "dd-tick")}
        </button>`).join("");
    };
    const setOpen = open => { cats.classList.toggle("is-open", open); ddBtn.setAttribute("aria-expanded", open); };
    ddBtn.addEventListener("click", e => { e.stopPropagation(); const open = !cats.classList.contains("is-open"); if (open) closeDropdowns(); setOpen(open); });
    document.addEventListener("click", e => { if (!cats.contains(e.target)) setOpen(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
    renderMenu();
    fmts.value = allFmts.includes(state.fmt) ? state.fmt : "";
    const lic = $("[data-license]");
    if (!["free", "premium"].includes(state.lic)) state.lic = "";
    lic.value = state.lic;
    const ori = $("[data-orient]");
    if (!["horizontal", "vertical", "square", "panoramic"].includes(state.ori)) state.ori = "";
    ori.value = state.ori;
    q.value = state.q;
    sort.value = state.sort;

    const sync = () => {
      const p = new URLSearchParams();
      if (state.cat !== "all") p.set("cat", state.cat);
      if (state.q) p.set("q", state.q);
      if (state.fmt) p.set("format", state.fmt);
      if (state.lic) p.set("license", state.lic);
      if (state.ori) p.set("orientation", state.ori);
      if (state.color) p.set("color", state.color);
      if (state.letter) p.set("letter", state.letter);
      if (state.type) p.set("type", state.type);
      if (state.sort !== "new") p.set("sort", state.sort);
      history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
    };

    let paintBar = null; // the filter bar (built further down) repaints after every draw
    const draw = () => {
      const cat = catOf(state.cat);
      const mine = state.cat === "saved";
      $("[data-title]").innerHTML = mine ? `Saved <span class="hl">files.</span>` : cat ? esc(cat.name) : state.q ? `“${esc(state.q)}”` : `Every <span class="hl">file.</span>`;
      $("[data-lede]").textContent = mine ? "Your favourites, kept in this browser. Tap the bookmark on any design to add it here." : cat ? cat.blurb : "Every mockup, logo and template in the studio. Free to download, free to use.";
      document.title = (mine ? "Saved" : cat ? cat.name : "Browse") + " · Drafty Labs";
      const cur = options.find(o => o.slug === state.cat) || options[0];
      renderMenu();
      $("[data-dd-label]", cats).textContent = cur.name;
      // Only the Saved view shows a count
      const n = $("[data-dd-n]", cats);
      n.textContent = cur.slug === "saved" ? countOf(cur) : "";
      n.hidden = cur.slug !== "saved";

      // Letter and Type only make sense for logos; Orientation doesn't (they're all square)
      const logos = state.cat === "logos";
      ldd.hidden = typeWrap.hidden = !logos;
      oriWrap.hidden = logos;
      if (logos && state.ori) { state.ori = ""; ori.value = ""; ori.dispatchEvent(new Event("sync")); }
      if (!logos && (state.letter || state.type)) { state.letter = state.type = ""; typeSel.value = ""; typeSel.dispatchEvent(new Event("sync")); paintLetter(); }

      const ql = state.q.toLowerCase();
      let list = items.filter(it =>
        (state.cat === "all" || (state.cat === "saved" ? isSaved(it.id) : slug(it.category) === state.cat)) &&
        (!state.fmt || formatsOf(it).includes(state.fmt)) &&
        (!state.lic || (state.lic === "premium") === isPaid(it)) &&
        (!state.ori || orientationOf(it) === state.ori) &&
        (!state.color || (it.colors || []).includes(state.color)) &&
        (!state.letter || letterOf(it) === state.letter) &&
        (!state.type || typesOf(it).some(t => slug(t) === state.type)) &&
        (!ql || [it.title, it.category, it.description, (it.tags || []).join(" "), formatsOf(it).join(" ")].join(" ").toLowerCase().includes(ql)));
      if (state.sort === "az") list = list.slice().sort((a, b) => a.title.localeCompare(b.title));
      if (state.sort === "old") list = list.slice().reverse();

      count.textContent = `${list.length} result${list.length === 1 ? "" : "s"}`;
      // Browse all (and Saved) mixes categories, so it's a Pinterest wall with the kinds shuffled together
      const mixed = state.cat === "all" || state.cat === "saved";
      if (mixed && list.length > 2) {
        const groups = {}; list.forEach(it => (groups[it.category] = groups[it.category] || []).push(it));
        const qs = Object.values(groups), out = [];
        while (qs.some(q => q.length)) qs.forEach(q => { if (q.length) out.push(q.shift()); });
        list = out;
      }
      grid.classList.toggle("is-pins", mixed);
      grid.innerHTML = list.length ? list.map(card).join("") : state.cat === "saved"
        ? `<div class="empty"><h3>Nothing saved yet.</h3><p>Tap the bookmark on any design to keep it here.</p><a class="btn btn-dark" href="browse.html">Browse files</a></div>`
        : emptyState(state.q || state.fmt || state.lic || state.ori || state.color || state.letter || state.type ? null : cat);
      reveal(grid);
      sync();
      if (paintBar) paintBar();
    };

    menu.addEventListener("click", e => { const b = e.target.closest("[data-cat]"); if (b) { state.cat = b.dataset.cat; setOpen(false); draw(); } });
    fmts.addEventListener("change", () => { state.fmt = fmts.value; draw(); });
    lic.addEventListener("change", () => { state.lic = lic.value; draw(); });
    ori.addEventListener("change", () => { state.ori = ori.value; draw(); });

    // Colour dropdown: a grid of swatches
    const COLORS = DS.colors || {};
    if (!COLORS[state.color]) state.color = "";
    const cdd = $("[data-color-dd]"), cmenu = $("[data-color-menu]"), ctoggle = $(".sel-toggle", cdd);
    const nice = k => k.replace(/-/g, " ").replace(/^./, c => c.toUpperCase());
    const paintColor = () => {
      $("[data-color-label]").innerHTML = state.color
        ? `<i class="sw-dot" style="--sw:${COLORS[state.color]}"></i>${esc(nice(state.color))}`
        : `<i class="sw-dot is-rainbow" aria-hidden="true"></i>Any colour`;
      cmenu.innerHTML = `<div class="sw-grid">${Object.entries(COLORS).map(([k, v]) =>
        `<button type="button" class="sw" style="--sw:${v}" data-color="${esc(k)}" aria-pressed="${state.color === k}" aria-label="${esc(nice(k))}" data-tip="${esc(nice(k))}"></button>`).join("")}</div>
        <button type="button" class="sw-clear" data-color=""${state.color ? "" : " disabled"}>Any colour</button>`;
    };
    const setColorOpen = open => { cdd.classList.toggle("is-open", open); ctoggle.setAttribute("aria-expanded", open); };
    ctoggle.addEventListener("click", e => { e.stopPropagation(); const open = !cdd.classList.contains("is-open"); if (open) closeDropdowns(); setColorOpen(open); });
    cmenu.addEventListener("click", e => {
      const b = e.target.closest("[data-color]"); if (!b) return;
      state.color = b.dataset.color; setColorOpen(false); paintColor(); draw();
    });
    document.addEventListener("click", e => { if (!cdd.contains(e.target)) setColorOpen(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") setColorOpen(false); });
    paintColor();

    // Logos: Letter dropdown (an A–Z grid; letters with no logo yet are greyed out) and Type
    const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const letterOf = it => (it.letter || (/\bletter ([a-z])\b/i.exec(it.title) || [])[1] || "").toUpperCase();
    const typesOf = it => [].concat(it.type || "Other");
    const hasLetter = new Set(items.filter(it => it.category === "Logos").map(letterOf));
    if (!LETTERS.includes(state.letter)) state.letter = "";
    const ldd = $("[data-letter-dd]"), lmenu = $("[data-letter-menu]"), ltoggle = $(".sel-toggle", ldd);
    const paintLetter = () => {
      $("[data-letter-label]").innerHTML = state.letter
        ? `<i class="lt-chip" data-no-i18n>${state.letter}</i>Letter ${state.letter}`
        : `${icon("type", "sel-shape")}Any letter`;
      lmenu.innerHTML = `<div class="lt-grid" data-no-i18n>${LETTERS.map(l =>
        `<button type="button" class="lt" data-letter="${l}" aria-pressed="${state.letter === l}" aria-label="Letter ${l}"${hasLetter.has(l) ? "" : " disabled"}>${l}</button>`).join("")}</div>
        <button type="button" class="sw-clear" data-letter=""${state.letter ? "" : " disabled"}>Any letter</button>`;
    };
    const setLetterOpen = open => { ldd.classList.toggle("is-open", open); ltoggle.setAttribute("aria-expanded", open); };
    ltoggle.addEventListener("click", e => { e.stopPropagation(); const open = !ldd.classList.contains("is-open"); if (open) closeDropdowns(); setLetterOpen(open); });
    lmenu.addEventListener("click", e => {
      const b = e.target.closest("[data-letter]"); if (!b || b.disabled) return;
      state.letter = b.dataset.letter; setLetterOpen(false); paintLetter(); draw();
    });
    document.addEventListener("click", e => { if (!ldd.contains(e.target)) setLetterOpen(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") setLetterOpen(false); });
    paintLetter();
    const TYPES = DS.logoTypes || [];
    const typeSel = $("[data-type]"), typeWrap = $("[data-type-wrap]"), oriWrap = ori.closest(".sel-wrap");
    typeSel.insertAdjacentHTML("beforeend", TYPES.map(t => `<option value="${slug(t)}">${esc(t)}</option>`).join(""));
    if (!TYPES.some(t => slug(t) === state.type)) state.type = "";
    typeSel.value = state.type;
    typeSel.addEventListener("change", () => { state.type = typeSel.value; draw(); });

    /* One filter bar, like an app's: the category, an All / Free / Premium switch and a single
       Filters button that holds everything else (orientation, colour, letter, type, format) with
       a count of what's on. On a phone the categories become a row of chips, and Filters and
       Sort open as bottom sheets. The old controls stay in the page, hidden, and keep in step. */
    {
      const tb = $(".toolbar"), left = $(".tb-left", tb);
      tb.classList.add("is-fbar");
      const LIC = [["", "All"], ["free", "Free"], ["premium", "Premium"]];
      left.insertAdjacentHTML("beforeend", `
        <div class="fseg" role="group" aria-label="License" data-fseg>${LIC.map(([v, t]) => `<button type="button" data-lic="${v}">${t}</button>`).join("")}</div>
        <div class="fdd" data-fdd>
          <button class="fbtn" type="button" aria-haspopup="dialog" aria-expanded="false" data-fbtn>${icon("tune")}<span class="fbtn-l">Filters</span><span class="fbtn-n" data-fbtn-n hidden></span></button>
          <div class="f-menu" role="group" aria-label="Filters" data-fmenu></div>
        </div>`);
      tb.insertAdjacentHTML("beforeend", `<div class="fchips" role="group" aria-label="Category" data-fchips></div>`);
      // on a phone Sort shrinks to an icon button (the custom dropdown may be built after this runs)
      const sortIcon = () => { const w = sort.nextElementSibling; if (w && w.classList.contains("sel") && !$(".sel-ico", w)) $(".sel-btn", w).insertAdjacentHTML("afterbegin", icon("sort", "sel-ico")); };
      const seg = $("[data-fseg]"), fdd = $("[data-fdd]"), fbtn = $("[data-fbtn]"), fmenu = $("[data-fmenu]"), chips = $("[data-fchips]");
      const ORI = [["", "Any"], ["horizontal", "Horizontal"], ["vertical", "Vertical"], ["square", "Square"], ["panoramic", "Panoramic"]];
      const FMTS = Array.from(fmts.options).map(o => [o.value, o.value ? o.text : "Any"]);
      // small pictures beside the words, so beginners see what each choice means
      const svg = d => `<svg class="fpill-i" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
      const FICO = {
        "ori:": svg('<rect x="2.5" y="7" width="9" height="7" rx="1.8"/><rect x="10.5" y="4" width="7" height="12" rx="1.8"/>'),
        "ori:horizontal": svg('<rect x="2.5" y="5.5" width="15" height="9" rx="2.2"/>'),
        "ori:vertical": svg('<rect x="5.5" y="2.5" width="9" height="15" rx="2.2"/>'),
        "ori:square": svg('<rect x="4" y="4" width="12" height="12" rx="2.6"/>'),
        "ori:panoramic": svg('<rect x="1.5" y="7" width="17" height="6" rx="2"/>'),
        "lic:": svg('<rect x="3" y="3" width="6" height="6" rx="1.6"/><rect x="11" y="3" width="6" height="6" rx="1.6"/><rect x="3" y="11" width="6" height="6" rx="1.6"/><rect x="11" y="11" width="6" height="6" rx="1.6"/>'),
        "lic:free": svg('<path d="M10.6 3H16a1 1 0 0 1 1 1v5.4a1 1 0 0 1-.3.7l-6.9 6.9a1 1 0 0 1-1.4 0L3 11.6a1 1 0 0 1 0-1.4l6.9-6.9a1 1 0 0 1 .7-.3Z"/><circle cx="13.3" cy="6.7" r="1.2" fill="currentColor" stroke="none"/>'),
        "lic:premium": svg('<path d="M3 7l3.6 3L10 4.5l3.4 5.5L17 7l-1.6 8H4.6Z"/>')
      };
      const chip = (k, v, label, on, more = "") => `<button type="button" class="fpill${FICO[k + ":" + v] ? " has-i" : ""}" data-k="${k}" data-v="${esc(v)}" aria-pressed="${on}"${more}>${FICO[k + ":" + v] || ""}${label}</button>`;
      const group = (title, inner, cls = "") => `<section class="fgroup${cls ? " " + cls : ""}"><h3>${title}</h3><div class="fgroup-c">${inner}</div></section>`;
      // how many filters are on; on a phone the license switch lives in the sheet too, so it counts
      const active = () => [state.ori, state.color, state.letter, state.type, state.fmt].filter(Boolean).length + (PHONE.matches && state.lic ? 1 : 0);
      const paintMenu = () => {
        const logos = state.cat === "logos";
        const keep = document.activeElement && fmenu.contains(document.activeElement) && document.activeElement.dataset.k
          ? `[data-k="${document.activeElement.dataset.k}"][data-v="${CSS.escape(document.activeElement.dataset.v)}"]` : "";
        fmenu.innerHTML = [
          group("License", LIC.map(([v, t]) => chip("lic", v, t, state.lic === v)).join(""), "f-phone"),
          logos ? "" : group("Orientation", ORI.map(([v, t]) => chip("ori", v, t, state.ori === v)).join("")),
          group("Colour", chip("color", "", "Any", !state.color) + `<span class="f-sw">${Object.entries(COLORS).map(([k, v]) =>
            `<button type="button" class="sw" style="--sw:${v}" data-k="color" data-v="${esc(k)}" aria-pressed="${state.color === k}" aria-label="${esc(nice(k))}" data-tip="${esc(nice(k))}"></button>`).join("")}</span>`),
          logos ? group("Letter", chip("letter", "", "Any", !state.letter) + `<span class="f-lt" data-no-i18n>${LETTERS.map(l =>
            `<button type="button" class="lt" data-k="letter" data-v="${l}" aria-pressed="${state.letter === l}" aria-label="Letter ${l}"${hasLetter.has(l) ? "" : " disabled"}>${l}</button>`).join("")}</span>`) : "",
          logos && TYPES.length ? group("Logo type", chip("type", "", "Any", !state.type) + TYPES.map(t => chip("type", slug(t), esc(t), state.type === slug(t))).join("")) : "",
          group("Format", FMTS.map(([v, t]) => chip("fmt", v, t, state.fmt === v)).join(""))
        ].join("") + `<div class="f-foot"><button type="button" class="btn" data-fclear${active() ? "" : " disabled"}>Clear</button><button type="button" class="btn btn-dark" data-fdone>Show ${esc(count.textContent)}</button></div>`;
        if (keep) { const k = $(keep, fmenu); if (k) k.focus({ preventScroll: true }); }
      };
      paintBar = () => {
        sortIcon();
        $$("button", seg).forEach(b => b.setAttribute("aria-pressed", b.dataset.lic === state.lic));
        const n = active(), badge = $("[data-fbtn-n]");
        badge.textContent = n; badge.hidden = !n;
        fbtn.classList.toggle("is-on", n > 0);
        fbtn.setAttribute("aria-label", n ? `Filters, ${n} on` : "Filters");
        chips.innerHTML = options.map(c => `<button type="button" class="fcat" data-cat="${c.slug}" aria-pressed="${state.cat === c.slug}">${esc(c.name)}${c.slug === "saved" ? `<span class="fcat-n">${countOf(c)}</span>` : ""}</button>`).join("");
        paintMenu();
      };
      const set = (k, v) => {
        if (k === "lic") { state.lic = v; lic.value = v; lic.dispatchEvent(new Event("sync")); }
        else if (k === "ori") { state.ori = v; ori.value = v; ori.dispatchEvent(new Event("sync")); }
        else if (k === "fmt") { state.fmt = v; fmts.value = v; fmts.dispatchEvent(new Event("sync")); }
        else if (k === "type") { state.type = v; typeSel.value = v; typeSel.dispatchEvent(new Event("sync")); }
        else if (k === "color") { state.color = v; paintColor(); }
        else if (k === "letter") { state.letter = v; paintLetter(); }
        draw();
      };
      seg.addEventListener("click", e => { const b = e.target.closest("[data-lic]"); if (b) set("lic", b.dataset.lic); });
      fmenu.addEventListener("click", e => {
        const b = e.target.closest("[data-k]");
        if (b && !b.disabled) {
          const k = b.dataset.k, cur = { lic: state.lic, ori: state.ori, fmt: state.fmt, type: state.type, color: state.color, letter: state.letter }[k];
          // a second tap on a chosen chip turns it off again (the license is a switch, so it doesn't)
          set(k, b.dataset.v && cur === b.dataset.v && k !== "lic" ? "" : b.dataset.v);
        } else if (e.target.closest("[data-fclear]")) {
          state.ori = state.color = state.letter = state.type = state.fmt = "";
          if (PHONE.matches) state.lic = "";
          [lic, ori, fmts, typeSel].forEach(x => { x.value = x === lic ? state.lic : ""; x.dispatchEvent(new Event("sync")); });
          paintColor(); paintLetter(); draw();
        } else if (e.target.closest("[data-fdone]")) setFOpen(false);
      });
      const setFOpen = on => { fdd.classList.toggle("is-open", on); fbtn.setAttribute("aria-expanded", on); if (!on && sheet.owner === fdd) sheet.hide(); };
      fbtn.addEventListener("click", e => { e.stopPropagation(); const on = !fdd.classList.contains("is-open"); if (on) { closeDropdowns(); paintMenu(); } setFOpen(on); });
      // the menu repaints on every pick, so "inside" is judged by the path the click took, not where its target is now
      document.addEventListener("click", e => { if (fdd.classList.contains("is-open") && !e.composedPath().includes(fdd) && sheet.owner !== fdd) setFOpen(false); });
      document.addEventListener("keydown", e => { if (e.key === "Escape" && fdd.classList.contains("is-open")) { setFOpen(false); fbtn.focus(); } });
      chips.addEventListener("click", e => {
        const b = e.target.closest("[data-cat]"); if (!b) return;
        state.cat = b.dataset.cat; draw();
        const on = $('[aria-pressed="true"]', chips);
        if (on) on.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
      });
      PHONE.addEventListener("change", () => paintBar());
      setTimeout(sortIcon, 0); // after the page's selects get their custom dropdowns
    }

    q.addEventListener("input", () => { state.q = q.value.trim(); draw(); });
    sort.addEventListener("change", () => { state.sort = sort.value; draw(); });
    document.addEventListener("ds:saved", () => { $$("[data-saved-n]").forEach(n => { n.textContent = saved.length; }); if (state.cat === "saved") draw(); else renderMenu(); });
    draw();
  }

  /* ---------- Item ---------- */
  // The file view: big preview on the left, details and downloads on the right.
  // Used by item.html and by the quick-view pop-up.
  function itemBody(it) {
    const fmts = formatsOf(it);
    const cat = catOf(it.category);
    const zip = (it.files || []).find(f => f.format.toUpperCase() === "ZIP");
    const fileName = f => f.name || f.path.split("/").pop();
    // One file at a time: pick a format, then download. Starts on the format
    // chosen in Settings > Default download when this file has it.
    const singles = (it.files || []).filter(f => f !== zip);
    const want = pref("format").toUpperCase();
    const start = Math.max(0, singles.findIndex(f => f.format.toUpperCase() === want));
    // Formats with an app logo show it instead of the text badge
    const APP_ICON = { PSD: "photoshop" };
    const fileBadge = ext => APP_ICON[ext] ? `<span class="dlx-app"><img src="assets/apps/${APP_ICON[ext]}.svg" alt="${ext}" width="28" height="28"></span>` : fmtBadge(ext);
    const fileLine = f => `${fileBadge(f.format.toUpperCase())}
        <span class="name"><b>${esc(fileName(f))}</b><small>${isExternal(f.path) ? `${DRIVE}Google Drive` : esc(f.size || "")}</small></span>`;
    const picker = !singles.length ? "" : `
      <div class="dlx" data-dlx>
        <div class="dlx-pick">
          <button class="dlx-btn" type="button" aria-haspopup="listbox" aria-expanded="false" data-dlx-toggle${singles.length < 2 ? " disabled" : ""}>
            <span class="sr-only">Choose a format:</span><span class="dlx-cur" data-dlx-cur>${fileLine(singles[start])}</span>${singles.length < 2 ? "" : `<span class="dlx-toggle" aria-hidden="true">${icon("chev")}</span>`}
          </button>
          <div class="dlx-menu" role="listbox" aria-label="Formats">
            ${singles.map((f, i) => `<button type="button" role="option" aria-selected="${i === start}" data-dlx-opt="${i}"
              data-href="${esc(f.path)}" data-name="${esc(fileName(f))}" data-ext="${isExternal(f.path) ? 1 : ""}">${fileLine(f)}${icon("check", "dlx-tick")}</button>`).join("")}
          </div>
        </div>
        <a class="btn btn-dl dlx-go" data-dlx-go>${icon("download")}<span>Download</span></a>
      </div>`;
    const actions = isPaid(it) ? `
      <div class="price-box">
        <span class="mono mute">${it.sold ? "Sold" : "Exclusive · sold once"}</span>
        <div class="amount">${it.priceFrom ? '<small>From</small> ' : ""}${esc(it.price)}</div>
        <p>You get ${esc((it.includes || []).join(", "))}. Once it's sold it comes off the shelf for good.</p>
        ${it.sold ? `<span class="btn" aria-disabled="true">Sold</span>` :
          `<a class="btn btn-dark" href="${waLink(`Hi Drafty Labs, I'd like to buy “${it.title}” (${it.num}), ${it.priceFrom ? "priced from" : "for"} ${it.price}.`)}" target="_blank" rel="noopener"><span class="wa-ic" aria-hidden="true"></span> Buy on WhatsApp</a>`}
      </div>` : `
      ${it.requires ? `<div class="notice">${icon("lightbulb")}<span>This file needs <b>${esc(it.requires)}</b> (or free Photopea in your browser).</span></div>` : ""}
      ${zip ? `<a class="btn btn-dl dl-all" href="${esc(zip.path)}" download>${icon("download")} Download all${zip.size ? " · " + esc(zip.size) : ""}</a>` : ""}
      ${picker}
      ${!(it.files || []).length ? `<span class="btn dl-soon" aria-disabled="true">${icon("download")} File coming soon</span>` : ""}`;
    return `
          <div class="item-media">
            <button class="frame" type="button" data-zoom aria-label="Zoom preview" style="--ar:${arOf(it.preview)}">
              <img ${imgSet(it.preview, "(max-width: 900px) 92vw, 50vw")} alt="${esc(it.title)} preview" fetchpriority="high">${proTag(it)}
            </button>
            ${shotsOf(it).length > 1 ? `<div class="item-thumbs" role="group" aria-label="Previews">${shotsOf(it).map((src, i) => `
              <button type="button" data-shot="${i}" aria-pressed="${i === 0}" aria-label="Preview ${i + 1}"><img ${imgSrc(src, "sm")} alt="" loading="lazy"></button>`).join("")}</div>` : ""}
          </div>
          <div class="item-info">
            <h1>${esc(it.title)}</h1>
            <p class="desc">${esc(it.description || "")}</p>
            <dl class="specs">
              ${it.specs ? `<div><dt>Size</dt><dd>${esc(it.specs)}</dd></div>` : ""}
              <div><dt>Formats</dt><dd>${fmts.length ? fmts.join(", ") : it.requires === "Adobe Photoshop" ? "PSD (coming soon)" : "Coming soon"}</dd></div>
              ${it.requires ? `<div><dt>Opens in</dt><dd>${esc(it.requires)}</dd></div>` : ""}
              <div><dt>Added</dt><dd>${it.date ? new Date(it.date + "T00:00").toLocaleDateString(LANG, { day: "numeric", month: "long", year: "numeric" }) : "—"}</dd></div>
              <div><dt>License</dt><dd>${isPaid(it) ? "Exclusive, full rights to the buyer" : "Free for personal &amp; commercial use"}</dd></div>
            </dl>
            ${actions}
            <div class="item-actions">
              <button class="btn btn-sm" type="button" data-share>${icon("share")} Share</button>
              <a class="btn btn-sm" href="browse.html?cat=${cat ? cat.slug : ""}">More ${esc(it.category.toLowerCase())}</a>
            </div>
            ${isPaid(it) ? "" : `<p class="lic-note">${esc(DS.site.license)} <a href="license.html">Read the license</a></p>`}
          </div>`;
  }

  // Full-screen zoom, shared by the page and the pop-up
  let lightbox = null;
  // The main preview plus any extra gallery images
  const shotsOf = it => [it.preview, ...(it.gallery || [])].filter(Boolean);
  function zoom(it, src = it.preview) {
    if (!lightbox) {
      lightbox = document.createElement("div");
      lightbox.className = "lightbox";
      document.body.appendChild(lightbox);
      const shut = () => { lightbox.classList.remove("is-open"); if (!document.documentElement.classList.contains("qv-lock")) document.body.style.overflow = ""; };
      lightbox.addEventListener("click", shut);
      document.addEventListener("keydown", e => { if (e.key === "Escape" && lightbox.classList.contains("is-open")) { e.stopImmediatePropagation(); shut(); } }, true);
    }
    lightbox.innerHTML = `<img src="${esc(src)}" alt="${esc(it.title)} preview"><button class="icon-btn" type="button" aria-label="Close">${icon("close")}</button>`;
    lightbox.classList.add("is-open"); document.body.style.overflow = "hidden";
  }

  function bindItem(root, it) {
    const fmts = formatsOf(it);
    downloadPicker(root);
    let shot = it.preview;
    $("[data-zoom]", root).addEventListener("click", () => zoom(it, shot));
    // Magnifying lens: with a mouse, a round loupe follows the pointer over the preview and shows that
    // spot enlarged (from the full-size picture). Clicking still opens the full-screen zoom.
    const frame = $("[data-zoom]", root);
    if (frame && matchMedia("(hover: hover) and (pointer: fine)").matches) {
      const lens = document.createElement("span");
      lens.className = "loupe"; lens.setAttribute("aria-hidden", "true");
      const pic = document.createElement("i"); pic.className = "loupe-in"; lens.append(pic);
      frame.append(lens);
      const Z = 2.6;
      let raf = 0, ev = null, loaded = "";
      const draw = () => {
        raf = 0;
        const r = frame.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
        if (loaded !== shot) { loaded = shot; pic.style.backgroundImage = `url("${shot}")`; }
        const L = lens.offsetWidth / 2;
        lens.style.transform = `translate(${x - L}px, ${y - L}px)`;
        pic.style.backgroundSize = `${r.width * Z}px ${r.height * Z}px`;
        pic.style.backgroundPosition = `${L - x * Z}px ${L - y * Z}px`;
      };
      frame.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; ev = e; frame.classList.add("is-loupe"); if (!raf) raf = requestAnimationFrame(draw); });
      frame.addEventListener("pointerleave", () => frame.classList.remove("is-loupe"));
    }
    // Thumbnails swap the main preview
    $$("[data-shot]", root).forEach(b => b.addEventListener("click", () => {
      const src = shotsOf(it)[+b.dataset.shot];
      if (!src || src === shot) return;
      shot = src;
      const img = $("[data-zoom] img", root), tmp = document.createElement("div");
      tmp.innerHTML = `<img ${imgSet(src, "(max-width: 900px) 92vw, 50vw")} alt="${esc(it.title)} preview">`;
      img.replaceWith(tmp.firstChild);
      $("[data-zoom]", root).style.setProperty("--ar", arOf(src));
      $$("[data-shot]", root).forEach(x => x.setAttribute("aria-pressed", x === b));
    }));
    $("[data-share]", root).addEventListener("click", () => {
      // The d/ page has the design's own preview card for WhatsApp, X and others
      const url = (DS.site.url || new URL(".", location.href).href) + `d/${encodeURIComponent(it.id)}.html`;
      const data = { title: it.title + " · Drafty Labs", text: isPaid(it) ? it.title : `Free ${fmts.join("/")} download: ${it.title}`, url };
      if (navigator.share) navigator.share(data).catch(() => {});
      else copy(url, "Link copied");
    });
  }

  function downloadPicker(root) {
    const box = $("[data-dlx]", root);
    if (!box) return;
    const btn = $("[data-dlx-toggle]", box), menu = $(".dlx-menu", box), go = $("[data-dlx-go]", box);
    const opts = $$("[data-dlx-opt]", box);
    const pick = o => {
      opts.forEach(x => x.setAttribute("aria-selected", x === o));
      $("[data-dlx-cur]", box).innerHTML = o.innerHTML.replace(/<svg class="dlx-tick[\s\S]*?<\/svg>/, "");
      go.href = o.dataset.href;
      if (o.dataset.ext) { go.target = "_blank"; go.rel = "noopener"; go.removeAttribute("download"); go.classList.add("is-drive"); go.innerHTML = `<span class="gd-chip">${DRIVE}</span><span>Open in Drive</span>`; }
      else { go.removeAttribute("target"); go.classList.remove("is-drive"); go.download = o.dataset.name; go.innerHTML = `${icon("download")}<span>Download</span>`; }
    };
    const setOpen = on => { box.classList.toggle("is-open", on); btn.setAttribute("aria-expanded", on); };
    pick(opts.find(o => o.getAttribute("aria-selected") === "true") || opts[0]);
    btn.addEventListener("click", e => { e.stopPropagation(); setOpen(!box.classList.contains("is-open")); if (box.classList.contains("is-open")) (opts.find(o => o.getAttribute("aria-selected") === "true") || opts[0]).focus(); });
    opts.forEach(o => o.addEventListener("click", () => { pick(o); setOpen(false); btn.focus(); }));
    menu.addEventListener("keydown", e => {
      const i = opts.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); opts[(i + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length].focus(); }
      if (e.key === "Escape") { e.stopPropagation(); setOpen(false); btn.focus(); }
    });
    document.addEventListener("click", e => { if (!box.contains(e.target)) setOpen(false); });
  }

  function item() {
    // d/<id>.html pages carry their id; item.html?id=… reads it from the address
    const id = document.body.dataset.id || new URLSearchParams(location.search).get("id");
    const it = items.find(i => i.id === id);
    const main = $("[data-item]");
    if (!it) {
      main.innerHTML = `<div class="wrap section"><div class="empty"><h3>That file has moved.</h3><p>I couldn't find “${esc(id || "")}”. Try browsing instead.</p><a class="btn btn-dark" href="browse.html">Browse all files</a></div></div>`;
      return;
    }
    document.title = `${it.title} · Drafty Labs`;
    // item.html?id=… is the same page as d/<id>.html; point search engines there
    const canon = $('link[rel="canonical"]');
    if (canon && !document.body.dataset.id && DS.site.url) canon.href = DS.site.url + `d/${encodeURIComponent(it.id)}.html`;
    const cat = catOf(it.category);
    const related = items.filter(i => i !== it && i.category === it.category).concat(items.filter(i => i !== it && i.category !== it.category)).slice(0, 4);

    main.innerHTML = `
      <div class="wrap">
        <nav class="crumbs" aria-label="Breadcrumb">
          <a href="index.html">Home</a><span>/</span>
          <a href="browse.html?cat=${cat ? cat.slug : ""}">${esc(it.category)}</a><span>/</span>
          <span>${it.num}</span>
        </nav>
        <div class="item">${itemBody(it)}</div>
      </div>
      ${related.length ? `
      <section class="section">
        <div class="wrap">
          <div class="sec-head"><div><span class="eyebrow"><span class="dot"></span>Keep going</span><h2>You might also like</h2></div>
          <a class="link-arrow" href="browse.html">Browse everything ${icon("arrow-right")}</a></div>
          <div class="grid is-related">${related.map(card).join("")}</div>
        </div>
      </section>` : ""}`;
    bindItem(main, it);
    reveal(main);
  }

  /* ---------- Tool cards: a gradient tile (frosted shapes drifting behind a white icon) + a line of copy ----------
     Like the cards in a pro app's side panels: never grouped, each one alone where it fits. One sits in a
     page's own panel (QR → Barcode, Barcode → QR, Palettes → Canvas, Learn → Palettes, a file → Canvas or
     Palettes), and one in the sidebar above Settings. Closing either hides that tool's card for good. */
  const TOOLS = [
    { id: "watermark", href: "watermark.html", ic: "watermark", t: "Watermark Studio", d: "Your name or logo across your photos, as a clean pattern.", c: ["#ff8fab", "#e8336d"] },
    { id: "pdf", href: "pdf.html", ic: "pdf", t: "PDF Studio", d: "Edit, sign and black out PDFs without uploading them.", c: ["#6cb2ff", "#1f6bff"] },
    { id: "barcode", href: "barcode.html", ic: "barcode", t: "Barcode Studio", d: "Product barcodes in six formats, each one checked before you download.", c: ["#2fe0b0", "#0e9fb8"] },
    { id: "convert", href: "convert.html", ic: "convert", t: "Image Converter", d: "JPG, PNG or WebP, smaller and resized, without uploading.", c: ["#b8f05a", "#1fa65a"] },
    { id: "canvas", href: "canvas.html", ic: "canvas", t: "Playground", d: "A full design editor in your browser, with 300+ fonts built in.", c: ["#7aa7ff", "#2f5dff"] },
    { id: "qr", href: "qr.html", ic: "qr", t: "QR Code Studio", d: "QR codes that look designed. Your colours, your logo.", c: ["#ffb36b", "#ff5f6d"] },
    { id: "palettes", href: "palettes.html", ic: "palettes", t: "Palettes", d: "36 ready-made colour palettes, or a fresh one in one tap.", c: ["#c59bff", "#6b5cff"] },
    { id: "learn", href: "learn.html", ic: "learn", t: "Learn design", d: "Six short lessons with diagrams, read aloud word by word.", c: ["#ff9cc2", "#ff6a5b"] }];
  let tileN = 0;
  /* Each tile's background is a texture of what that tool makes, fading out behind the icon:
     barcode stripes, pixels getting sharper, a canvas dot grid, QR dots, colour swatches, lines of text.
     Drawn once per tool (a seeded random keeps the pattern the same on every page and every visit). */
  const TILE_PATTERN = {};
  const tilePattern = id => {
    if (TILE_PATTERN[id] != null) return TILE_PATTERN[id];
    let seed = { convert: 5, qr: 3, learn: 9 }[id] || 7;
    const rnd = () => (seed = seed * 16807 % 2147483647, (seed - 1) / 2147483646);
    const sq = (x, y, s, r, o) => `<rect x="${+x.toFixed(2)}" y="${+y.toFixed(2)}" width="${s}" height="${s}" rx="${r}" fill="#fff" fill-opacity="${+o.toFixed(2)}"/>`;
    const frost = 'fill="#fff" fill-opacity=".22" stroke="#fff" stroke-opacity=".45" stroke-width=".7"';
    const finder = (x, y, s) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * .26}" fill="#fff" fill-opacity=".3" stroke="#fff" stroke-opacity=".45" stroke-width=".7"/>` + sq(x + s * .28, y + s * .28, s * .44, s * .12, .55);
    let s = "";
    if (id === "barcode") {
      const ws = [1.4, .7, .7, 2.2, .7, 1.4, .7, 2.2, .7, .7, 1.4, 2.2];
      for (let x = 0, i = 0; x < 96; i++) { const w = ws[i % ws.length]; s += `<rect x="${+x.toFixed(1)}" y="0" width="${w}" height="80" fill="#fff" fill-opacity=".3"/>`; x += w + 1.3; }
    } else if (id === "convert") {
      for (let x = 0; x < 48; x += 8) for (let y = 0; y < 80; y += 8) s += sq(x + .5, y + .5, 7, 1.5, .06 + rnd() * .3);
      for (let x = 48; x < 96; x += 4) for (let y = 0; y < 80; y += 4) s += sq(x + .4, y + .4, 3.2, .8, .06 + rnd() * .28);
    } else if (id === "canvas") {
      for (let x = 3; x < 96; x += 6) for (let y = 3; y < 80; y += 6) s += `<circle cx="${x}" cy="${y}" r=".75" fill="#fff" fill-opacity=".5"/>`;
      s += `<circle cx="12" cy="34" r="8" ${frost}/><rect x="18" y="40" width="13" height="13" rx="3" ${frost}/><path d="M78 30 L90 50 H66 Z" ${frost} stroke-linejoin="round"/>`;
    } else if (id === "qr") {
      for (let x = 0; x < 24; x++) for (let y = 0; y < 20; y++) if (rnd() < .45) s += sq(x * 4 + .4, y * 4 + .4, 3.2, .7, .3);
      s += finder(4, 24, 16) + finder(76, 40, 16);
    } else if (id === "palettes") {
      const o = [.55, .42, .3, .2, .12, .2, .3, .42, .55];
      for (let c = 0; c < 9; c++) for (let r = 0; r < 7; r++) s += sq(c * 11 + .5, r * 11 + 1.5, 9.5, 2.6, o[c] * (.55 + .45 * Math.abs(3 - r) / 3));
    } else if (id === "watermark") {
      // a watermark's own pattern: short slanted marks in staggered rows
      for (let r = 0; r < 9; r++) for (let c = -1; c < 7; c++) {
        const x = c * 16 + (r % 2 ? 8 : 0) + 2, y = r * 9 + 3;
        s += `<rect x="${x}" y="${y}" width="10" height="2.6" rx="1.3" fill="#fff" fill-opacity="${+(.22 + rnd() * .2).toFixed(2)}" transform="rotate(-30 ${x + 5} ${y + 1.3})"/>`;
      }
    } else if (id === "pdf") {
      // small pages with lines of text, one behind the other
      for (const [x, y] of [[6, 10], [30, 4], [56, 12], [74, 2], [16, 44], [44, 40], [70, 46]]) {
        s += `<rect x="${x}" y="${y}" width="20" height="26" rx="2.5" fill="#fff" fill-opacity=".2" stroke="#fff" stroke-opacity=".4" stroke-width=".6"/>`;
        for (let l = 0; l < 4; l++) s += `<rect x="${x + 3.5}" y="${y + 5 + l * 4.5}" width="${+(13 * (l === 3 ? .55 : .8 + rnd() * .2)).toFixed(1)}" height="1.6" rx=".8" fill="#fff" fill-opacity=".45"/>`;
      }
    } else if (id === "learn") {
      s = `<rect x="4" y="8" width="40" height="5" rx="2.5" fill="#fff" fill-opacity=".4"/><rect x="52" y="8" width="34" height="5" rx="2.5" fill="#fff" fill-opacity=".4"/>`;
      for (let y = 20; y < 80; y += 6) for (const x of [4, 52]) { const w = 40 * (y % 30 === 2 ? .55 : .7 + rnd() * .3); s += `<rect x="${x}" y="${y}" width="${+w.toFixed(1)}" height="2.6" rx="1.3" fill="#fff" fill-opacity=".28"/>`; }
    }
    return (TILE_PATTERN[id] = s);
  };
  const toolTile = p => {
    const n = ++tileN;
    return `<span class="tc-tile"><svg class="tc-art" viewBox="0 0 96 80" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
        <linearGradient id="tc-g${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.c[0]}"/><stop offset="1" stop-color="${p.c[1]}"/></linearGradient>
        <radialGradient id="tc-l${n}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
        <radialGradient id="tc-f${n}" cx=".5" cy=".5" r=".5"><stop offset=".22" stop-color="#000"/><stop offset=".75" stop-color="#fff"/></radialGradient>
        <mask id="tc-m${n}" maskContentUnits="userSpaceOnUse"><rect x="-40" y="-20" width="176" height="120" fill="url(#tc-f${n})"/></mask></defs>
      <rect width="96" height="80" fill="url(#tc-g${n})"/>
      <g class="tc-pat" mask="url(#tc-m${n})">${tilePattern(p.ic)}</g>
      <circle cx="48" cy="40" r="22" fill="url(#tc-l${n})"/></svg><span class="tc-ic">${p.ic === "canvas" ? CANVAS_MARK : `<svg viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="${SIDE_ICONS[p.ic]}"/></svg>`}</span></span>`;
  };

  function toolSpots() {
    const kind = document.body.dataset.page;
    const here = kind === "item" ? "item.html" : location.pathname.split("/").pop() || "index.html";
    if (kind === "canvas") return;
    const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const set = k => { try { localStorage.setItem(k, "1"); } catch (e) {} };
    const tool = id => TOOLS.find(t => t.id === id);
    const out = el => { el.classList.add("is-out"); setTimeout(() => el.remove(), 260); };

    // One card per page, each in a spot where that tool makes sense (never a row of them)
    const item = here === "item.html" && $("#main .item-info");
    const logoish = item && /logo|vector/i.test(($("#main .crumbs") || {}).textContent || "");
    const SPOTS = {
      "qr.html": { id: "barcode", at: () => $(".qs-panel"), how: "prepend", d: "Barcodes for products and packaging, in six formats." },
      "barcode.html": { id: "qr", at: () => $(".qs-panel"), how: "prepend", d: "For links, Wi-Fi and contacts, in your colours and logo." },
      "convert.html": { id: "watermark", at: () => $(".qs-panel"), how: "prepend", d: "Put your name or logo on your photos before you share them." },
      "watermark.html": { id: "convert", at: () => $(".qs-panel"), how: "prepend", d: "Make the watermarked files smaller, or change their format." },
      "palettes.html": { id: "canvas", at: () => $(".pg-actions"), how: "after", d: "Put this palette to work in a full design editor." },
      "learn.html": { id: "palettes", at: () => $("[data-academy]"), how: "after", d: "Practise the colour lesson with 36 ready-made palettes." },
      "item.html": logoish ? { id: "palettes", at: () => item, how: "append", d: "Find the colours for your logo in 36 ready-made palettes." }
                           : { id: "canvas", at: () => item, how: "append", d: "Design your own in the browser, with 300+ fonts." } };
    const spot = SPOTS[here], sp = spot && tool(spot.id), host = spot && spot.at();
    const onPage = sp && host && !get("ds-promo-" + sp.id) ? sp.id : null;
    if (onPage) {
      const el = document.createElement("div");
      el.className = "tp tp-" + here.replace(".html", "");
      el.innerHTML = `<a class="tp-card" href="${sp.href}">${toolTile(sp)}<span class="tc-text"><b>Try ${esc(sp.t)}</b><span>${esc(spot.d)}</span></span></a>
        <button class="tp-x" type="button" aria-label="Hide this">${icon("close")}</button>`;
      $(".tp-x", el).addEventListener("click", () => { set("ds-promo-" + sp.id); out(el); });
      host[spot.how](el);
    }

    // The sidebar, above Settings: always there (no close button), showing each tool in turn every 15 seconds.
    // It skips the page you're on and the tool already suggested on this page, and waits while it's hovered.
    const foot = $(".side-foot");
    const sideCard = () => {
      const list = TOOLS.filter(x => x.href !== here && x.id !== onPage);
      if (!list.length || !foot) return;
      let k = 0, over = false;
      const el = document.createElement("div");
      el.className = "sp";
      const fill = p => `<a class="sp-card" href="${p.href}">${toolTile(p)}<b>Try ${esc(p.t)}</b><span>${esc(p.d)}</span></a>`;
      el.innerHTML = fill(list[0]);
      el.addEventListener("pointerenter", () => { over = true; });
      el.addEventListener("pointerleave", () => { over = false; });
      foot.before(el);
      fit();
      if (list.length > 1) setInterval(() => {
        if (over || document.hidden || el.hidden || el.contains(document.activeElement)) return;
        k = (k + 1) % list.length;
        el.classList.add("is-swap");
        setTimeout(() => { el.innerHTML = fill(list[k]); el.classList.remove("is-swap"); }, 280);
      }, 15000);
    };
    // The full card when there's room, a compact one when there's less; on short windows the compact card
    // goes at the very end of the menu, so it never pushes the menu links into a scroll
    const nav = $(".side-nav");
    const fit = () => {
      const el = $(".sp"); if (!el || !nav || !foot) return;
      const over = () => nav.scrollHeight > nav.clientHeight + 1;
      el.hidden = false; el.classList.remove("is-compact", "is-inside");
      if (el.parentNode !== foot.parentNode) foot.before(el);
      if (!over()) return;
      el.classList.add("is-compact");
      if (!over()) return;
      el.classList.add("is-inside"); nav.append(el);
    };
    addEventListener("resize", fit, { passive: true });
    sideCard();
    // re-check once fonts and icons have settled, since they change the menu's height
    addEventListener("load", fit);
    if (document.fonts) document.fonts.ready.then(fit);
  }

  /* ---------- Home banner: what I sell and who I've worked for, a few slides that take turns ----------
     Each slide is a wide rounded card with soft streaks of light (drawn as an SVG, so it stays sharp),
     a two-line headline, a primary button and a secondary link. */
  let bannerN = 0;
  // Three compositions, so no two slides share the same shape:
  // 0 light folds in from the left, streaks fly off to the right; 1 the same idea mirrored;
  // 2 a glow rising from below, a lit corner top right and a dark band on the left.
  const bannerArt = (c, look = 0) => {
    const n = ++bannerN;
    const sweep = `
      <g class="pb-g1" filter="url(#pb-b${n})">
        <path d="M-120 -60H540L380 360H-120Z" fill="url(#pb-l${n})"/>
        <ellipse cx="170" cy="70" rx="200" ry="90" fill="${c[0]}" opacity=".7"/>
        <path d="M430 -60H600L500 360H330Z" fill="${c[3]}"/>
      </g>
      <g class="pb-g1" filter="url(#pb-m${n})">
        <path d="M120 -60H230L40 360H-70Z" fill="#fff" opacity=".13"/>
        <path d="M270 -60H330L170 360H95Z" fill="${c[2]}" opacity=".45"/>
        <path d="M350 -60H395L250 360H200Z" fill="${c[0]}" opacity=".3"/>
      </g>
      <g class="pb-g2" filter="url(#pb-b${n})">
        <ellipse cx="930" cy="70" rx="430" ry="42" transform="rotate(-13 930 70)" fill="${c[1]}" opacity=".85"/>
        <ellipse cx="1040" cy="190" rx="380" ry="62" transform="rotate(-17 1040 190)" fill="${c[2]}" opacity=".9"/>
        <ellipse cx="760" cy="265" rx="320" ry="34" transform="rotate(-9 760 265)" fill="${c[1]}" opacity=".55"/>
      </g>
      <g class="pb-g3" filter="url(#pb-s${n})">
        <ellipse cx="960" cy="120" rx="330" ry="5" transform="rotate(-15 960 120)" fill="${c[0]}" opacity=".75"/>
        <ellipse cx="880" cy="215" rx="260" ry="4" transform="rotate(-12 880 215)" fill="${c[0]}" opacity=".5"/>
      </g>`;
    const rise = `
      <g class="pb-g1" filter="url(#pb-b${n})">
        <ellipse cx="660" cy="330" rx="660" ry="125" fill="${c[1]}"/>
        <ellipse cx="600" cy="305" rx="360" ry="62" fill="${c[0]}" opacity=".85"/>
        <ellipse cx="1110" cy="30" rx="400" ry="175" fill="url(#pb-l${n})"/>
        <ellipse cx="-30" cy="90" rx="270" ry="170" fill="${c[2]}" opacity=".95"/>
        <path d="M170 -60H330L210 360H50Z" fill="${c[3]}"/>
      </g>
      <g class="pb-g2" filter="url(#pb-m${n})">
        <path d="M-60 -60H120L-10 360H-150Z" fill="${c[2]}" opacity=".75"/>
        <path d="M960 -60H1010L1110 360H1060Z" fill="#fff" opacity=".12"/>
        <path d="M1040 -60H1070L1180 360H1150Z" fill="${c[2]}" opacity=".5"/>
      </g>
      <g class="pb-g3" filter="url(#pb-s${n})">
        <ellipse cx="520" cy="285" rx="430" ry="5" transform="rotate(5 520 285)" fill="${c[0]}" opacity=".7"/>
        <ellipse cx="900" cy="240" rx="280" ry="4" transform="rotate(9 900 240)" fill="${c[0]}" opacity=".45"/>
      </g>`;
    const body = look === 2 ? rise : look === 1 ? `<g transform="translate(1200 0) scale(-1 1)">${sweep}</g>` : sweep;
    return `<svg class="pb-art" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true"><defs>
        <linearGradient id="pb-l${n}" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="${c[0]}"/><stop offset=".55" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>
        <radialGradient id="pb-v${n}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
        <filter id="pb-b${n}" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="26"/></filter>
        <filter id="pb-s${n}" x="-30%" y="-300%" width="160%" height="700%"><feGaussianBlur stdDeviation="7"/></filter>
        <filter id="pb-m${n}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="11"/></filter>
        <filter id="pb-n${n}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .09 0"/></filter></defs>
      <rect width="1200" height="300" fill="${c[3]}"/>${body}
      <rect x="250" y="-40" width="700" height="380" fill="url(#pb-v${n})"/>
      <rect width="1200" height="300" filter="url(#pb-n${n})"/></svg>`;
  };

  function banner() {
    const hero = $("section.hero");
    if (!hero) return;
    // What I sell and who I've worked for (the tools are promoted everywhere else on the site).
    // Each slide: headline, a primary button (b1 → go) and a secondary link (b2 → more; ext opens a new tab)
    const SLIDES = [
      { name: "Exclusive logos", t: "Exclusive logos, <br>each one sold only once", b1: "Shop logos", go: "browse.html?cat=logos",
        b2: "Get a custom logo", more: waLink("Hi Drafty Labs, I'd like a custom logo designed."), ext: true, c: ["#ffb347", "#ff6a00", "#b33a00", "#080402"] },
      { name: "Websites", t: "Now booking websites <br>for the new year", b1: "See packages", go: "pricing.html",
        b2: "Chat on WhatsApp", more: waLink("Hi Drafty Labs, I'd like to book a website."), ext: true, c: ["#8fd3ff", "#2f7bff", "#3b2fd0", "#02040a"] },
      { name: "My work", t: "Brands I've built, <br>from logo to website", b1: "See my work", go: "portfolio.html",
        b2: "Live websites", more: "websites.html", c: ["#ff8ad8", "#d42ac0", "#5b1fd1", "#07030a"] }];
    if (!SLIDES.length) return;
    // it lives inside the hero panel, under the headline and buttons (or after the hero if there's no panel)
    const panel = $(".hero-panel", hero);
    const sec = document.createElement(panel ? "div" : "section");
    sec.className = panel ? "pb-sec pb-hero" : "section pb-sec";
    const inner = `<div class="pb" role="region" aria-roledescription="carousel" aria-label="Featured">
        ${SLIDES.map((s, i) => `<div class="pb-slide${i ? "" : " is-on"}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${SLIDES.length}"${i ? ' aria-hidden="true"' : ""}>
          ${bannerArt(s.c, i)}
          <div class="pb-copy"><h2>${s.t}</h2>
            <div class="pb-btns"><a class="pb-try" href="${esc(s.go)}"${i ? ' tabindex="-1"' : ""}>${esc(s.b1)}</a><a class="pb-more" href="${esc(s.more)}"${s.ext ? ' target="_blank" rel="noopener"' : ""}${i ? ' tabindex="-1"' : ""}>${esc(s.b2)}</a></div></div>
        </div>`).join("")}
      </div>
      ${SLIDES.length > 1 ? `<div class="pb-tabs"><div class="pb-nav">
        <button class="pb-arrow pb-prev" type="button" aria-label="Previous slide" data-pb-step="-1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg></button>
        <div class="pb-lines" role="tablist" aria-label="Choose a slide">${SLIDES.map((s, i) => `<button type="button" role="tab" aria-label="${esc(s.name)}" aria-selected="${!i}" style="--pc:${s.c[1]}"><i class="pb-bar"><b></b></i></button>`).join("")}</div>
        <button class="pb-arrow pb-next" type="button" aria-label="Next slide" data-pb-step="1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg></button></div></div>` : ""}`;
    sec.innerHTML = panel ? inner : `<div class="wrap">${inner}</div>`;
    if (panel) panel.append(sec); else hero.after(sec);
    const slides = $$(".pb-slide", sec), dots = $$(".pb-tabs [role=tab]", sec), box = $(".pb", sec);
    let at = 0;
    const show = i => {
      at = (i + slides.length) % slides.length;
      slides.forEach((el, k) => {
        el.classList.toggle("is-on", k === at);
        el.setAttribute("aria-hidden", k !== at);
        $$("a", el).forEach(a => a.tabIndex = k === at ? 0 : -1);
      });
      // restart the active tab's progress line; when it fills, the next slide comes in
      dots.forEach((d, k) => { d.setAttribute("aria-selected", k === at); const b = $("b", d); b.style.animation = "none"; void b.offsetWidth; b.style.animation = ""; });
    };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // hovering, focusing or touching pauses the line (and so the slides) right where it is
    const hold = on => sec.classList.toggle("is-held", on);
    dots.forEach((d, k) => {
      d.addEventListener("click", () => show(k));
      $("b", d).addEventListener("animationend", () => { if (k === at && !still) show(at + 1); });
    });
    sec.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") hold(true); });
    sec.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") hold(false); });
    $$("[data-pb-step]", sec).forEach(b => b.addEventListener("click", () => show(at + +b.dataset.pbStep)));
    sec.addEventListener("focusin", () => hold(true));
    sec.addEventListener("focusout", e => { if (!sec.contains(e.relatedTarget)) hold(false); });
    // swipe on touch screens
    let x0 = null;
    box.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; hold(true); }, { passive: true });
    box.addEventListener("touchend", e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1)); x0 = null; hold(false); });
    $$(".pb-more", sec).forEach(a => a.addEventListener("click", e => { const t = $(a.getAttribute("href")); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" }); } }));
  }

  /* ---------- Quick view ---------- */
  // Clicking any file card opens the file in a large pop-up instead of a new page.
  // The address bar still changes to the file's own link, so sharing, refreshing and Back all work.
  function quickView() {
    const qv = document.createElement("div");
    qv.className = "qv"; qv.hidden = true;
    qv.innerHTML = `
      <div class="qv-backdrop" data-qv-close></div>
      <div class="qv-panel" role="dialog" aria-modal="true" aria-label="File preview" tabindex="-1">
        <div class="qv-bar" data-qv-drag>
          <span class="qv-grab" aria-hidden="true"></span>
          <span class="qv-pos" data-qv-pos></span>
          <div class="qv-tools">
            <button class="qv-btn" type="button" data-qv-step="-1" aria-label="Previous file">${icon("arrow-left")}</button>
            <button class="qv-btn" type="button" data-qv-step="1" aria-label="Next file">${icon("arrow-right")}</button>
            <a class="qv-btn" href="browse.html" data-qv-full aria-label="Open full page">${icon("external-link")}</a>
            <button class="qv-btn is-dark" type="button" data-qv-close aria-label="Close">${icon("close")}</button>
          </div>
        </div>
        <div class="qv-body" data-qv-body></div>
      </div>`;
    document.body.appendChild(qv);
    const panel = $(".qv-panel", qv), body = $("[data-qv-body]", qv);
    let cur = null, list = [], returnTo = null;
    const idOf = a => {
      try {
        const u = new URL(a.href, location.href);
        return /\/item\.html$/.test(u.pathname) && u.origin === location.origin ? u.searchParams.get("id") : null;
      } catch (e) { return null; }
    };
    const pageIds = () => $$('a[href*="item.html?id="]').filter(a => !a.closest(".qv, .search-box")).map(idOf)
      .filter((id, i, a) => id && a.indexOf(id) === i && items.some(x => x.id === id));
    const show = (id, how) => {
      const it = items.find(i => i.id === id); if (!it) return;
      cur = id;
      if (!list.includes(id)) list = pageIds();
      // underneath: more files of the same kind (logos with logos, mockups with mockups), newest first
      const kind = catOf(it.category), more = items.filter(x => x !== it && x.category === it.category)
        .sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 8);
      body.innerHTML = `<div class="item is-qv">${itemBody(it)}</div>` + (more.length ? `
        <section class="qv-more">
          <div class="qv-more-h"><h3>More ${esc((kind ? kind.name : it.category).toLowerCase())}</h3>
          <a class="link-arrow" href="browse.html?cat=${kind ? kind.slug : ""}">See all ${icon("arrow-right")}</a></div>
          <div class="grid is-related">${more.map(card).join("")}</div>
        </section>` : "");
      bindItem(body, it);
      reveal(body);
      const n = list.indexOf(id);
      $("[data-qv-pos]", qv).innerHTML = n > -1 && list.length > 1 ? `<b>${String(n + 1).padStart(2, "0")}</b> / ${String(list.length).padStart(2, "0")}` : `<b>${it.num}</b>`;
      $$("[data-qv-step]", qv).forEach(b => { b.disabled = list.length < 2; });
      $("[data-qv-full]", qv).href = itemUrl(it);
      if (how === "push") history.pushState({ qv: id }, "", itemUrl(it));
      if (how === "replace") history.replaceState({ qv: id }, "", itemUrl(it));
      if (qv.hidden) {
        returnTo = document.activeElement;
        document.documentElement.style.setProperty("--qv-origin", (scrollY + innerHeight / 2) + "px");
        document.documentElement.style.setProperty("--qv-pull", 0);
        // keep the page from shifting when the scrollbar disappears under the lock
        document.documentElement.style.paddingRight = (innerWidth - document.documentElement.clientWidth) + "px";
        qv.hidden = false; document.documentElement.classList.add("qv-lock");
        requestAnimationFrame(() => qv.classList.add("is-open"));
        settleSoon();
      }
      body.scrollTop = 0; panel.focus({ preventScroll: true });
    };
    // Once the sheet has opened, hide the page behind it under a plain dim: redrawing the whole page behind
    // the sheet on every scroll frame was what made scrolling inside the quick view stutter.
    let settleT = 0;
    const settleSoon = (ms = 520) => { clearTimeout(settleT); settleT = setTimeout(() => { if (cur && !drag) document.documentElement.classList.add("qv-settled"); }, ms); };
    const unsettle = () => { clearTimeout(settleT); document.documentElement.classList.remove("qv-settled"); };
    const hide = () => {
      if (!cur) return;
      unsettle();
      cur = null; list = [];
      qv.classList.remove("is-open"); document.documentElement.classList.remove("qv-lock"); document.documentElement.style.paddingRight = "";
      setTimeout(() => { if (!cur) { qv.hidden = true; panel.style.transform = panel.style.transition = ""; const bd = $(".qv-backdrop", qv); bd.style.opacity = bd.style.transition = ""; } }, 560);
      if (returnTo && returnTo.focus) returnTo.focus({ preventScroll: true });
    };
    const close = () => { if (history.state && history.state.qv) history.back(); else hide(); };
    const step = d => { if (list.length < 2) return; const n = list.indexOf(cur); show(list[(n + d + list.length) % list.length], "replace"); };
    window.DSQuickLook = id => show(id, cur ? "replace" : "push");

    document.addEventListener("click", e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest("a[href]");
      // the quick view's own "Open full page" button must leave for the real page, not reopen the quick view
      if (!a || a.target === "_blank" || a.closest(".search-box") || a.hasAttribute("data-qv-full")) return;
      const id = idOf(a);
      if (!id || !items.some(x => x.id === id)) return;
      if (!cur && pref("open") === "page") return;  // Settings > Open files in > Full page
      e.preventDefault();
      show(id, cur ? "replace" : "push");
    });
    qv.addEventListener("click", e => {
      if (e.target.closest("[data-qv-close]")) close();
      const s = e.target.closest("[data-qv-step]"); if (s) step(+s.dataset.qvStep);
    });
    document.addEventListener("keydown", e => {
      if (!cur) return;
      if (e.key === "Escape") close();
      else if (!e.target.closest("input, textarea") && (e.key === "ArrowRight" || e.key === "ArrowLeft")) step(e.key === "ArrowRight" ? 1 : -1);
    });
    addEventListener("popstate", e => { if (e.state && e.state.qv) show(e.state.qv); else hide(); });

    // Drag the sheet by its top bar: it follows the pointer 1:1, rubber-bands upward,
    // and a long pull or a quick flick down dismisses it (iOS sheet behaviour)
    const bar = $("[data-qv-drag]", qv), backdrop = $(".qv-backdrop", qv), html = document.documentElement;
    let drag = null;
    bar.addEventListener("pointerdown", e => {
      if (e.button || e.target.closest("button, a")) return;
      drag = { y0: e.clientY, last: e.clientY, lt: performance.now(), v: 0, dy: 0, on: false, id: e.pointerId };
    });
    addEventListener("pointermove", e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y0;
      if (!drag.on) {
        if (Math.abs(dy) < 4) return;
        drag.on = true; try { bar.setPointerCapture(drag.id); } catch (err) {}
        unsettle();
        panel.classList.add("is-dragging"); html.classList.add("qv-dragging");
        panel.style.transition = "none"; backdrop.style.transition = "none";
      }
      const now = performance.now();
      drag.v = .8 * ((e.clientY - drag.last) / Math.max(1, now - drag.lt)) + .2 * drag.v;
      drag.last = e.clientY; drag.lt = now; drag.dy = dy;
      const y = dy >= 0 ? dy : -Math.pow(-dy, .62); // resistance when pulled up
      const pull = Math.max(0, Math.min(1, dy / (panel.offsetHeight * .8)));
      panel.style.transform = `translateY(${y.toFixed(1)}px)`;
      backdrop.style.opacity = String(1 - pull * .9);
      html.style.setProperty("--qv-pull", pull.toFixed(3));
    });
    const endDrag = e => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const d = drag; drag = null;
      if (!d.on) return;
      panel.classList.remove("is-dragging"); html.classList.remove("qv-dragging");
      const dismiss = d.dy > panel.offsetHeight * .22 || (d.v > .4 && d.dy > 20);
      if (dismiss) {
        // carry the flick's speed: faster flicks finish quicker
        const ms = Math.round(Math.max(220, Math.min(520, (panel.offsetHeight - d.dy) / Math.max(.8, d.v * 1.4))));
        panel.style.transition = `transform ${ms}ms cubic-bezier(.2, .7, .3, 1)`; backdrop.style.transition = `opacity ${ms}ms ease`;
        html.style.setProperty("--qv-pull", 1);
        if (navigator.vibrate) navigator.vibrate(6);
        requestAnimationFrame(() => { panel.style.transform = ""; backdrop.style.opacity = ""; close(); });
      } else {
        panel.style.transition = "transform var(--dur-bouncy) var(--spring-bouncy)"; backdrop.style.transition = "";
        panel.style.transform = ""; backdrop.style.opacity = ""; html.style.setProperty("--qv-pull", 0);
        setTimeout(() => { panel.style.transition = ""; }, 600);
        settleSoon(620);
      }
    };
    addEventListener("pointerup", endDrag);
    addEventListener("pointercancel", endDrag);
  }

  /* ---------- Press feedback (iOS style) ---------- */
  // Anything tappable shrinks a touch under the finger and springs back on release.
  // Uses the Web Animations API on the `scale` property, so it never fights the
  // element's own CSS transforms, and it can be interrupted mid-motion.
  const SPRING_BOUNCY = "linear(0, 0.035, 0.125, 0.249, 0.389, 0.531, 0.665, 0.784, 0.885, 0.966, 1.026, 1.068, 1.094, 1.106, 1.108, 1.102, 1.091, 1.077, 1.062, 1.046, 1.032, 1.02, 1.01, 1.002, 0.996, 0.992, 0.989, 0.988, 0.988, 0.989, 0.991, 0.992, 0.994, 0.995, 0.997, 0.998, 1)";
  function pressFX() {
    if (!document.body.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const springOK = (() => { try { return CSS.supports("transition-timing-function", "linear(0, 1)"); } catch (e) { return false; } })();
    const SEL = [".btn", ".card", ".drop-card", ".drop-req", ".pal", ".qs-tile", ".qs-type", ".qs-look", ".qs-ico", ".qs-seg-btn", ".qs-iconbtn", ".qs-upload",
      ".pal-btn", ".pt-rows button", ".pt-swatches button", ".glass-btn", ".qv-btn", ".icon-btn", ".sel-btn", ".dd-btn",
      ".side-link", ".hsearch-go", ".fx-row", ".lx-uses button", ".chip", ".seg button", ".ps-tool", ".ps-theme button",
      ".pg-base", ".cp-drop", ".cp-recent button", ".shelves > *", ".logo", ".pg-hexes button", ".qt-dots i", ".pt-dots i"].join(",");
    const scaleOf = el => { const w = el.offsetWidth; return w > 420 ? .985 : w > 200 ? .97 : w > 64 ? .95 : .9; };
    const anim = (el, to, down) => {
      const from = parseFloat(getComputedStyle(el).scale) || 1;
      if (el._press) el._press.cancel();
      el._press = el.animate([{ scale: from }, { scale: to }], down
        ? { duration: 140, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "forwards" }
        : { duration: springOK ? 580 : 420, easing: springOK ? SPRING_BOUNCY : "cubic-bezier(.34, 1.56, .64, 1)", fill: "forwards" });
      if (!down) el._press.onfinish = () => { if (el._press) { el._press.cancel(); el._press = null; } };
    };
    document.addEventListener("pointerdown", e => {
      if (e.button) return;
      const el = e.target.closest(SEL);
      if (!el || el.disabled || el.closest("[data-qv-drag]")) return;
      anim(el, scaleOf(el), true);
      const up = () => { anim(el, 1, false); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); el.removeEventListener("pointerleave", up); };
      addEventListener("pointerup", up); addEventListener("pointercancel", up); el.addEventListener("pointerleave", up);
    }, { passive: true });
  }

  /* ---------- Colour palettes ---------- */
  // Colour maths: hex <-> rgb <-> hsl, plus readable text on any swatch
  const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgbHex = (r, g, b) => "#" + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
  const hslHex = (h, s, l) => {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return rgbHex(f(0) * 255, f(8) * 255, f(4) * 255);
  };
  const hexHsl = hex => {
    let [r, g, b] = hexRgb(hex).map(v => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h = 0, s = 0;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [(h + 360) % 360, s * 100, l * 100];
  };
  const lum = hex => hexRgb(hex).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
  const inkOn = hex => lum(hex) > .36 ? "#0f0f0f" : "#ffffff";
  const rnd = (a, b) => a + Math.random() * (b - a);

  const paletteCss = (colors, name = "palette") => `:root {\n${colors.map((c, i) => `  --${slug(name)}-${i + 1}: ${c};`).join("\n")}\n}`;

  // A clean 1600×900 PNG: tall swatches with each hex underneath
  function palettePng(colors, name) {
    const W = 1600, H = 900, pad = 64, top = 120, sw = (W - pad * 2) / colors.length, sh = 560;
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d");
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#0f0f0f"; x.font = "600 40px Inter, system-ui, sans-serif"; x.textBaseline = "alphabetic";
    x.fillText(name, pad, 84);
    x.fillStyle = "#8a8a8a"; x.font = "500 20px Inter, system-ui, sans-serif"; x.textAlign = "right";
    x.fillText("Drafty Labs", W - pad, 84); x.textAlign = "left";
    x.save(); x.beginPath(); x.roundRect(pad, top, W - pad * 2, sh, 28); x.clip();
    colors.forEach((col, i) => { x.fillStyle = col; x.fillRect(pad + i * sw, top, Math.ceil(sw), sh); });
    x.restore();
    colors.forEach((col, i) => {
      const cx = pad + i * sw;
      x.fillStyle = "#0f0f0f"; x.font = "600 26px Inter, system-ui, sans-serif";
      x.fillText(col.toUpperCase(), cx + 4, top + sh + 58);
      x.fillStyle = "#8a8a8a"; x.font = "400 18px Inter, system-ui, sans-serif";
      x.fillText("RGB " + hexRgb(col).join(" "), cx + 4, top + sh + 90);
    });
    c.toBlob(b => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b); a.download = `${slug(name)}${/palette/i.test(name) ? "" : "-palette"}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 120000);
      toast("PNG downloaded");
    });
  }

  // Harmony rules: each returns `n` colours around a base hue
  function harmony(mode, n, base) {
    const [bh, bs, bl] = base ? hexHsl(base) : [rnd(0, 360), rnd(55, 85), rnd(45, 60)];
    const ramp = i => n === 1 ? 50 : 18 + (i / (n - 1)) * 70; // dark → light
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1);
      let h, s, l;
      switch (mode) {
        case "analogous": h = bh + (t - .5) * 70; s = bs * rnd(.8, 1.05); l = ramp(i); break;
        case "mono": h = bh + rnd(-4, 4); s = Math.max(18, bs * rnd(.6, 1)); l = ramp(i); break;
        case "complement": h = i < Math.ceil(n / 2) ? bh : bh + 180; s = bs * rnd(.75, 1); l = ramp(i); break;
        case "split": h = bh + [0, 150, 210][i % 3]; s = bs * rnd(.75, 1); l = ramp(i) * .85 + 8; break;
        case "triad": h = bh + [0, 120, 240][i % 3]; s = bs * rnd(.7, 1); l = 30 + t * 50; break;
        case "pastel": h = bh + i * rnd(30, 70); s = rnd(55, 80); l = rnd(80, 90); break;
        case "earthy": h = bh % 60 + 20 + rnd(-15, 25); s = rnd(18, 45); l = 20 + t * 62; break;
        default: // smart random: neighbouring hues + one accent, smooth light/dark ramp
          h = i === n - 2 && n > 3 ? bh + 180 + rnd(-20, 20) : bh + rnd(-35, 35);
          s = rnd(45, 90); l = 14 + t * 74 + rnd(-6, 6);
      }
      out.push(hslHex(h, Math.max(0, Math.min(100, s)), Math.max(6, Math.min(96, l))));
    }
    if (base && mode !== "pastel") { // keep the exact base colour in the palette, at its closest spot
      const idx = out.reduce((best, c, i) => Math.abs(hexHsl(c)[2] - bl) < Math.abs(hexHsl(out[best])[2] - bl) ? i : best, 0);
      out[idx] = base;
    }
    return out;
  }

  /* ---------- Gradient combos (palettes.html): filter by mood, copy a hex or the CSS, download a PNG ---------- */
  function gradients() {
    const grid = $("[data-gr-grid]"), bar = $("[data-gr-filters]"), list = DS.gradients || [];
    if (!grid || !list.length) return;
    // a mesh: four soft colour clouds over a base colour (positions vary a little per gradient)
    // each gradient gets its own composition: where its four clouds sit and how far each one spreads
    const LAYOUTS = [
      [[10, 10, 60], [90, 20, 50], [60, 95, 65], [20, 70, 45]],   // corners, wide
      [[0, 50, 70], [100, 50, 70], [50, 0, 45], [50, 100, 45]],   // side to side
      [[15, 85, 75], [85, 15, 75], [50, 50, 35], [95, 90, 40]],   // diagonal sweep
      [[30, 20, 55], [75, 35, 50], [40, 80, 55], [90, 95, 40]],   // flowing S
      [[50, 110, 80], [10, 30, 45], [90, 25, 45], [50, 40, 35]],  // sunrise from below
      [[0, 0, 85], [100, 100, 85], [80, 10, 40], [20, 90, 40]],   // opposite corners
      [[25, 50, 50], [55, 45, 45], [85, 55, 50], [50, 95, 55]],   // band across
      [[70, 0, 70], [20, 35, 45], [95, 70, 50], [35, 100, 60]],   // waterfall
    ];
    const layoutOf = g => LAYOUTS[list.indexOf(g) % LAYOUTS.length];
    const spots = g => layoutOf(g).map(([x, y]) => [x, y]);
    const css = g => layoutOf(g).map(([x, y, r], i) => `radial-gradient(at ${x}% ${y}%, ${g.colors[i]} 0px, transparent ${r}%)`).join(", ") + `, ${g.base}`;
    const moods = ["All"].concat([...new Set(list.map(g => g.mood))]);
    let mood = "All";
    bar.innerHTML = moods.map(m => `<button type="button" data-gr-mood="${esc(m)}" aria-pressed="${m === mood}">${esc(m)}</button>`).join("");
    const draw = () => {
      const show = list.filter(g => mood === "All" || g.mood === mood);
      grid.innerHTML = show.map(g => `
        <article class="gr reveal" data-gr="${esc(g.name)}">
          <div class="gr-swatch" style="background:${css(g)}"><span class="gr-angle">Mesh</span></div>
          <div class="gr-body">
            <div class="gr-head"><b>${esc(g.name)}</b><span>${esc(g.mood)}</span></div>
            <div class="gr-stops">${[g.base].concat(g.colors).map(c => `<button type="button" class="gr-stop" data-gr-hex="${c}" data-tip="Copy ${c}"><i style="background:${c}"></i>${c.toUpperCase()}</button>`).join("")}</div>
            <div class="gr-actions">
              <button class="btn btn-sm" type="button" data-gr-css>Copy CSS</button>
              <button class="btn btn-sm btn-dl" type="button" data-gr-png>PNG</button>
            </div>
          </div>
        </article>`).join("");
      reveal(grid);
    };
    bar.addEventListener("click", e => {
      const b = e.target.closest("[data-gr-mood]"); if (!b) return;
      mood = b.dataset.grMood;
      $$("[data-gr-mood]", bar).forEach(x => x.setAttribute("aria-pressed", x === b));
      draw();
    });
    const copy = (text, msg) => { (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast(msg), () => toast(text)); };
    grid.addEventListener("click", e => {
      const card = e.target.closest("[data-gr]"); if (!card) return;
      const g = list.find(x => x.name === card.dataset.gr);
      const hex = e.target.closest("[data-gr-hex]");
      if (hex) return copy(hex.dataset.grHex.toUpperCase(), `Copied ${hex.dataset.grHex.toUpperCase()}`);
      if (e.target.closest("[data-gr-css]")) return copy(`background: ${css(g)};`, "CSS copied");
      if (e.target.closest("[data-gr-png]")) {
        const cv = document.createElement("canvas"); cv.width = 1600; cv.height = 1000;
        const x = cv.getContext("2d");
        x.fillStyle = g.base; x.fillRect(0, 0, 1600, 1000);
        layoutOf(g).forEach(([px, py, pr], i) => {
          const cx = px / 100 * 1600, cy = py / 100 * 1000, rad = Math.hypot(1600, 1000) * pr / 100;
          const rg = x.createRadialGradient(cx, cy, 0, cx, cy, rad);
          rg.addColorStop(0, g.colors[i]); rg.addColorStop(1, g.colors[i] + "00");
          x.fillStyle = rg; x.fillRect(0, 0, 1600, 1000);
        });
        cv.toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = g.name.toLowerCase().replace(/\s+/g, "-") + "-gradient.png"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 120000); });
      }
    });
    draw();
  }

  function palettes() {
    const pg = $("[data-pg]"), strip = $("[data-pg-strip]", pg), preview = $("[data-ps-preview]", pg);
    const mode = $("[data-pg-mode]"), count = $("[data-pg-count]"), baseIn = $("[data-pg-base]");
    const state = { colors: [], locked: [], base: "", dark: false };

    const LOCK = icon("lock");
    const UNLOCK = icon("unlock");

    // Roles: lightest = background, darkest = text, most saturated = primary, then accent, the rest surfaces
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const grade = r => r >= 7 ? "AAA" : r >= 4.5 ? "AA" : r >= 3 ? "AA Large" : "Low";
    /* A real website for a made-up studio: the palette paints the page, buttons, tag, cards and chart, so every
       new palette shows how it would actually look on a site. The one photo keeps its own shape. */
    const BARS_ = [42, 58, 50, 71, 64, 86, 78, 100];
    const ARROW_ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    const PREVIEW_HTML_ = `
      <div class="pw-nav">
        <span class="pw-logo"><i></i>Orrin</span>
        <span class="pw-links"><span>Work</span><span>Studio</span><span>Journal</span></span>
        <span class="pw-cta">Book a call</span>
      </div>
      <div class="pw-hero">
        <span class="pw-kicker"><i></i>New · Spring collection</span>
        <h3><span>Design that feels</span> <em>like home.</em></h3>
        <p>A small studio making brands, sites and spaces people want to come back to.</p>
        <div class="pw-btns"><span class="pw-b1">Start a project</span><span class="pw-b2">See our work ${ARROW_}</span></div>
      </div>
      <div class="pw-row">
        <figure class="pw-photo"><img src="assets/palette-preview/street.webp" width="720" height="540" alt="" decoding="async"><figcaption><i></i>Shot in Tokyo</figcaption></figure>
        <div class="pw-stats">
          <b>98%</b><span>Client return rate</span>
          <div class="pw-bars">${BARS_.map((h, i) => `<i style="height:${h}%"${i === BARS_.length - 1 ? ' class="is-hi"' : ""}></i>`).join("")}</div>
          <small>Projects a month</small>
        </div>
      </div>`;
    const rolesOf = colors => {
      const idx = colors.map((c, i) => i);
      const byLum = idx.slice().sort((a, b) => lum(colors[b]) - lum(colors[a]));
      const bg = byLum[0], ink = byLum[byLum.length - 1];
      const rest = idx.filter(i => i !== bg && i !== ink).sort((a, b) => hexHsl(colors[b])[1] - hexHsl(colors[a])[1]);
      const r = {}; r[bg] = "Background"; r[ink] = "Text";
      rest.forEach((i, k) => { r[i] = ["Primary", "Accent", "Surface", "Surface 2", "Surface 3"][k]; });
      return { r, bg, ink, primary: rest[0] ?? ink, accent: rest[1] ?? rest[0] ?? ink, surface: rest[2] };
    };
    preview.innerHTML = PREVIEW_HTML_;
    const paint = () => {
      const c = state.colors, ro = rolesOf(c);
      const light = c[ro.bg], dark = c[ro.ink];
      // A page needs a true light or dark ground: tint white/black with the palette when it has none
      const paper = lum(light) > .55 ? light : rgbHex(...hexRgb(light).map(v => v * .1 + 255 * .9));
      const night = lum(dark) < .06 ? dark : rgbHex(...hexRgb(dark).map(v => v * .3 + 15 * .7));
      const bg = state.dark ? night : paper, ink = state.dark ? paper : night;
      const pri = c[ro.primary], acc = c[ro.accent];
      const surf = ro.surface != null ? c[ro.surface] : rgbHex(...hexRgb(bg).map((v, k) => v * .9 + hexRgb(ink)[k] * .1));
      const v = preview.style;
      v.setProperty("--bg", bg); v.setProperty("--ink", ink); v.setProperty("--pri", pri); v.setProperty("--on-pri", inkOn(pri));
      v.setProperty("--acc", acc); v.setProperty("--on-acc", inkOn(acc)); v.setProperty("--surf", surf);
      v.setProperty("--on-surf", ratio(surf, bg) > ratio(surf, ink) ? bg : ink);
      // The italic headline words need to read on the ground: primary when it has the contrast, else accent, else ink
      v.setProperty("--head", [pri, acc].find(x => ratio(x, bg) >= 3) || ink);
      preview.classList.add("is-web");
      return ro;
    };
    const drawGen = () => {
      const ro = paint(), c = state.colors, bg = c[ro.bg];
      strip.innerHTML = c.map((col, i) => {
        const [h, s, l] = hexHsl(col), rgb = hexRgb(col);
        const vs = i === ro.bg ? c[ro.ink] : bg, r = ratio(col, vs);
        return `
          <div class="ps-row" data-i="${i}" style="--c:${col}">
            <button type="button" class="ps-chip" data-copy="${col}" aria-label="Copy ${col}"></button>
            <div class="ps-info">
              <span class="ps-role">${ro.r[i]}</span>
              <button type="button" class="ps-hex" data-copy="${col}">${col.toUpperCase()}</button>
              <span class="ps-meta">RGB ${rgb.join(" ")} · HSL ${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%</span>
            </div>
            <span class="ps-score" data-grade="${grade(r)}" data-tip="Contrast against ${i === ro.bg ? "text" : "background"}">${r.toFixed(1)} <b>${grade(r)}</b></span>
            <div class="ps-tools">
              <button type="button" class="ps-tool" data-lock="${i}" aria-pressed="${!!state.locked[i]}" aria-label="${state.locked[i] ? "Unlock" : "Lock"} colour">${state.locked[i] ? LOCK : UNLOCK}</button>
              <label class="ps-tool" aria-label="Edit colour">${icon("eyedropper")}<input type="color" value="${col}" data-edit="${i}"></label>
            </div>
          </div>`;
      }).join("");
      history.replaceState(null, "", "#" + c.map(x => x.slice(1)).join("-"));
    };
    const generate = () => {
      const n = +count.value;
      const fresh = harmony(mode.value, n, state.base || (state.locked.some(Boolean) ? state.colors[state.locked.findIndex(Boolean)] : ""));
      state.colors = fresh.map((c, i) => state.locked[i] && state.colors[i] ? state.colors[i] : c);
      state.locked.length = n;
      drawGen();
      pg.classList.remove("is-new"); void pg.offsetWidth; pg.classList.add("is-new");
    };
    const load = colors => { state.colors = colors.slice(0, 7); state.locked = []; count.value = String(Math.max(3, state.colors.length)); count.dispatchEvent(new Event("sync")); drawGen(); };

    // Start from a shared link (#ff6b35-f7931e-…) or a fresh palette
    const fromHash = location.hash.slice(1).split("-").filter(h => /^[0-9a-f]{6}$/i.test(h)).map(h => "#" + h.toLowerCase());
    if (fromHash.length >= 2) load(fromHash); else generate();

    $("[data-pg-go]", pg).addEventListener("click", generate);
    mode.addEventListener("change", generate);
    count.addEventListener("change", generate);
    baseIn.addEventListener("input", () => {
      state.base = baseIn.value;
      $("[data-pg-base-chip]", pg).style.background = state.base;
      $("[data-pg-base-txt]", pg).textContent = state.base.toUpperCase();
      pg.classList.add("has-base");
      generate();
    });
    document.addEventListener("keydown", e => {
      if (e.code !== "Space" || e.target.closest("input, textarea, select, a, [contenteditable]")) return;
      if (e.target.closest("button") && !e.target.closest("[data-pg-strip], [data-pg-go]")) return; // let other buttons work
      e.preventDefault(); generate();
    });
    pg.addEventListener("click", e => {
      const l = e.target.closest("[data-lock]");
      if (l) { const i = +l.dataset.lock; state.locked[i] = !state.locked[i]; drawGen(); return; }
    });
    pg.addEventListener("input", e => {
      const ed = e.target.closest("[data-edit]"); if (!ed) return;
      const i = +ed.dataset.edit; state.colors[i] = ed.value; state.locked[i] = true;
      const row = $(`.ps-row[data-i="${i}"]`, strip);
      row.style.setProperty("--c", ed.value); $(".ps-hex", row).textContent = ed.value.toUpperCase();
      const [h, sat, l] = hexHsl(ed.value);
      $(".ps-meta", row).textContent = `RGB ${hexRgb(ed.value).join(" ")} · HSL ${Math.round(h)} ${Math.round(sat)}% ${Math.round(l)}%`;
      paint();
    });
    pg.addEventListener("change", e => { if (e.target.closest("[data-edit]")) drawGen(); });
    $("[data-pg-hex]", pg).addEventListener("click", () => copy(state.colors.map(c => c.toUpperCase()).join(", "), "HEX codes copied"));
    $("[data-pg-css]", pg).addEventListener("click", () => copy(paletteCss(state.colors), "CSS copied"));
    $("[data-pg-link]", pg).addEventListener("click", () => copy(location.href, "Link copied"));
    $("[data-pg-png]", pg).addEventListener("click", () => palettePng(state.colors, "Drafty Labs palette"));
    $$("[data-ps-theme]", pg).forEach(b => b.addEventListener("click", () => {
      state.dark = b.dataset.psTheme === "dark";
      $$("[data-ps-theme]", pg).forEach(x => x.setAttribute("aria-pressed", x === b));
      preview.classList.toggle("is-dark", state.dark); paint();
    }));

    // Library of hand-picked palettes
    const grid = $("[data-pal-grid]"), moodSel = $("[data-pal-mood]"), q = $("[data-pal-q]");
    const PALS = DS.palettes || [];
    const moods = PALS.map(p => p.mood).filter((m, i, a) => a.indexOf(m) === i);
    moodSel.innerHTML = `<option value="">All moods</option>` + moods.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join("");
    const lib = { mood: "", q: "" };
    const drawLib = () => {
      const ql = lib.q.toLowerCase().replace(/^#/, "");
      const list = PALS.filter(p => (!lib.mood || p.mood === lib.mood) &&
        (!ql || [p.name, p.mood, p.colors.join(" ")].join(" ").toLowerCase().includes(ql)));
      $("[data-pal-count]").textContent = `${list.length} palette${list.length === 1 ? "" : "s"}`;
      grid.innerHTML = list.length ? list.map(p => {
        const i = PALS.indexOf(p), ro = rolesOf(p.colors);
        // Bar widths follow the 60-30-10 idea: background widest, then text, primary, accent, surfaces
        const W = { Background: 34, Text: 22, Primary: 18, Accent: 13 };
        const w = p.colors.map((c, k) => W[ro.r[k]] || 13 / Math.max(1, p.colors.length - 4));
        return `
          <article class="pal reveal">
            <span class="pal-num">${String(i + 1).padStart(2, "0")}</span>
            <div class="pal-name"><h3>${esc(p.name)}</h3><p>${esc(p.mood)} · ${p.colors.length} colours</p></div>
            <div class="pal-ribbon">${p.colors.map((c, k) => `<button type="button" style="--c:${c};--ink:${inkOn(c)};flex:${w[k]}" data-copy="${c}" aria-label="Copy ${c}"><span>${c.slice(1).toUpperCase()}</span></button>`).join("")}</div>
            <div class="pal-hexes">${p.colors.map(c => `<span>${c.slice(1).toUpperCase()}</span>`).join("")}</div>
            <div class="pal-actions">
              <button type="button" class="pal-btn" data-pal-open="${i}" aria-label="Edit in generator">${icon("magic")}</button>
              <button type="button" class="pal-btn" data-pal-css="${i}" aria-label="Copy CSS">${icon("copy")}</button>
              <button type="button" class="pal-btn is-dl" data-pal-png="${i}" aria-label="Download PNG">${icon("download")}</button>
            </div>
          </article>`;
      }).join("") : `<div class="empty"><h3>No palette matches that.</h3><p>Try another word, or make one with the generator above.</p></div>`;
      reveal(grid);
    };
    moodSel.addEventListener("change", () => { lib.mood = moodSel.value; drawLib(); });
    q.addEventListener("input", () => { lib.q = q.value.trim(); drawLib(); });
    grid.addEventListener("click", e => {
      const b = e.target.closest("[data-pal-open], [data-pal-css], [data-pal-png]"); if (!b) return;
      const p = PALS[+(b.dataset.palOpen || b.dataset.palCss || b.dataset.palPng)];
      if (b.dataset.palCss) copy(paletteCss(p.colors, p.name), "CSS copied");
      else if (b.dataset.palPng) palettePng(p.colors, p.name);
      else { load(p.colors); pg.scrollIntoView({ behavior: "smooth", block: "start" }); toast(`${p.name} loaded in the generator`); }
    });
    // Any [data-copy] on the page copies its hex
    document.addEventListener("click", e => { const c = e.target.closest("[data-copy]"); if (c) copy(c.dataset.copy.toUpperCase(), `${c.dataset.copy.toUpperCase()} copied`); });
    drawLib();
  }

  /* ---------- Learn ---------- */
  function canvas() {
    if (window.DSCanvas) window.DSCanvas({ $, $$, esc, icon, libIcon, DS });
  }

  function learn() {
    if (window.DSAcademy) window.DSAcademy({ $, $$, esc, icon, waLink });
    const fx = $("[data-formats]");
    if (fx) formatExplorer(fx);
  }

  /* ---------- License ---------- */
  function license() {
    const lx = $("[data-lx]");
    if (lx) licenseChecker(lx);
    const el = $("[data-license-text]");
    if (el) el.textContent = DS.site.license;
    $$("[data-wa]").forEach(a => { a.href = waLink(a.dataset.wa); a.target = "_blank"; a.rel = "noopener"; });
    $$("[data-mail]").forEach(a => { a.href = mailLink(a.dataset.mail); });
  }

  // Only one dropdown may be open at a time
  function closeDropdowns() {
    $$(".dd.is-open, .sel.is-open, .fdd.is-open").forEach(d => {
      d.classList.remove("is-open");
      const t = $("[aria-expanded]", d); if (t) t.setAttribute("aria-expanded", "false");
    });
  }

  /* ---------- Bottom sheets on phones ----------
     On a phone, a dropdown (category, sort, the download picker, filters, any select) opens as a
     sheet that rises from the bottom of the screen, the way apps do, instead of a small menu
     under its button. The menu element itself moves into the sheet while it's open, so the
     handlers already bound to it keep working; it moves back when the dropdown closes.
     Drag the sheet down, tap the backdrop or press Escape to close it. */
  const PHONE = matchMedia("(max-width: 899.98px)");
  // Pull an element down to dismiss it: the handle follows the finger, then either springs back
  // or, past a short distance or with a quick flick, calls dismiss().
  function dragToClose(panel, isHandle, dismiss) {
    let y0 = 0, t0 = 0, dy = 0, on = false, moved = false, id = null, eat = false;
    panel.addEventListener("pointerdown", e => {
      if (e.button !== 0 || !isHandle(e)) return;
      on = true; moved = false; dy = 0; y0 = e.clientY; t0 = performance.now(); id = e.pointerId;
    });
    panel.addEventListener("pointermove", e => {
      if (!on || e.pointerId !== id) return;
      dy = Math.max(0, e.clientY - y0);
      if (!moved && dy > 6) { moved = true; panel.setPointerCapture(id); panel.classList.add("is-dragging"); }
      if (moved) panel.style.setProperty("--drag", dy + "px");
    });
    const end = e => {
      if (!on || e.pointerId !== id) return;
      on = false;
      if (!moved) return;
      panel.classList.remove("is-dragging");
      const v = dy / Math.max(1, performance.now() - t0);
      panel.style.removeProperty("--drag");
      if (dy > Math.min(140, panel.offsetHeight * .3) || v > .7) dismiss();
      // a drag that started on a button isn't a tap on it
      eat = true; setTimeout(() => { eat = false; }, 80);
    };
    panel.addEventListener("click", ev => { if (eat) { eat = false; ev.stopPropagation(); ev.preventDefault(); } }, true);
    panel.addEventListener("pointerup", end);
    panel.addEventListener("pointercancel", end);
  }
  let kbd = false; // was the last input a key press (so focus should be shown)?
  addEventListener("keydown", () => { kbd = true; }, true);
  addEventListener("pointerdown", () => { kbd = false; }, true);
  const sheet = (() => {
    const host = document.createElement("div");
    host.className = "sh-host";
    host.hidden = true;
    host.innerHTML = `<div class="sh-back" data-sh-back></div>
      <div class="sh" role="dialog" aria-modal="true" aria-labelledby="sh-title" tabindex="-1">
        <div class="sh-grab"><i class="sh-grip" aria-hidden="true"></i><b class="sh-title" id="sh-title"></b></div>
        <div class="sh-body"></div>
      </div>`;
    const panel = $(".sh", host), body = $(".sh-body", host), title = $(".sh-title", host);
    let owner = null, menu = null, mark = null, timer = 0, back = null;
    const putBack = () => { clearTimeout(timer); if (mark) { mark.replaceWith(menu); mark = menu = null; } host.hidden = true; };
    const api = {
      get owner() { return owner; },
      show(w, m, label) {
        if (owner) api.hide(true);
        putBack();
        if (!host.isConnected) document.body.append(host);
        owner = w; menu = m; back = document.activeElement;
        mark = document.createComment("sheet");
        m.before(mark);
        body.append(m);
        title.textContent = label || "";
        host.classList.toggle("is-wide", m.classList.contains("f-menu"));
        host.hidden = false;
        document.documentElement.classList.add("sh-lock");
        void host.offsetWidth;
        host.classList.add("is-open");
        // keyboard users land on the chosen option; a tap just focuses the sheet (no focus ring on a tap)
        const first = kbd && $('[aria-selected="true"], [aria-pressed="true"], button:not(:disabled)', m);
        (first || panel).focus({ preventScroll: true });
      },
      hide(now) {
        if (!owner) return;
        owner = null;
        host.classList.remove("is-open");
        document.documentElement.classList.remove("sh-lock");
        if (now) putBack(); else timer = setTimeout(putBack, 320);
        if (back && back.isConnected && !now) back.focus({ preventScroll: true });
      },
      // close from the sheet itself: tell the dropdown it's closed; the watcher below hides the sheet
      dismiss() {
        const w = owner; if (!w) return;
        w.classList.remove("is-open");
        const t = $("[aria-expanded]", w); if (t) t.setAttribute("aria-expanded", "false");
        api.hide();
      }
    };
    // taps inside the sheet stay inside it, so the page's "click outside closes the menu" handlers
    // don't fire; the menu's own handlers (bound to the menu) still do
    host.addEventListener("click", e => { e.stopPropagation(); if (e.target.hasAttribute("data-sh-back")) api.dismiss(); });
    host.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); api.dismiss(); } });
    dragToClose(panel, e => !!e.target.closest(".sh-grab"), () => api.dismiss());
    return api;
  })();
  // Watch every dropdown: when one opens on a phone, show its menu in the sheet
  const SHEETABLE = ".dd, .sel, .dlx, .fdd";
  const menuOf = w => $(":scope > .dd-menu, :scope > .sel-menu, :scope > .f-menu, :scope .dlx-menu", w);
  const titleOf = (w, m) => m.getAttribute("aria-label") ||
    (w.previousElementSibling && w.previousElementSibling.dataset.label) ||
    ($("[aria-label]", w) || {}).getAttribute?.("aria-label") || "";
  new MutationObserver(list => {
    for (const r of list) {
      const w = r.target;
      if (!w.matches(SHEETABLE) || w.closest(".cx, .ps-ed, .sh-host")) continue;
      const open = w.classList.contains("is-open");
      if (open && PHONE.matches && sheet.owner !== w) { const m = menuOf(w); if (m) sheet.show(w, m, titleOf(w, m)); }
      else if (!open && sheet.owner === w) sheet.hide();
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"], subtree: true });
  PHONE.addEventListener("change", () => { if (sheet.owner) sheet.dismiss(); });

  /* ---------- Custom dropdowns for every <select class="select"> ---------- */
  // The native select stays in the page (hidden) and keeps the value, so page code
  // can keep reading select.value and listening for "change".
  function enhanceSelects(scope = document) {
    $$("select.select:not(.sel-native)", scope).forEach(sel => {
      const wrap = document.createElement("div");
      wrap.className = "sel";
      wrap.innerHTML = `
        <div class="sel-btn">
          <span class="sel-txt"><b></b></span>
          <button class="sel-toggle" type="button" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(sel.dataset.label || "Choose")}">
            ${icon("chev")}
          </button>
        </div>
        <div class="sel-menu" role="listbox"></div>`;
      sel.after(wrap);
      sel.classList.add("sel-native");
      sel.tabIndex = -1;
      const label = $(".sel-txt b", wrap), menu = $(".sel-menu", wrap), toggle = $(".sel-toggle", wrap);
      const tick = icon("check");
      // Options may carry data-shape="horizontal|vertical|square|panoramic|any" for a small outline icon
      const SHAPES = { horizontal: [18, 12], vertical: [12, 18], square: [14, 14], panoramic: [20, 9] };
      const shape = o => {
        const k = o && o.dataset.shape; if (!k) return "";
        if (k === "any") return `<svg class="sel-shape" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M12 3v18M3 12h9"/></svg>`;
        const [w, h] = SHAPES[k];
        return `<svg class="sel-shape" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><rect x="${(24 - w) / 2}" y="${(24 - h) / 2}" width="${w}" height="${h}" rx="2.5"/></svg>`;
      };
      const render = () => {
        const cur = sel.options[sel.selectedIndex];
        label.innerHTML = cur ? shape(cur) + esc(cur.text) : "";
        menu.innerHTML = Array.from(sel.options).map(o => `<button type="button" role="option" data-v="${esc(o.value)}" aria-selected="${o.value === sel.value}"><span>${shape(o)}${esc(o.text)}</span>${tick}</button>`).join("");
      };
      const setOpen = open => { wrap.classList.toggle("is-open", open); toggle.setAttribute("aria-expanded", open); };
      toggle.addEventListener("click", e => { e.stopPropagation(); render(); const open = !wrap.classList.contains("is-open"); if (open) closeDropdowns(); setOpen(open); });
      // a tap anywhere on the box opens the custom menu; it never reaches the hidden native select
      // (inside a <label>, a tap on the text would otherwise open the browser's own picker on phones)
      $(".sel-btn", wrap).addEventListener("click", e => { if (e.target.closest(".sel-toggle")) return; e.preventDefault(); e.stopPropagation(); toggle.click(); });
      wrap.addEventListener("click", e => { if (wrap.closest("label")) e.preventDefault(); });
      sel.addEventListener("mousedown", e => e.preventDefault());
      sel.addEventListener("focus", () => { sel.blur(); });
      menu.addEventListener("click", e => {
        const b = e.target.closest("[data-v]"); if (!b) return;
        sel.value = b.dataset.v;
        sel.dispatchEvent(new Event("change"));
        render(); setOpen(false);
      });
      document.addEventListener("click", e => { if (!wrap.contains(e.target)) setOpen(false); });
      document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
      sel.addEventListener("sync", render); // page code changed the value without a user pick
      render();
    });
  }

  window.DSEnhanceSelects = scope => enhanceSelects(scope);
  // any other custom dropdown (the colour filter and friends): a tap anywhere on the box opens it too
  document.addEventListener("click", e => {
    const btn = e.target.closest && e.target.closest(".sel-btn");
    if (!btn || e.target.closest(".sel-toggle")) return;
    const sel = btn.closest(".sel"); if (!sel || sel.previousElementSibling && sel.previousElementSibling.classList.contains("sel-native")) return;
    const t = $(".sel-toggle", btn); if (t) { e.preventDefault(); t.click(); }
  });

  /* ---------- Sliders: a custom track and handle that glide ---------- */
  // Each <input type="range"> gets a drawn track, fill and handle. The real input stays
  // on top (invisible) so dragging, keys and screen readers work as normal; the drawing
  // eases towards the value every frame, so the handle glides instead of jumping.
  function sliders() {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frac = el => {
      const min = el.min === "" ? 0 : +el.min, max = el.max === "" ? 100 : +el.max;
      return max > min ? Math.min(1, Math.max(0, (+el.value - min) / (max - min))) : 0;
    };
    const paint = w => w.style.setProperty("--pv", w._cur.toFixed(5));
    const moving = new Set();
    let raf = 0, last = 0;
    const tick = now => {
      const dt = Math.min(64, now - (last || now - 16)); last = now;
      const k = 1 - Math.exp(-dt / 38);   // smoothing: about 90% of the way in 90ms
      moving.forEach(w => {
        w._cur += (w._to - w._cur) * k;
        if (Math.abs(w._to - w._cur) < 0.0004) { w._cur = w._to; moving.delete(w); }
        paint(w);
      });
      raf = moving.size ? requestAnimationFrame(tick) : (last = 0);
    };
    const go = el => {
      const w = el._rng;
      if (!w) return;
      w._to = frac(el);
      if (reduce) { w._cur = w._to; paint(w); return; }
      moving.add(w);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const wrap = el => {
      if (el._rng || el.type !== "range") return;
      const w = document.createElement("span");
      w.className = "rng";
      el.before(w);
      w.append(el);
      w.insertAdjacentHTML("beforeend", '<span class="rng-track" aria-hidden="true"><span class="rng-fill"></span></span><span class="rng-thumb" aria-hidden="true"></span>');
      el._rng = w;
      w._cur = w._to = frac(el);
      paint(w);
    };
    const all = node => {
      if (node.nodeType !== 1) return;
      if (node.matches('input[type="range"]')) wrap(node);
      node.querySelectorAll('input[type="range"]').forEach(wrap);
    };
    document.addEventListener("input", e => { if (e.target._rng) go(e.target); }, true);
    document.addEventListener("change", e => { if (e.target._rng) go(e.target); }, true);
    document.addEventListener("pointerdown", e => { const w = e.target._rng; if (w) w.classList.add("is-active"); }, true);
    addEventListener("pointerup", () => $$(".rng.is-active").forEach(w => w.classList.remove("is-active")));
    addEventListener("pointercancel", () => $$(".rng.is-active").forEach(w => w.classList.remove("is-active")));
    // values set by page code (reset buttons, saved settings) glide too
    const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    if (d && d.set) Object.defineProperty(HTMLInputElement.prototype, "value", { get: d.get, set(v) { d.set.call(this, v); if (this._rng) go(this); }, configurable: true, enumerable: d.enumerable });
    new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(all))).observe(document.body, { childList: true, subtree: true });
    all(document.body);
  }

  /* ---------- QR Studio (qr.html) ---------- */
  // The studio lives in js/qr-studio.js; it gets the shared helpers from here.
  function qr() {
    if (window.QRStudio) window.QRStudio({ $, $$, esc, icon, libIcon, copy, toast, inkOn, hexRgb, lum, ICONS, pref, palettes: DS.palettes || [] });
  }

  /* ---------- Barcode Studio (barcode.html) ---------- */
  // The studio lives in js/barcode-studio.js; it gets the shared helpers from here.
  function barcode() {
    if (window.BarcodeStudio) window.BarcodeStudio({ $, $$, esc, icon, copy, toast, lum, pref });
  }

  /* ---------- Image Converter (convert.html) ---------- */
  // The tool lives in js/image-converter.js; it gets the shared helpers from here.
  function convert() {
    if (window.ImageConverter) window.ImageConverter({ $, $$, esc, toast });
  }

  /* ---------- Watermark Studio (watermark.html) ---------- */
  // The tool lives in js/watermark-studio.js; it gets the shared helpers from here.
  function watermark() {
    if (window.WatermarkStudio) window.WatermarkStudio({ $, $$, esc, toast });
  }
  /* ---------- PDF Studio (pdf.html) ---------- */
  function pdf() {
    if (window.PdfStudio) window.PdfStudio({ $, $$, esc, toast });
  }

  /* ---------- Settings (gear in the header) ---------- */
  // Each preference lives in localStorage as "ds-<name>"; leaving the default
  // removes the key. The head of every page applies theme and text size before
  // paint; the others are read where they are used through pref().
  const PREFS = {
    theme:  { key: "ds-theme",  def: "device",  opts: { light: "Light", dark: "Dark", device: "Device" } },
    accent: { key: "ds-accent", def: "blue",    opts: { blue: "Blue", violet: "Violet", green: "Green", orange: "Orange", pink: "Pink" } },
    text:   { key: "ds-text",   def: "default", opts: { default: "Default", large: "Large", larger: "Larger" } },
    open:   { key: "ds-open",   def: "quick",   opts: { quick: "Quick view", page: "Full page" } },
    format: { key: "ds-format", def: "auto",    opts: { auto: "Auto", png: "PNG", svg: "SVG", jpg: "JPG" } },
    lang:   { key: "ds-lang",   def: "auto",    opts: Object.assign({ auto: "Automatic" }, LANGS) }
  };
  const pref = name => {
    const p = PREFS[name];
    try { const v = localStorage.getItem(p.key); return v in p.opts ? v : p.def; } catch (e) { return p.def; }
  };

  function settings() {
    const root = document.documentElement;
    const meta = $('meta[name="theme-color"]');
    const paintMeta = () => meta && meta.setAttribute("content", getComputedStyle(document.body).backgroundColor);
    const paintRoot = () => {
      const t = pref("theme"), x = pref("text"), a = pref("accent");
      // Some pages (the portfolio) always stay light, whatever the setting
      if (root.hasAttribute("data-theme-lock")) root.dataset.theme = "light";
      else if (t === "device") delete root.dataset.theme; else root.dataset.theme = t;
      if (x === "default") delete root.dataset.text; else root.dataset.text = x;
      if (a === "blue") delete root.dataset.accent; else root.dataset.accent = a;
    };

    const NOTES = {
      text: { default: "The size the site was designed at", large: "A little bigger, easier to read", larger: "Biggest, for small or far-away screens" },
      open: { quick: "A big preview sheet; flip through files without leaving the page", page: "Go straight to the file's own page" },
      lang: { auto: "Matches your browser's language", en: "English (original)", fr: "French", es: "Spanish", pt: "Portuguese", ar: "Arabic · right to left", zh: "Chinese (Simplified)" },
      format: { auto: "PNG for QR codes", png: "Pixels, works everywhere", svg: "Vector, stays sharp at any size", jpg: "Smallest file, no transparency" }
    };
    const TITLES = { lang: "Language", appearance: "Appearance", text: "Text size", open: "Open files in", format: "Default download" };

    const head = (title, back) => back
      ? `<div class="set-head"><button class="set-back" type="button" data-set-back>${icon("chevron-right")}<span>Settings</span></button><b>${title}</b><span></span></div>`
      : `<div class="set-head"><span></span><b>${title}</b><button class="set-x" type="button" aria-label="Close settings" data-set-close>${icon("close")}</button></div>`;
    const row = (view, ico, label) => `
      <button class="set-row" type="button" data-set-go="${view}">
        <i class="set-ico" data-set-ico="${view}">${icon(ico)}</i><span>${label}</span><em data-set-val="${view}"></em>${icon("chevron-right")}
      </button>`;
    const list = name => `
      <div class="set-group set-list" role="radiogroup" aria-label="${TITLES[name]}">
        ${Object.entries(PREFS[name].opts).map(([v, l]) => `
          <button class="set-opt" type="button" role="radio" aria-checked="false" data-pick="${name}" data-v="${v}">
            <span><b>${l}</b><small>${NOTES[name][v]}</small></span><i class="set-check" aria-hidden="true">${icon("check")}</i>
          </button>`).join("")}
      </div>`;
    // theme: one toggle with a sliding thumb under the chosen option
    const THEME_ICO = { light: "sun", dark: "moon", device: "monitor" };
    const tile = t => `
      <button class="set-seg-btn" type="button" role="radio" aria-checked="false" data-pick="theme" data-v="${t}">${icon(THEME_ICO[t])}<b>${PREFS.theme.opts[t]}</b></button>`;
    // signature colour: a round swatch per colour, each painted in its own colour (data-accent on the swatch)
    const swatch = a => `
      <button class="set-acc-btn" type="button" role="radio" aria-checked="false" data-pick="accent" data-v="${a}"><i data-accent="${a}">${icon("check")}</i><b>${PREFS.accent.opts[a]}</b></button>`;

    const el = document.createElement("div");
    el.className = "set";
    el.id = "settings";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Settings");
    el.hidden = true;
    el.innerHTML = `
      <div class="set-view is-on" data-view="root">
        ${head("Settings")}
        <p class="set-label">Display</p>
        <div class="set-group">${row("lang", "globe", "Language")}${row("appearance", "sun", "Appearance")}${row("text", "type", "Text size")}</div>
        <p class="set-label">Files</p>
        <div class="set-group">${row("open", "eye", "Open files in")}${row("format", "download", "Default download")}</div>
        <div class="set-group set-gap">
          <button class="set-row set-danger" type="button" data-set-clear><i class="set-ico">${icon("trash")}</i><span data-clear-label>Clear my saved stuff</span></button>
        </div>
        <p class="set-note">Removes your settings, saved files, QR design and recent colours from this browser.</p>
      </div>
      <div class="set-view" data-view="appearance">
        ${head("Appearance", true)}
        <p class="set-label">Theme</p>
        <div class="set-seg" role="radiogroup" aria-label="Theme"><span class="set-seg-thumb" aria-hidden="true"></span>${Object.keys(PREFS.theme.opts).map(tile).join("")}</div>
        <p class="set-note">Device follows your system and switches on its own.</p>
        <p class="set-label set-label-gap">Colour</p>
        <div class="set-acc" role="radiogroup" aria-label="Colour">${Object.keys(PREFS.accent.opts).map(swatch).join("")}</div>
        <p class="set-note">Buttons, links and highlights across the site use this colour.</p>
      </div>
      <div class="set-view" data-view="text">
        ${head("Text size", true)}
        ${list("text")}
        <p class="set-note">Headings stay the same; body text, labels and buttons grow.</p>
      </div>
      <div class="set-view" data-view="lang">
        ${head("Language", true)}
        ${list("lang")}
      </div>
      <div class="set-view" data-view="open">
        ${head("Open files in", true)}
        ${list("open")}
      </div>
      <div class="set-view" data-view="format">
        ${head("Default download", true)}
        ${list("format")}
        <p class="set-note">Used by QR Code Studio and Barcode Studio. Palettes and design files keep their own formats.</p>
      </div>`;
    document.body.appendChild(el);

    const views = $$(".set-view", el);
    const fit = v => { el.style.height = v.offsetHeight + "px"; };
    const go = name => {
      const back = name === "root";
      views.forEach(v => {
        const on = v.dataset.view === name;
        v.classList.toggle("is-on", on);
        v.classList.toggle("is-left", !on && !back);
        v.inert = !on;
      });
      fit(views.find(v => v.dataset.view === name));
    };

    const sync = () => {
      const t = pref("theme");
      $$("[data-set-val]", el).forEach(e => {
        const name = e.dataset.setVal === "appearance" ? "theme" : e.dataset.setVal;
        e.textContent = PREFS[name].opts[pref(name)];
      });
      $('[data-set-ico="appearance"]', el).innerHTML = icon(t === "dark" ? "moon" : t === "light" ? "sun" : "monitor");
      $$("[data-pick]", el).forEach(b => b.setAttribute("aria-checked", b.dataset.v === pref(b.dataset.pick)));
    };
    const refresh = () => { paintRoot(); sync(); paintMeta(); };

    const apply = (name, v) => {
      if (pref(name) === v) return;
      const set = () => {
        try { v === PREFS[name].def ? localStorage.removeItem(PREFS[name].key) : localStorage.setItem(PREFS[name].key, v); } catch (e) {}
        refresh();
        document.dispatchEvent(new CustomEvent("ds-pref", { detail: { name, value: v } }));
        if (name === "lang") setTimeout(() => location.reload(), 180);  // the page head loads the new dictionary
      };
      // Theme changes cross-fade the whole page when the browser can
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (name === "theme" && document.startViewTransition && !calm) {
        root.classList.add("is-theming");
        document.startViewTransition(set).finished.finally(() => root.classList.remove("is-theming"));
      } else set();
      if (name === "text") requestAnimationFrame(() => fit($('[data-view="text"]', el)));
      // The QR studio's format menu follows a new default straight away
      const fmt = $('select[data-k="exp.fmt"]');
      if (name === "format" && fmt && v !== "auto" && fmt.value !== v) {
        fmt.value = v;
        fmt.dispatchEvent(new Event("change", { bubbles: true }));
        fmt.dispatchEvent(new Event("sync"));
      }
    };

    // Clear: first tap arms it, a second tap within 3 seconds wipes everything
    const clearBtn = $("[data-set-clear]", el), clearLabel = $("[data-clear-label]", el);
    const disarm = () => { clearBtn.classList.remove("is-armed"); clearLabel.textContent = "Clear my saved stuff"; };
    const clearAll = () => {
      if (!clearBtn.classList.contains("is-armed")) {
        clearBtn.classList.add("is-armed");
        clearLabel.textContent = "Tap again to clear everything";
        clearTimeout(clearBtn._t);
        clearBtn._t = setTimeout(disarm, 3000);
        return;
      }
      clearTimeout(clearBtn._t);
      try { Object.keys(localStorage).filter(k => k.startsWith("ds-")).forEach(k => localStorage.removeItem(k)); } catch (e) {}
      disarm();
      refresh();
      toast("All cleared. Starting fresh");
      setTimeout(() => location.reload(), 900);
    };

    let lastBtn = null;
    // a soft backdrop behind the centred panel; a click on it closes the panel (the pointerdown handler below)
    const scrim = document.createElement("div");
    scrim.className = "set-scrim";
    el.before(scrim);
    const open = (on, from) => {
      if (on === !el.hidden) return;
      clearTimeout(el._t);
      scrim.classList.toggle("is-open", on);
      if (on) {
        lastBtn = from || $(".set-btn");
        el.hidden = false;
        go("root");
        requestAnimationFrame(() => el.classList.add("is-open"));
        setTimeout(() => $(".set-row", el).focus({ preventScroll: true }), 60);
      } else {
        el.classList.remove("is-open");
        disarm();
        el._t = setTimeout(() => { el.hidden = true; }, 260);
        if (lastBtn && el.contains(document.activeElement)) lastBtn.focus({ preventScroll: true });
      }
      $$(".set-btn").forEach(b => b.setAttribute("aria-expanded", on));
    };
    const toRoot = () => { go("root"); $(".set-row", el).focus({ preventScroll: true }); };
    // On a phone, Settings is a bottom sheet: pull it down by its top edge to close it
    dragToClose(el, e => PHONE.matches && e.clientY - el.getBoundingClientRect().top < 64 && !e.target.closest("button"), () => open(false));

    $$("[data-open-settings]").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation();
      if (innerWidth < 900 && window.DSCloseDrawer) window.DSCloseDrawer();
      open(el.hidden, b);
    }));
    el.addEventListener("click", e => {
      const t = e.target.closest("[data-pick], [data-set-go], [data-set-back], [data-set-close], [data-set-clear]");
      if (!t) return;
      if (t.dataset.pick) apply(t.dataset.pick, t.dataset.v);
      else if (t.dataset.setGo) {
        const view = t.dataset.setGo, name = view === "appearance" ? "theme" : view;
        go(view);
        setTimeout(() => $(`[data-pick="${name}"][data-v="${pref(name)}"]`, el).focus({ preventScroll: true }), 60);
      }
      else if (t.hasAttribute("data-set-back")) toRoot();
      else if (t.hasAttribute("data-set-clear")) clearAll();
      else open(false);
    });
    // Arrow keys move through each list, like a native radio group
    el.addEventListener("keydown", e => {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      const cur = document.activeElement.closest && document.activeElement.closest("[data-pick]");
      if (!keys[e.key] || !cur) return;
      e.preventDefault();
      const all = $$(`[data-pick="${cur.dataset.pick}"]`, el), i = all.indexOf(cur);
      const next = all[(i + keys[e.key] + all.length) % all.length];
      next.focus(); apply(next.dataset.pick, next.dataset.v);
    });
    document.addEventListener("pointerdown", e => { if (!el.hidden && !el.contains(e.target) && !e.target.closest("[data-open-settings]")) open(false); });
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape" || el.hidden) return;
      const sub = views.find(v => v.classList.contains("is-on") && v.dataset.view !== "root");
      sub ? toRoot() : open(false);
    });

    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paintMeta);
    window.addEventListener("storage", e => { if (!e.key || e.key.startsWith("ds-")) refresh(); });
    refresh();
  }

  // GitHub Pages lets browsers keep a page for up to 10 minutes. If a newer
  // version is live, reload once so nobody sits on a stale page.
  function freshness() {
    const meta = $('meta[name="ds-version"]');
    if (!meta || !window.fetch || location.protocol === "file:") return;
    fetch("version.json?t=" + Date.now(), { cache: "no-store" })
      .then(r => (r.ok ? r.json() : null))
      .then(j => {
        if (!j || !j.v || !(j.v > meta.content)) return;
        const key = "ds-reloaded-" + j.v;
        try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch (e) { return; }
        location.reload();
      })
      .catch(() => {});
  }

  /* ---------- Visitor stats (GoatCounter, when DS.site.goatcounter is set) ----------
     Counts page views and a few actions — downloads, WhatsApp and email
     clicks, searches, shares, chat opens — without cookies or personal data.
     Actions show in GoatCounter as paths like "download/mato-logo.svg". */
  const statsQueue = [];
  const track = (path, title) => {
    if (!DS.site.goatcounter) return;
    const ev = { path: String(path).toLowerCase().replace(/\s+/g, "-").slice(0, 120), title: title || path, event: true };
    if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(ev); else statsQueue.push(ev);
  };
  function stats() {
    const code = DS.site.goatcounter;
    if (!code || /^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname)) return;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://gc.zgo.at/count.js";
    s.dataset.goatcounter = `https://${code}.goatcounter.com/count`;
    s.onload = () => { while (statsQueue.length) window.goatcounter.count(statsQueue.shift()); };
    document.head.appendChild(s);

    const fileOf = el => {
      const href = el.getAttribute("href") || "";
      return el.getAttribute("download") || (href.startsWith("blob:") ? "" : href.split(/[/?#]/).filter(Boolean).pop()) || "";
    };
    document.addEventListener("click", e => {
      const el = e.target.closest("a, button");
      if (!el) return;
      const href = el.getAttribute("href") || "";
      const id = document.body.dataset.id || new URLSearchParams(location.search).get("id") || "";
      if (href.includes("wa.me/")) return track("contact/whatsapp", "WhatsApp");
      if (href.startsWith("mailto:")) return track("contact/email", "Email");
      if (el.matches("[data-share]")) return track(`share/${id}`, "Share");
      if (el.matches("[data-dl-svg], [data-dl-png]")) return track(`download/icon-${location.hash.slice(1) || "icon"}.${el.matches("[data-dl-svg]") ? "svg" : "png"}`, "Icon download");
      if (el.matches("[data-qs-dl]")) return track("download/qr-code", "QR code download");
      if (el.matches("[data-bs-dl]")) return track("download/barcode", "Barcode download");
      if (el.matches("[data-ic-all], .ic-dl")) return track("download/image-converter", "Image converter download");
      if (el.matches("[data-wm-dl]")) return track("download/watermark", "Watermark download");
      if (el.matches("[data-pg-png], [data-pal-png]")) return track("download/palette-png", "Palette download");
      if (el.matches("a[download], .dlx-go, .dl-all") || href.includes("drive.google.com")) return track(`download/${fileOf(el) || id || "file"}`, "File download");
    }, true);
    const q = new URLSearchParams(location.search).get("q");
    if (q) track(`search/${q.trim()}`, "Search");
    document.addEventListener("ds-chat-open", () => track("chat/open", "Chat opened"));
  }

  /* ---------- Boot ---------- */
  const page = document.body.dataset.page;
  freshness();
  // A tab left open also checks again when you come back to it, so it picks up updates
  let lastCheck = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - lastCheck < 30000) return;
    lastCheck = Date.now();
    freshness();
  });
  stats();
  i18n();
  header(page === "browse" ? (new URLSearchParams(location.search).get("cat") || "browse") : page);
  footer();
  skeletons();
  scrollCalm();
  logoRequest();
  chrome();
  topNav();
  settings();
  ({ home, browse, item, palettes, qr, barcode, convert, watermark, pdf, learn, license, canvas }[page] || (() => {}))();
  if (page === "palettes") gradients();
  enhanceSelects();
  sliders();
  tooltips();
  colorPicker();
  quickView();
  toolSpots();
  if (page === "home") banner();
  pressFX();
  reveal();
  webPromo();
  webStrip();
  if (DS.site.chat === false) toTop();
  else if (window.DSChat) window.DSChat({ $, $$, esc, icon, libIcon, imgSrc, items, DS, itemUrl, formatsOf, fmtBadge, waLink, mailLink, FORMATS, APPS, LANG });

  /* Website pop-up: a few seconds after someone arrives, it advertises the web design studio with the package
     prices (from DS.webPackages in js/data.js): a drawn website with floating labels beside the pitch and
     prices, compact on phones. It drops in from the top and fades in like an iOS notification. It shows
     once a week at most, never on the pricing, websites or checkout
     pages, and closes with the X, "Maybe later", Esc or a click outside. ?promo forces it. */
  /* Website banner: a thin colourful strip across the very top (violet, blue, teal, slowly flowing) that
     advertises the website packages. Closes with the X and stays away for a week. Not shown on the pages
     that already sell websites, at checkout, or in the Canvas editor. Switch off with DS.site.webBanner: false. */
  function webStrip() {
    const KEY = "ds-strip-closed", WEEK = 7 * 864e5;
    if (DS.site.webBanner === false) return;
    if (/^(pricing|websites|checkout|thanks|signin|account|preview|canvas)$/.test(page)) return;
    let last = 0; try { last = +localStorage.getItem(KEY) || 0; } catch (e) {}
    if (Date.now() - last < WEEK) return;
    const packs = DS.webPackages || [];
    const from = packs.length ? packs[0].price : "";
    const el = document.createElement("div");
    el.className = "wstrip"; el.setAttribute("role", "region"); el.setAttribute("aria-label", "Websites");
    el.innerHTML = `<div class="wstrip-in"><span class="wstrip-t"><b>Need a website?</b> <span class="wstrip-long">I'll design and build it for your business, ready in weeks.</span></span>${from ? `<i class="wstrip-dot" aria-hidden="true"></i><span class="wstrip-from">From ${esc(from)}</span>` : ""}<a class="wstrip-btn" href="pricing.html">See packages ${icon("arrow-up-right")}</a></div><button class="wstrip-x" type="button" aria-label="Close">${icon("close")}</button>`;
    document.body.prepend(el);
    document.documentElement.classList.add("has-strip");
    $(".wstrip-x", el).addEventListener("click", () => {
      try { localStorage.setItem(KEY, Date.now()); } catch (e) {}
      el.classList.add("is-closing");
      document.documentElement.classList.remove("has-strip");
      setTimeout(() => el.remove(), 350);
    });
  }

  function webPromo() {
    const packs = DS.webPackages || [];
    const KEY = "ds-promo-seen", WEEK = 7 * 864e5;
    const forced = /[?&]promo\b/.test(location.search);
    if (!forced && DS.site.webPopup === false) return;
    if (!packs.length || (!forced && /^(pricing|websites|checkout|thanks|signin|account|preview)$/.test(page))) return;
    let last = 0; try { last = +localStorage.getItem(KEY) || 0; } catch (e) {}
    if (!forced && Date.now() - last < WEEK) return;
    const wa = waLink("Hi Drafty Labs, I'd like a website. Which package would suit my business?");
    const price = pk => `${pk.from ? "<small>From</small> " : ""}${esc(pk.price)}`;
    const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const open = () => {
      if (document.documentElement.classList.contains("ps-open")) return;   // never over a PDF someone is editing
      try { localStorage.setItem(KEY, Date.now()); } catch (e) {}
      const el = document.createElement("div");
      el.className = "wp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "wp-title");
      el.innerHTML = `
        <div class="wp-scrim" data-wp-close></div>
        <div class="wp-card" tabindex="-1">
          <button class="wp-x" type="button" data-wp-close aria-label="Close">${icon("close")}</button>
          <div class="wp-art" aria-hidden="true">
            <i style="--c:#ff6a4d;--x:-20%;--y:-25%"></i><i style="--c:#ff5fa2;--x:45%;--y:-10%"></i><i style="--c:#ffb547;--x:5%;--y:55%"></i><i style="--c:#b48cff;--x:60%;--y:50%"></i>
            <div class="wp-site">
              <div class="wp-site-bar"><b></b><b></b><b></b><span></span></div>
              <div class="wp-site-nav"><i class="logo"></i><i></i><i></i><i></i><i class="cta"></i></div>
              <div class="wp-site-hero"><i class="h1"></i><i class="h2"></i><i class="p"></i><i class="p s"></i><i class="btn"></i></div>
              <div class="wp-site-cards"><i></i><i></i><i></i></div>
            </div>
            <span class="wp-chip c1">${CHECK} Mobile-first</span>
            <span class="wp-chip c2">${CHECK} Found on Google</span>
            <span class="wp-chip c3">${CHECK} WhatsApp built in</span>
          </div>
          <div class="wp-body">
            <span class="wp-eyebrow">Drafty Labs Studio</span>
            <h2 id="wp-title">Your business deserves a website that <em>sells.</em></h2>
            <p class="wp-lead">Designed, built and launched for you. Fast on every phone, easy to find on Google.</p>
            <ul class="wp-plans">${packs.map(pk => `
              <li class="${pk.popular ? "is-pop" : ""}"><span><b>${esc(pk.name)}</b>${pk.popular ? '<em>Most popular</em>' : ""}</span><strong>${price(pk)}</strong></li>`).join("")}
            </ul>
            <div class="wp-actions">
              <a class="btn btn-dark btn-lg" href="${wa}" target="_blank" rel="noopener" data-wp-close><span class="wa-ic" aria-hidden="true"></span> Get my website</a>
              <a class="btn btn-lg" href="pricing.html">See what's included <span class="arr">${icon("arrow-up-right")}</span></a>
            </div>
            <button class="wp-later" type="button" data-wp-close>Maybe later</button>
          </div>
        </div>`;
      document.body.append(el);
      const prev = document.activeElement;
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("is-open")));
      const close = () => {
        el.classList.remove("is-open"); el.classList.add("is-closing");
        setTimeout(() => el.remove(), 500); document.removeEventListener("keydown", onKey);
        if (prev && prev.focus) prev.focus({ preventScroll: true });
      };
      const onKey = e => { if (e.key === "Escape") close(); };
      document.addEventListener("keydown", onKey);
      $$("[data-wp-close]", el).forEach(b => b.addEventListener("click", close));
      setTimeout(() => { const cd = $(".wp-card", el); if (cd) cd.focus({ preventScroll: true }); }, 60);
    };
    /* never over the first-visit intros: wait for them to finish, then give the page a moment */
    const busy = () => { const c = document.documentElement.classList; return c.contains("ds-intro") || c.contains("ds-intro-run") || c.contains("ds-si-on"); };
    let waited = false;
    const later = () => { if (busy()) { waited = true; setTimeout(later, 800); return; } if (waited) { waited = false; setTimeout(later, 6000); return; } open(); };
    setTimeout(forced ? open : later, forced ? 400 : 3500);
  }

  /* Back to top (in Drafty's spot while he's away): shows once you've scrolled a screen down. The ring
     around it fills as you go down the page; tap it and the page glides back up while the arrow lifts off. */
  function toTop() {
    const b = document.createElement("button");
    b.type = "button"; b.className = "totop"; b.setAttribute("aria-label", "Back to top");
    b.innerHTML = `<svg class="totop-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22"/><circle class="totop-fill" cx="24" cy="24" r="22" pathLength="100"/></svg>
      <span class="totop-arrow" aria-hidden="true"><svg class="mi" viewBox="0 -960 960 960" fill="currentColor"><path d="M579-480 285-774q-15-15-14.5-35.5T286-845q15-15 35.5-15t35.5 15l307 308q12 12 18 27t6 30q0 15-6 30t-18 27L356-115q-15 15-35 14.5T286-116q-15-15-15-35.5t15-35.5l293-293Z" transform="rotate(-90 480 -480)"/></svg></span>`;
    document.body.append(b);
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? Math.min(1, scrollY / max) : 0;
      b.style.setProperty("--p", (p * 100).toFixed(1));
      b.classList.toggle("is-on", scrollY > innerHeight * .8);
    };
    addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    addEventListener("resize", update);
    update();
    b.addEventListener("click", () => {
      b.classList.remove("is-launch"); void b.offsetWidth; b.classList.add("is-launch");
      scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      setTimeout(() => b.classList.remove("is-launch"), 900);
    });
  }
  /* ---------- App shortcuts ----------
     Ctrl/⌘ + \ folds the side menu, and ? lists every shortcut the site knows. */
  {
    const typing = () => /input|textarea|select/i.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
    let box = null;
    const keysList = () => [
      [[MOD, "K"], "Jump to a page, tool or file"],
      [["/"], "Search files"],
      [[MOD, "\\"], "Collapse or expand the side menu"],
      [MOD === "⌘" ? ["⌘", "["] : ["Alt", "←"], "Back"],
      [MOD === "⌘" ? ["⌘", "]"] : ["Alt", "→"], "Forward"],
      [["←", "→"], "Previous or next file in a preview"],
      [["Esc"], "Close a menu, sheet or preview"],
      [["?"], "Show this list"]
    ];
    window.DSKeys = () => {
      if (!box) {
        box = document.createElement("div");
        box.className = "keys"; box.hidden = true;
        box.innerHTML = `<div class="keys-back" data-keys-close></div>
          <div class="keys-card" role="dialog" aria-modal="true" aria-labelledby="keys-title" tabindex="-1">
            <div class="keys-head"><b id="keys-title">Keyboard shortcuts</b><button class="keys-x" type="button" aria-label="Close" data-keys-close>${icon("close")}</button></div>
            <dl class="keys-list">${keysList().map(([k, t]) => `<div><dt>${t}</dt><dd>${k.map(x => `<kbd>${esc(x)}</kbd>`).join("")}</dd></div>`).join("")}</dl>
          </div>`;
        document.body.append(box);
        box.addEventListener("click", e => { if (e.target.closest("[data-keys-close]")) close(); });
      }
      box.hidden = false; void box.offsetWidth; box.classList.add("is-open");
      $(".keys-card", box).focus({ preventScroll: true });
    };
    const close = () => { if (!box || box.hidden) return; box.classList.remove("is-open"); setTimeout(() => { if (!box.classList.contains("is-open")) box.hidden = true; }, 200); };
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") close();
      if ((e.ctrlKey || e.metaKey) && e.key === "\\" && !/canvas\.html/.test(location.pathname)) {
        const f = $("[data-side-fold]"); if (f && matchMedia("(min-width: 900px)").matches) { e.preventDefault(); f.click(); }
      }
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !typing() && !/canvas\.html/.test(location.pathname)) { e.preventDefault(); box && !box.hidden ? close() : window.DSKeys(); }
    });
  }

  /* ---------- Right-click (and long-press) menu on files ----------
     Right-click a file card on a computer, or press and hold it on a phone, for the things you'd
     want from an app's file grid: open it, preview it, save it, copy its link or share it. */
  {
    const SEL = "article.card, a.drop-tile";
    const idOfEl = el => {
      const sv = $("[data-save]", el); if (sv) return sv.dataset.save;
      const a = el.matches("a[href]") ? el : $("a[href]", el);
      try { const u = new URL(a.href, location.href); return u.searchParams.get("id") || (u.pathname.match(/\/d\/([^/]+)\.html$/) || [])[1] || null; } catch (e) { return null; }
    };
    const menu = document.createElement("div");
    menu.className = "cm"; menu.setAttribute("role", "menu"); menu.setAttribute("aria-label", "File");
    menu.hidden = true;
    document.body.append(menu);
    const own = document.createElement("span"); // stands in as the sheet's owner on phones
    let it = null, onPhone = false, from = null;
    const row = (act, ic, label, key = "") => `<button type="button" role="menuitem" data-cm="${act}">${icon(ic)}<span>${label}</span>${key ? `<kbd>${key}</kbd>` : ""}</button>`;
    const paint = () => {
      const on = isSaved(it.id);
      menu.innerHTML = `${onPhone ? "" : `<div class="cm-head">${esc(it.title)}</div>`}
        ${row("open", "arrow-right", "Open")}
        ${onPhone ? "" : row("tab", "external-link", "Open in a new tab")}
        ${window.DSQuickLook ? row("look", "eye", "Quick look") : ""}
        <i class="cm-sep" role="separator"></i>
        ${row("save", on ? "saved" : "bookmark", on ? "Remove from saved" : "Save")}
        ${row("copy", "link", "Copy link")}
        ${navigator.share ? row("share", "share", "Share…") : ""}`;
    };
    const hide = () => {
      if (onPhone) { if (sheet.owner === own) sheet.hide(); }
      else if (!menu.hidden) { menu.classList.remove("is-open"); menu.hidden = true; }
      it = null;
    };
    const show = (el, x, y) => {
      const id = idOfEl(el), found = id && items.find(i => i.id === id);
      if (!found) return false;
      hide();
      it = found; from = el; onPhone = PHONE.matches;
      paint();
      if (onPhone) { menu.hidden = false; sheet.show(own, menu, it.title); return true; }
      menu.hidden = false;
      const w = menu.offsetWidth, h = menu.offsetHeight;
      menu.style.left = Math.min(x, innerWidth - w - 8) + "px";
      menu.style.top = Math.min(y, innerHeight - h - 8) + "px";
      menu.classList.add("is-open");
      const first = $("button", menu); if (first) first.focus({ preventScroll: true });
      return true;
    };
    menu.addEventListener("click", e => {
      const b = e.target.closest("[data-cm]"); if (!b || !it) return;
      const cur = it, act = b.dataset.cm;
      hide();
      if (act === "open") dsGo(itemUrl(cur));
      else if (act === "tab") window.open(itemUrl(cur), "_blank", "noopener");
      else if (act === "look") window.DSQuickLook(cur.id);
      else if (act === "save") { const sv = $(`[data-save="${cur.id}"]`); if (sv) sv.click(); else { toast(toggleSaved(cur.id) ? "Saved" : "Removed from saved"); } }
      else if (act === "copy") copy(new URL(itemUrl(cur), location.href).href, "Link copied");
      else if (act === "share") navigator.share({ title: cur.title, url: new URL(itemUrl(cur), location.href).href }).catch(() => {});
    });
    menu.addEventListener("keydown", e => {
      const bs = $$("button", menu), i = bs.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); bs[(i + (e.key === "ArrowDown" ? 1 : -1) + bs.length) % bs.length].focus(); }
      if (e.key === "Escape") { e.stopPropagation(); hide(); if (from) { const a = $("a[href]", from) || from; a.focus && a.focus({ preventScroll: true }); } }
    });
    let lastShow = 0;
    document.addEventListener("contextmenu", e => {
      const el = e.target.closest && e.target.closest(SEL);
      if (!el || e.shiftKey) return; // Shift + right-click still gives the browser's own menu
      clearTimeout(t);
      if (performance.now() - lastShow < 800) { e.preventDefault(); return; } // the long-press below already opened it
      if (show(el, e.clientX, e.clientY)) e.preventDefault();
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && it && !onPhone) hide(); });
    document.addEventListener("pointerdown", e => { if (!menu.hidden && !onPhone && !menu.contains(e.target)) hide(); }, true);
    addEventListener("scroll", () => { if (!onPhone && !menu.hidden) hide(); }, { passive: true });
    addEventListener("blur", () => { if (!onPhone) hide(); });
    // Phones: press and hold (iPhones don't send a contextmenu event for this)
    let t = 0, sx = 0, sy = 0, held = false;
    document.addEventListener("touchstart", e => {
      const el = e.target.closest && e.target.closest(SEL);
      if (!el || e.touches.length > 1 || e.target.closest("[data-save]")) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; held = false;
      clearTimeout(t);
      t = setTimeout(() => {
        if (show(el, sx, sy)) { held = true; lastShow = performance.now(); if (navigator.vibrate) navigator.vibrate(8); }
      }, 480);
    }, { passive: true });
    document.addEventListener("touchmove", e => { if (Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 10) clearTimeout(t); }, { passive: true });
    document.addEventListener("touchend", () => clearTimeout(t), { passive: true });
    document.addEventListener("touchcancel", () => clearTimeout(t), { passive: true });
    // the tap that ends a long-press doesn't also open the file
    document.addEventListener("click", e => { if (held && e.target.closest && e.target.closest(SEL)) { e.preventDefault(); e.stopPropagation(); held = false; } }, true);
  }

  /* ---------- Tools: the live preview follows you down (phones and tablets) ----------
     On QR Code Studio, Barcode Studio and Watermark Studio the settings sit under the preview on
     small screens. Once the preview scrolls away, a copy of it stays pinned under the top bar and
     updates as you change things. Tap it to make it bigger; the arrow jumps back to the full one. */
  {
    const tool = $(".qs"), stage = tool && $(".qs-stage", tool), panel = tool && $(".qs-panel", tool);
    const src = stage && ($("[data-qs-preview], [data-bs-preview]", stage) || $("canvas[data-wm-canvas]", stage));
    if (src && panel) {
      const STACKED = matchMedia("(max-width: 1100px)");
      const isCanvas = src.tagName === "CANVAS";
      document.body.insertAdjacentHTML("beforeend", `<div class="qs-peek${isCanvas ? " is-photo" : ""}" hidden>
        <button class="qs-peek-view" type="button" aria-label="Make the preview bigger"></button>
        <button class="qs-peek-up" type="button" aria-label="Back to the full preview">${icon("up")}</button></div>`);
      const peek = $(".qs-peek"), view = $(".qs-peek-view", peek);
      let shot = null, timer = 0, raf = 0, stageVis = true, panelVis = false;
      if (isCanvas) { shot = document.createElement("canvas"); view.appendChild(shot); }
      const copy = () => {
        raf = 0;
        if (isCanvas) {
          const w = src.width, h = src.height; if (!w || !h) return;
          const k = Math.min(1, 1000 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k);
          if (shot.width !== W || shot.height !== H) { shot.width = W; shot.height = H; }
          shot.getContext("2d").drawImage(src, 0, 0, W, H);
        } else view.innerHTML = src.innerHTML;
      };
      const queue = () => { if (!raf && !peek.hidden) raf = requestAnimationFrame(copy); };
      if (!isCanvas) new MutationObserver(queue).observe(src, { childList: true, subtree: true, attributes: true, characterData: true });
      const bar = () => { const b = $(".topbar") || $(".tnav"); const r = b && b.getBoundingClientRect(); return r && r.bottom > 0 && getComputedStyle(b).display !== "none" ? r.bottom : 0; };
      const paint = () => {
        const on = STACKED.matches && !stageVis && panelVis;
        if (on === !peek.hidden) return;
        clearInterval(timer);
        if (on) {
          peek.style.setProperty("--peek-top", bar() + "px");
          peek.hidden = false; copy();
          if (isCanvas) timer = setInterval(copy, 250);   // a canvas can't be watched, so it's copied a few times a second
          requestAnimationFrame(() => requestAnimationFrame(() => peek.classList.add("is-in")));
        } else { peek.hidden = true; peek.classList.remove("is-in", "is-big"); }
      };
      new IntersectionObserver(([e]) => { stageVis = e.isIntersecting; paint(); }, { rootMargin: "-64px 0px 0px 0px" }).observe(src);
      new IntersectionObserver(([e]) => { panelVis = e.isIntersecting; paint(); }).observe(panel);
      STACKED.addEventListener("change", paint);
      view.addEventListener("click", () => {
        const big = peek.classList.toggle("is-big");
        view.setAttribute("aria-label", big ? "Make the preview smaller" : "Make the preview bigger");
      });
      $(".qs-peek-up", peek).addEventListener("click", () => src.scrollIntoView({ behavior: "smooth", block: "center" }));
    }
  }

  /* ---------- Free tools row: dots that follow the swipe (phones) ---------- */
  {
    const row = $(".ht-row");
    if (row) {
      const n = row.querySelectorAll(":scope > .ht").length;
      row.insertAdjacentHTML("afterend", `<div class="ht-dots" role="group" aria-label="Free tools">${Array.from({ length: n }, (_, k) =>
        `<button type="button" aria-label="Show tool ${k + 1} of ${n}"></button>`).join("")}</div>`);
      const dots = $$(".ht-dots button");
      // the row can't scroll far enough to put the last cards first, so the dots follow how far along it is
      const paint = () => {
        const max = row.scrollWidth - row.clientWidth;
        const on = max > 0 ? Math.round(Math.abs(row.scrollLeft) / max * (n - 1)) : 0;
        dots.forEach((d, k) => d.classList.toggle("is-on", k === on));
      };
      row.addEventListener("scroll", paint, { passive: true });
      addEventListener("resize", paint);
      dots.forEach((d, k) => d.addEventListener("click", () => {
        const max = row.scrollWidth - row.clientWidth;
        row.scrollTo({ left: (document.dir === "rtl" ? -1 : 1) * max * k / (n - 1), behavior: "smooth" });
      }));
      paint();
    }
  }

  /* ---------- Phone title bar ----------
     On a phone the page's big heading scrolls away under the top bar, and the bar picks up the page
     name, the way an app's large title tucks into its navigation bar. Inner pages get a Back button
     when you arrived from another page of the site. */
  {
    const bar = $(".topbar"), h1 = $("main h1");
    const kind = document.body.dataset.page;
    if (bar && kind !== "canvas") {
      const name = () => (h1 && h1.textContent.trim()) || document.title.split(" · ")[0];
      bar.insertAdjacentHTML("afterbegin", `<button class="tb-back" type="button" aria-label="Back" hidden>${icon("chevron-left")}</button>`);
      bar.insertAdjacentHTML("beforeend", `<span class="tb-title" aria-hidden="true"></span>`);
      const back = $(".tb-back", bar), title = $(".tb-title", bar);
      const nav = window.navigation;
      // Tab pages (the dock's Home, Browse and Playground) are roots, like an app's tabs: no Back.
      // Every other page always has one: it steps back through the visit when there is one,
      // and otherwise goes up to the page above it (a file to its category, everything else to Home).
      const root = ["home", "browse", "canvas"].includes(kind);
      const hasHistory = () => (nav && "canGoBack" in nav ? nav.canGoBack : history.length > 1 && sameSiteReferrer());
      const parent = () => {
        const up = [...document.querySelectorAll(".crumbs a[href]")].pop();
        return up ? up.href : new URL("index.html", document.baseURI).href;
      };
      back.hidden = root;
      bar.classList.toggle("has-back", !root);
      back.addEventListener("click", () => { if (hasHistory()) history.back(); else dsGo(parent()); });
      if (h1 && kind !== "home") {
        new IntersectionObserver(([en]) => {
          const off = !en.isIntersecting && en.boundingClientRect.top < 0;
          if (off) title.textContent = name();
          bar.classList.toggle("is-titled", off);
        }, { rootMargin: "-56px 0px 0px 0px" }).observe(h1);
      }
    }
  }
})();

/* ---------- Loader while the next page loads: shown only if leaving takes longer than a moment ---------- */
(function () {
  let el = null, timer = 0, safety = 0;
  const hide = () => { clearTimeout(timer); clearTimeout(safety); if (el) el.classList.remove("is-on"); };
  const show = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!el) { el = document.createElement("div"); el.className = "ds-navload"; el.setAttribute("aria-hidden", "true"); document.body.appendChild(el); }
      el.classList.add("is-on");
      safety = setTimeout(hide, 10000);   /* never leave it stuck if the browser didn't move on */
    }, 160);
  };
  const isPage = (u) => {
    if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return false;
    if (u.pathname === location.pathname && u.search === location.search) return false;   /* same page or just a #section */
    const last = u.pathname.split("/").pop();
    return !last || /\.html?$/i.test(last) || !/\./.test(last);
  };
  addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self")) return;
    let u; try { u = new URL(a.href, location.href); } catch (_) { return; }
    if (isPage(u)) show();
  });
  addEventListener("submit", (e) => {
    const f = e.target;
    if (e.defaultPrevented || !f || (f.target && f.target !== "_self")) return;
    let u; try { u = new URL(f.action || location.href, location.href); } catch (_) { return; }
    if (isPage(u) || u.pathname !== location.pathname) show();
  });
  window.dsGo = (href) => { show(); location.href = href; };
  addEventListener("pageshow", hide);
  addEventListener("pagehide", () => clearTimeout(timer));
})();

/* ---------- Logo intro, first visit only: the tile wave loader melts into the mark, the name appears,
   and the logo lands exactly on the header logo. Tap or any key skips it. ---------- */
(function () {
  const root = document.documentElement;
  if (!root.classList.contains("ds-intro")) return;
  try { localStorage.setItem("ds-intro", "1"); } catch (_) {}
  const NS = "http://www.w3.org/2000/svg";
  const P = {
    tl: "M486.9,62.5c0,145.52,0,241.12-17.09,303.96v.06c-7.87,28.78-19.26,50.68-35.94,67.36-16.68,16.68-38.58,28.07-67.36,35.94-62.84,17.09-158.44,17.09-304.02,17.09,0-10.92.41-21.79,1.23-32.53C79.53,245.96,245.96,79.53,454.37,63.73c10.75-.82,21.61-1.23,32.53-1.23Z",
    tr: "M937.5,486.9c-145.58,0-241.18,0-304.02-17.09-28.77-7.87-50.68-19.26-67.36-35.94-16.68-16.68-28.13-38.64-35.94-67.42v-.06c-17.09-62.84-17.09-158.44-17.09-303.9,10.92,0,21.79.41,32.53,1.23,208.41,15.8,374.84,182.22,390.64,390.64.82,10.75,1.23,21.61,1.23,32.53Z",
    br: "M937.5,513.1c0,10.92-.41,21.79-1.23,32.53-15.8,208.41-182.22,374.84-390.64,390.64-10.75.82-21.61,1.23-32.53,1.23,0-145.52,0-241.12,17.09-303.96,7.81-28.78,19.26-50.74,35.94-67.42,16.68-16.68,38.58-28.07,67.36-35.94,62.84-17.09,158.44-17.09,304.02-17.09Z",
    bl: "M486.9,937.5c-10.92,0-21.79-.41-32.53-1.23-208.41-15.8-374.84-182.22-390.64-390.64-.82-10.75-1.23-21.61-1.23-32.53,145.58,0,241.18,0,304.02,17.09,28.77,7.87,50.68,19.26,67.36,35.94,16.68,16.68,28.07,38.58,35.94,67.36v.06c17.09,62.84,17.09,158.44,17.09,303.96Z"
  };
  const WM = "M361.74,452.72v74.77h26.37c22.28,0,35.39-13.89,35.39-37.51s-13.16-37.25-35.39-37.25h-26.37ZM373.35,462.72h13.68c15.8,0,24.61,9.74,24.61,27.36s-8.76,27.36-24.61,27.36h-13.68v-54.71ZM433.18,527.49h11.19v-32.64c0-7.72,4.46-12.54,11.66-12.54,2.18,0,4.15.26,5.03.62v-10.41c-.83-.15-2.23-.41-3.84-.41-6.42,0-11.29,3.78-13.11,10.15h-.26v-9.28h-10.67v54.51ZM482.81,528.42c7.15,0,14.04-3.84,17.2-9.9h.26v8.96h10.73v-37.56c0-10.93-8.45-17.93-21.66-17.93s-21.87,7.25-22.49,17.1h10.57c.98-4.87,5.03-7.98,11.5-7.98,6.84,0,10.93,3.63,10.93,9.69v4.2l-14.92.88c-12.95.73-20.26,6.58-20.26,16.11s7.46,16.42,18.13,16.42ZM485.92,519.56c-6.01,0-9.95-3.11-9.95-7.88s3.78-7.61,10.47-8.08l13.42-.83v4.3c0,7.1-6.11,12.49-13.94,12.49ZM525.07,527.49h11.24v-45.65h10.88v-8.76h-11.04v-5.13c0-4.82,2.28-7.25,7.15-7.25,1.5,0,3.01.1,4.09.31v-8.29c-1.45-.26-3.99-.52-6.27-.52-11.09,0-16.06,4.97-16.06,15.54v5.34h-7.51v8.76h7.51v45.65ZM559.26,460.08v12.9h-7.93v8.86h7.93v31.3c0,10.52,4.3,14.72,15.34,14.72,2.49,0,4.97-.21,6.22-.52v-8.86c-.73.16-2.54.26-3.68.26-4.56,0-6.63-2.12-6.63-6.84v-30.05h10.36v-8.86h-10.36v-12.9h-11.24ZM595.42,547.8c11.35,0,16.68-4.25,21.35-17.46l20.47-57.36h-11.81l-13.83,44.35h-.16l-13.83-44.35h-12.13l19.69,54.56c0,.05-.98,3.26-.98,3.37-1.71,5.6-4.46,7.77-9.69,7.77-.93,0-2.8,0-3.63-.21v9.07c.83.15,3.68.26,4.56.26ZM691.52,517.44h-34.82v-64.72h-11.61v74.77h46.42v-10.05ZM716.07,528.42c7.15,0,14.04-3.84,17.2-9.9h.26v8.96h10.72v-37.56c0-10.93-8.44-17.93-21.66-17.93s-21.86,7.25-22.49,17.1h10.57c.99-4.87,5.02-7.98,11.5-7.98,6.84,0,10.93,3.63,10.93,9.69v4.2l-14.92.88c-12.95.73-20.26,6.58-20.26,16.11s7.46,16.42,18.13,16.42ZM719.18,519.56c-6.01,0-9.95-3.11-9.95-7.88s3.78-7.61,10.47-8.08l13.42-.83v4.3c0,7.1-6.12,12.49-13.94,12.49ZM784.09,528.42c13.83,0,22.75-10.88,22.75-28.19s-8.96-28.13-22.69-28.13c-7.72,0-13.94,3.83-17.2,10.15h-.26v-29.53h-11.19v74.77h10.88v-9.28h.21c3.37,6.32,9.53,10.21,17.51,10.21ZM781.08,481.53c8.81,0,14.25,7.25,14.25,18.7s-5.44,18.7-14.25,18.7-14.46-7.36-14.46-18.7,5.96-18.7,14.46-18.7ZM814.54,488.42c0,7.62,4.97,12.75,14.82,15.13l9.74,2.38c5.7,1.45,7.77,3.37,7.77,6.84,0,4.4-4.15,7.2-10.88,7.2s-10.88-2.9-11.76-8.13h-11.09c.88,10,9.43,16.68,22.33,16.68s22.64-6.84,22.64-16.79c0-8.03-4.15-12.18-15.13-14.82l-9.17-2.12c-5.65-1.4-8.34-3.68-8.34-7.05,0-4.3,4.04-7.25,10.1-7.25s10.26,3.06,10.78,7.98h10.52c-.36-9.69-8.86-16.47-20.98-16.47-12.75,0-21.35,6.68-21.35,16.42Z";
  const th = root.getAttribute("data-theme"), dark = th === "dark" || (th !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  const INK = dark ? "#f4f3ef" : "#141414";
  const AC = (getComputedStyle(root).getPropertyValue("--ac") || "#1b82f0").trim();
  const el = (tag, a, p) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (p) p.appendChild(n); return n; };

  /* the header logo it lands on: the full lockup that is actually on screen */
  const target = [...document.querySelectorAll(".logo img")].map(i => ({ i, r: i.getBoundingClientRect() }))
    .find(o => o.r.width > 40 && o.r.height > 10 && o.r.left >= 0 && o.r.right <= innerWidth && o.r.top >= 0 && o.r.top < innerHeight && getComputedStyle(o.i).display !== "none" && /logo-mono(-dark)?\.svg/.test(o.i.src));
  const R = target ? target.r : { left: innerWidth / 2 - 60, top: innerHeight / 2 - 14, width: 120, height: 28 };

  const stage = document.createElement("div"); stage.className = "ds-intro-stage"; stage.setAttribute("aria-hidden", "true");
  const svg = el("svg", { viewBox: "141.38 416 717.23 168", class: "ds-intro-logo" }, stage);
  Object.assign(svg.style, { left: R.left + "px", top: R.top + "px", width: R.width + "px", height: R.height + "px" });
  const cp = el("clipPath", { id: "ds-intro-wipe" }, el("defs", {}, svg)), wipe = el("rect", { x: 330, y: 400, width: 0, height: 200 }, cp);
  const mark = el("g", { transform: "translate(129.97 404.83) scale(.19057)" }, svg), inner = el("g", {}, mark);
  el("path", { d: WM, transform: "translate(0 9.9)", fill: INK, "clip-path": "url(#ds-intro-wipe)" }, svg);
  document.body.appendChild(stage);
  root.classList.add("ds-intro-run"); root.classList.remove("ds-intro");

  /* geometry, in screen pixels */
  const SC = R.width / 717.23, MS = .19057, MARK = 875 * MS * SC;
  const MC = [(129.97 + 500 * MS - 141.38) * SC, (404.83 + 500 * MS - 416) * SC];
  const cx = innerWidth / 2, cy = innerHeight / 2;
  const bigS = 118 / MARK, big = { x: cx - MC[0] * bigS - R.left, y: cy - MC[1] * bigS - R.top, s: bigS };
  const lw = Math.min(innerWidth * .68, innerWidth < 900 ? 262 : 320), lockS = lw / R.width;
  const lock = { x: cx - R.width / 2 * lockS - R.left, y: cy - R.height / 2 * lockS - R.top, s: lockS };
  const home = { x: 0, y: 0, s: 1 };
  const place = (a, b, t) => { const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, s = a.s + (b.s - a.s) * t; svg.style.transform = `translate(${x}px, ${y}px) scale(${s})`; };
  place(big, big, 0);

  /* tiles: the loader's 3 x 3 squircles, laid out in the mark's own space */
  const sq = (x, y, h) => { let d = ""; for (let i = 0; i < 96; i++) { const a = Math.PI * i / 48, c = Math.cos(a), s = Math.sin(a); d += (i ? "L" : "M") + (x + h * Math.sign(c) * Math.abs(c) ** (2 / 4.2)).toFixed(1) + " " + (y + h * Math.sign(s) * Math.abs(s) ** (2 / 4.2)).toFixed(1); } return d + "Z"; };
  const corner = { "0,0": "tl", "0,2": "tr", "2,2": "br", "2,0": "bl" }, H = 112, G = 306, tiles = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const x = 500 + (c - 1) * G, y = 500 + (r - 1) * G; tiles.push({ r, c, x, y, k: corner[r + "," + c], el: el("path", { d: sq(x, y, H), fill: INK, "fill-opacity": .14 }, inner) }); }
  const sample = (p, n) => { const L = p.getTotalLength(); return Array.from({ length: n }, (_, i) => { const q = p.getPointAtLength(L * i / n); return [q.x, q.y]; }); };
  const probe = el("path", { fill: "none" }, inner);
  tiles.forEach(o => {
    if (!o.k) return;
    probe.setAttribute("d", sq(o.x, o.y, H)); o.a = sample(probe, 140);
    probe.setAttribute("d", P[o.k]); const b = sample(probe, 140);
    let best = [Infinity, b];
    for (const arr of [b, b.slice().reverse()]) for (let s = 0; s < 140; s += 2) { let e = 0; for (let i = 0; i < 140; i += 4) { const p = arr[(i + s) % 140]; e += (p[0] - o.a[i][0]) ** 2 + (p[1] - o.a[i][1]) ** 2; } if (e < best[0]) best = [e, arr.slice(s).concat(arr.slice(0, s))]; }
    o.b = best[1];
  });
  probe.remove();

  /* a tiny timeline: [start, duration, easing, update(t)] */
  const E = {
    lin: t => t, in2: t => t * t, in3: t => t * t * t, out3: t => 1 - (1 - t) ** 3, out2: t => 1 - (1 - t) ** 2,
    expoIO: t => t === 0 || t === 1 ? t : t < .5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2,
    back: t => { const c = 2, c3 = c + 1; return 1 + c3 * (t - 1) ** 3 + c * (t - 1) ** 2; },
    elastic: t => t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - .75) * (2 * Math.PI) / 4.5) + 1
  };
  const mix = (a, b, t) => { const h = s => [1, 3, 5].map(i => parseInt(s.length === 4 ? s[(i + 1) / 2].repeat(2) : s.slice(i, i + 2), 16)); const A = h(a), B = h(b); return "rgb(" + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",") + ")"; };
  const T = [];
  const at = (s, d, e, f) => T.push({ s, d, e: E[e], f });
  const tx = (o, sx, sy, dx, dy) => o.el.setAttribute("transform", `translate(${o.x + (dx || 0)} ${o.y + (dy || 0)}) scale(${sx} ${sy}) translate(${-o.x} ${-o.y})`);
  tiles.forEach(o => {
    const s0 = .2 + (o.r + o.c) * .11;
    at(s0, .2, "in2", t => tx(o, 1 - .97 * t, 1));
    at(s0 + .2, .28, "back", t => { o.el.setAttribute("fill-opacity", 1); tx(o, .03 + .97 * t, 1); });
  });
  const mt = 1.35;
  tiles.forEach(o => {
    if (o.k) {
      at(mt, .85, "expoIO", t => { o.el.removeAttribute("transform"); o.el.setAttribute("d", "M" + o.a.map((p, i) => (p[0] + (o.b[i][0] - p[0]) * t).toFixed(1) + " " + (p[1] + (o.b[i][1] - p[1]) * t).toFixed(1)).join("L") + "Z"); if (t === 1) o.el.setAttribute("d", P[o.k]); });
      if (o.k === "tr") at(mt + .2, .5, "lin", t => o.el.setAttribute("fill", mix(INK, AC.length === 7 || AC.length === 4 ? AC : "#1b82f0", t)));
    } else at(mt, .55, "in3", t => tx(o, 1 - t, 1 - t, (500 - o.x) * t, (500 - o.y) * t));
  });
  const pulse = s => inner.setAttribute("transform", `translate(500 500) scale(${s}) translate(-500 -500)`);
  at(mt + .8, .18, "out2", t => pulse(1 + .07 * t));
  at(mt + .98, .6, "elastic", t => pulse(1.07 - .07 * t));
  const L0 = mt + 1.55, tr = tiles.find(o => o.k === "tr");
  at(L0, .75, "expoIO", t => place(big, lock, t));
  at(L0 + .25, .8, "out3", t => wipe.setAttribute("width", 560 * t));
  /* a glass lens rolls across the name as it writes itself, bending and splitting it into colour */
  at(L0 + .3, .01, "lin", () => { if (window.dsLens) dsLens.sweep({ from: -.35, to: 1.35, ms: 1700, y: cy / innerHeight, ease: t => t < .5 ? .5 * (1 - Math.cos(Math.PI * t)) : .5 * (1 - Math.cos(Math.PI * t)) }); });
  at(L0 + 1.25, .9, "expoIO", t => place(lock, home, t));
  let landed = false; const land = () => { if (!landed) { landed = true; dispatchEvent(new Event("ds:intro-land")); } };
  at(L0 + 1.2, .01, "lin", land);
  at(L0 + 1.5, .5, "lin", t => tr.el.setAttribute("fill", mix(AC.length === 7 || AC.length === 4 ? AC : "#1b82f0", INK, t)));
  at(L0 + 1.55, .55, "out2", t => { stage.style.backgroundColor = `color-mix(in srgb, var(--bg) ${100 - t * 100}%, transparent)`; });
  const END = L0 + 2.25;

  let t0 = 0, raf = 0, done = false;
  const finish = () => {
    if (done) return; done = true; cancelAnimationFrame(raf);
    land();
    stage.classList.add("is-out"); root.classList.remove("ds-intro-run");
    setTimeout(() => stage.remove(), 320);
    removeEventListener("pointerdown", finish, true); removeEventListener("keydown", finish, true);
  };
  const tick = now => {
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    for (const k of T) { if (t < k.s) continue; const p = Math.min(1, (t - k.s) / k.d); if (k.p === 1) continue; k.f(k.e(p)); k.p = p; }
    if (t >= END) { svg.style.transform = "none"; finish(); return; }
    raf = requestAnimationFrame(tick);
  };
  addEventListener("pointerdown", finish, true); addEventListener("keydown", finish, true);
  raf = requestAnimationFrame(tick);
})();

/* ---------- Full-width buttons: the arrow badge tucks into the button's end padding (a negative margin),
   which is right for a pill that hugs its label but pushes the label and arrow off centre once the
   button is stretched to the row (phones). Stretched buttons drop the tuck so the pair sits dead centre. */
(() => {
  const free = btn => {
    const cs = getComputedStyle(btn); const r = btn.getBoundingClientRect();
    let used = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    let n = 0;
    for (const ch of btn.childNodes) {
      if (ch.nodeType === 3) { if (!ch.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(ch); used += rg.getBoundingClientRect().width; n++; }
      else if (ch.nodeType === 1) { const s = getComputedStyle(ch); if (s.display === "none" || s.position === "absolute" || s.position === "fixed") continue; used += ch.getBoundingClientRect().width + parseFloat(s.marginLeft) + parseFloat(s.marginRight); n++; }
    }
    used += Math.max(0, n - 1) * (parseFloat(cs.columnGap) || 0);
    return r.width - used;
  };
  const check = btn => { btn.classList.remove("is-wide"); if (btn.offsetWidth && free(btn) > 2) btn.classList.add("is-wide"); };
  const ro = "ResizeObserver" in window ? new ResizeObserver(es => es.forEach(e => check(e.target))) : null;
  const seen = new WeakSet();
  const scan = () => document.querySelectorAll(".btn > .arr").forEach(a => { const b = a.parentElement; if (seen.has(b)) return; seen.add(b); check(b); if (ro) ro.observe(b); });
  const go = () => { scan(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => document.querySelectorAll(".btn > .arr").forEach(a => check(a.parentElement))); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go); else go();
  let q = 0; new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; scan(); }); }).observe(document.documentElement, { childList: true, subtree: true });
})();

/* ---------- Site intro, first visit only: plays below the header right after the logo intro lands.
   Five scenes (mockups, logos, tools, Playground, websites), each with a moving picture, a word,
   a line of what it is and a few facts. Skip button or Escape ends it. ?intro on any URL replays both intros. ---------- */
(function () {
  const root = document.documentElement;
  try {
    if (/[?&]intro\b/.test(location.search)) {
      localStorage.removeItem("ds-intro"); localStorage.removeItem("ds-si");
      location.replace(location.pathname + location.search.replace(/[?&]intro\b(=[^&]*)?/, "").replace(/^&/, "?") + location.hash); return;
    }
  } catch (_) {}
  if (!root.classList.contains("ds-intro") && !root.classList.contains("ds-intro-run")) return;
  try { if (localStorage.getItem("ds-si")) return; localStorage.setItem("ds-si", "1"); } catch (_) { return; }
  const base = (document.querySelector('script[src*="js/site.js"]') || {}).src || location.href;
  const url = p => new URL("../" + p, base).href;
  const pv = id => url("previews/sm/" + id + ".webp");
  const T = window.DS_TOOLS || { tile: {}, icon: {} };
  const tile = (id, name) => { const c = T.tile[id] || ["#999", "#666"]; return `<div class="si-tool"><span style="--t1:${c[0]};--t2:${c[1]}"><svg viewBox="0 -960 960 960" fill="currentColor"><path d="${T.icon[id] || ""}"/></svg></span><b>${name}</b></div>`; };
  const desk = matchMedia("(min-width: 900px)").matches;

  const SC = [
    { w: "Mockups.", s: "Photoshop mockups with smart objects. Drop your design in and download.", c: ["Free", "Commercial use", "No sign-up"], g: ["#ff9a6b", "#ff4f7b"],
      h: `<div class="si-fan">${["magazine-cover-mockup", "business-card-mockup", "hoodie-mockup", "iphone-15-pro-max-mockup", "logo-sign-mockup"].map((id, i) => `<i style="--i:${i};--a:${Math.abs(i - 2) * 7}%"><img src="${pv(id)}" alt=""></i>`).join("")}</div>
          <div class="si-file"><em>PSD</em>hoodie-mockup.psd</div><div class="si-tag">Smart object</div>` },
    { w: "Logos.", s: "Original logos, ready to make yours. Every file you need, in any size.", c: ["AI", "EPS", "SVG", "PDF", "PNG"], g: ["#8d7bff", "#3fd0ff"],
      h: `<div class="si-logos">${["luma-logo", "wiltz-logo", "kaven-logo", "mato-logo"].map((id, i) => `<i style="--i:${i}"><img src="${pv(id)}" alt=""></i>`).join("")}</div>` },
    { w: "Tools.", s: "Six free design tools that run right in your browser.", c: ["Free", "Nothing to install"], g: ["#2fe0b0", "#1f6bff"],
      h: `<div class="si-tools">${[["palettes", "Palettes"], ["qr", "QR codes"], ["barcode", "Barcodes"], ["convert", "Converter"], ["watermark", "Watermark"], ["pdf", "PDF editor"]].map(([id, n], i) => tile(id, n).replace('class="si-tool"', `class="si-tool" style="--i:${i}"`)).join("")}</div>` },
    { w: "Playground.", s: "A design editor in your browser. Your designs save on this device.", c: ["Free", "Layers & text", "Saves as you go"], g: ["#ffd23f", "#e8336d"],
      h: `<div class="si-pg"><img src="${url("assets/home/canvas-editor-phone.webp")}" alt=""><b class="si-sel"><i></i><i></i><i></i><i></i></b><svg class="si-cur" viewBox="0 0 24 24"><path d="M5 3l14 8-6.2 1.6L10 19z"/></svg></div>
          <div class="si-saved">Saved on this device</div>` },
    { w: "Websites.", s: "Need a website? I design, build and launch it for you.", c: ["From R3,500", "Mobile-first", "Launched for you"], g: ["#6cb2ff", "#1b82f0"],
      h: `<div class="si-web"><div class="si-bar"><i></i><i></i><i></i><span>yourbusiness.co.za</span></div><div class="si-site"><b class="h1"></b><b class="h2"></b><b class="bt"></b><div class="cards"><b></b><b></b><b></b></div></div></div>` }
  ];
  const D = 2350;

  const st = document.createElement("div"); st.className = "si"; st.setAttribute("role", "dialog"); st.setAttribute("aria-label", "Welcome to Drafty Labs");
  st.innerHTML = `<div class="si-glow"><i></i><i></i></div>
    <img class="si-brand" alt="Drafty Labs">
    <div class="si-top"><div class="si-prog">${SC.map(() => "<i><b></b></i>").join("")}</div><button class="si-skip" type="button">Skip</button></div>
    <div class="si-mid"><div class="si-win">${SC.map((x, i) => `<div class="si-sc si-sc${i}">${x.h}</div>`).join("")}</div>
    <div class="si-word">${SC.map(x => `<span>${x.w}</span>`).join("")}</div>
    <div class="si-sub">${SC.map(x => `<p>${x.s}</p>`).join("")}</div>
    <div class="si-chips">${SC.map(x => `<div>${x.c.map((c, k) => `<em style="--k:${k}">${c}</em>`).join("")}</div>`).join("")}</div></div>`;

  let started = false, ended = false, timer = 0;
  const q = s => [...st.querySelectorAll(s)];
  const parts = () => [q(".si-sc"), q(".si-word span"), q(".si-sub p"), q(".si-chips > div"), q(".si-prog i")];
  const show = i => {
    const [sc, w, sb, ch, pr] = parts();
    [sc, w, sb, ch].forEach(list => list.forEach((n, k) => { n.classList.toggle("on", k === i); n.classList.toggle("was", k < i); }));
    pr.forEach((n, k) => { n.classList.toggle("on", k === i); n.classList.toggle("done", k < i); });
    st.style.setProperty("--g1", SC[i].g[0]); st.style.setProperty("--g2", SC[i].g[1]);
  };
  const end = fast => {
    if (ended) return; ended = true; clearTimeout(timer);
    removeEventListener("keydown", onKey, true);
    st.classList.add(fast ? "is-skip" : "is-out"); root.classList.remove("ds-si-on");
    setTimeout(() => st.remove(), fast ? 360 : 900);
  };
  const onKey = e => { if (e.key === "Escape") { e.preventDefault(); end(true); } };
  const start = () => {
    if (started) return; started = true;
    /* full screen; the header logo the logo intro just landed on stays put, so the hand-off is seamless */
    const lg = [...document.querySelectorAll(".logo img")].map(i => ({ i, r: i.getBoundingClientRect() }))
      .find(o => o.r.width > 40 && o.r.left >= 0 && o.r.right <= innerWidth && o.r.top >= 0 && o.r.top < innerHeight / 3 && /logo-mono(-dark)?\.svg/.test(o.i.src));
    if (lg) {
      const b = st.querySelector(".si-brand"); b.src = lg.i.src; Object.assign(b.style, { left: lg.r.left + "px", top: lg.r.top + "px", width: lg.r.width + "px", height: lg.r.height + "px" });
      st.style.setProperty("--si-bar", Math.round(lg.r.top + lg.r.height / 2) + "px");
      st.style.setProperty("--si-bl", Math.round(lg.r.right) + "px");
    } else st.querySelector(".si-brand").remove();
    document.body.appendChild(st); root.classList.add("ds-si-on");
    st.querySelector(".si-skip").addEventListener("click", () => end(true));
    addEventListener("keydown", onKey, true);
    let i = 0; st.offsetWidth; st.classList.add("is-in"); show(0);
    const next = () => { i++; if (i < SC.length) { show(i); timer = setTimeout(next, D); } else { st.classList.add("is-final"); timer = setTimeout(() => end(false), 650); } };
    timer = setTimeout(next, D + 250);
  };
  addEventListener("ds:intro-land", start, { once: true });
  setTimeout(() => { if (!started && !document.querySelector(".ds-intro-stage")) start(); }, 6500);
})();

/* ---------- Prism glass (Chromium): the card glass buttons and the phone dock refract what is behind them.
   Same lens as the prism button: a squircle bevel (height (1-u^4)^(1/4)), Snell refraction at index 1.5, red/green/blue
   bent by slightly different indices (the prism split) and a touch of magnification on the flat top. Each size gets one
   displacement map, shared by every element of that size. Safari and Firefox keep the frosted blur. ---------- */
(function () {
  const ua = navigator.userAgentData;
  if (!(ua && ua.brands && ua.brands.some(b => /Chromium/.test(b.brand)))) return;
  if (matchMedia("(prefers-reduced-transparency: reduce)").matches) return;
  const SEL = ".glass-btn, .tabbar, .loupe-in, .side-tile, .pb-btns .pb-try, .wstrip-btn, .pl-sky .pl.is-pop .pl-btn, .pl-cta .btn:not(.btn-light):not(.pl-ghost), .xp-go";
  const NS = "http://www.w3.org/2000/svg";
  const holder = document.createElementNS(NS, "svg");
  holder.setAttribute("aria-hidden", "true"); holder.setAttribute("width", "0"); holder.setAttribute("height", "0");
  holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
  document.body.appendChild(holder);
  const made = new Map();
  const refr = (n, eta) => { // refract (0,0,-1) through surface normal n (outward, z up); returns xy offset per unit thickness
    const ci = n[2], k = 1 - eta * eta * (1 - ci * ci); if (k < 0) return [0, 0];
    const f = eta * ci - Math.sqrt(k), rx = f * n[0], ry = f * n[1], rz = -eta + f * n[2];
    return [rx / Math.max(-rz, .2), ry / Math.max(-rz, .2)];
  };
  const filterFor = (W, H, r) => {
    const key = W + "x" + H + "x" + r;
    if (made.has(key)) return made.get(key);
    // maps are drawn at 2x so the bend and the 1px rim stay sharp on retina screens
    const Q = Math.min(2, Math.max(1, Math.ceil(devicePixelRatio || 1))), MW = W * Q, MH = H * Q;
    const hw = W / 2, hh = H / 2, mn = Math.min(hw, hh), bevel = Math.max(1.6, mn * .12), thick = mn * 2.4;
    const IOR = 1.5, SP = .14, eta = [1 / (IOR - SP), 1 / IOR, 1 / (IOR + SP)];
    const off = [new Float32Array(MW * MH * 2), new Float32Array(MW * MH * 2), new Float32Array(MW * MH * 2)], lit = new Float32Array(MW * MH);
    const Lx = -.45, Ly = -.75, Lz = .62, Ll = Math.hypot(Lx, Ly, Lz), lx = Lx / Ll, ly = Ly / Ll, lz = Lz / Ll;
    const ss = (e0, e1, v) => { const t = Math.min(Math.max((v - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };
    let max = 1;
    for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) {
      const x = (i + .5) / Q - hw, y = (j + .5) / Q - hh, ax = Math.abs(x) - (hw - r), ay = Math.abs(y) - (hh - r);
      let d, gx, gy;
      if (ax > 0 && ay > 0) { const l = Math.hypot(ax, ay) || 1; d = l - r; gx = ax / l; gy = ay / l; }
      else if (ax > ay) { d = ax - r; gx = 1; gy = 0; } else { d = ay - r; gx = 0; gy = 1; }
      gx *= Math.sign(x) || 1; gy *= Math.sign(y) || 1;
      const t = Math.min(Math.max(-d / bevel, 0), 1), u = 1 - t;
      const slope = Math.min(u * u * u / Math.pow(Math.max(1 - u ** 4, 1e-4), .75), 6);
      const nl = Math.hypot(gx * slope, gy * slope, 1), n = [gx * slope / nl, gy * slope / nl, 1 / nl];
      const mx = -x * .045, my = -y * .045, k = j * MW + i, p = k * 2;
      for (let c = 0; c < 3; c++) {
        const o = refr(n, eta[c]), ox = o[0] * thick + mx, oy = o[1] * thick + my;
        off[c][p] = ox; off[c][p + 1] = oy; max = Math.max(max, Math.abs(ox), Math.abs(oy));
      }
      // light, as in the prism button: key from the top left, Fresnel edge, bright 1px rim, caustic on the far side
      const dn = lx * n[0] + ly * n[1] + lz * n[2], rz = 2 * dn * n[2] - lz;
      const spec = Math.pow(Math.max(rz, 0), 36) * .75, fres = Math.pow(1 - Math.min(Math.max(n[2], 0), 1), 2.2) * .03;
      const face = Math.max(-(gx * lx + gy * ly), 0), rim = ss(-1.4, -.5, d) * (1 - ss(-.5, .6, d)) * .5 * face * face;
      const caust = Math.pow(Math.max(gx * lx + gy * ly, 0), 3) * u * u * .04;
      lit[k] = Math.min(spec + fres + rim + caust, 1);
    }
    const png = fill => { const cv = document.createElement("canvas"); cv.width = MW; cv.height = MH; const g = cv.getContext("2d"), im = g.createImageData(MW, MH); fill(im.data); g.putImageData(im, 0, 0); return cv.toDataURL(); };
    const map = c => png(D => { for (let k = 0; k < MW * MH; k++) { const q = k * 4; D[q] = 128 + off[c][k * 2] / max * 127; D[q + 1] = 128 + off[c][k * 2 + 1] / max * 127; D[q + 2] = 128; D[q + 3] = 255; } });
    const light = png(D => { for (let k = 0; k < MW * MH; k++) { const q = k * 4; D[q] = D[q + 1] = D[q + 2] = 255; D[q + 3] = lit[k] * 255; } });
    const sc = (max * 2).toFixed(2), id = "pg-" + key, f = document.createElementNS(NS, "filter");
    for (const [a, v] of [["id", id], ["x", 0], ["y", 0], ["width", W], ["height", H], ["filterUnits", "userSpaceOnUse"], ["primitiveUnits", "userSpaceOnUse"], ["color-interpolation-filters", "sRGB"]]) f.setAttribute(a, v);
    const ch = ["1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"];
    const img = (h, res) => `<feImage href="${h}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" result="${res}"/>`;
    f.innerHTML = [0, 1, 2].map(c => img(map(c), "m" + c) +
      `<feDisplacementMap in="SourceGraphic" in2="m${c}" scale="${sc}" xChannelSelector="R" yChannelSelector="G" result="d${c}"/>` +
      `<feColorMatrix in="d${c}" type="matrix" values="${ch[c]}" result="c${c}"/>`).join("") +
      `<feComposite in="c0" in2="c1" operator="arithmetic" k2="1" k3="1" result="rg"/><feComposite in="rg" in2="c2" operator="arithmetic" k2="1" k3="1" result="rgb"/>` +
      `<feComponentTransfer in="rgb" result="body"><feFuncR type="linear" slope="1.035" intercept=".018"/><feFuncG type="linear" slope="1.035" intercept=".018"/><feFuncB type="linear" slope="1.035" intercept=".018"/></feComponentTransfer>` +
      img(light, "lt") + `<feComposite in="body" in2="lt" operator="arithmetic" k2="1" k3="1" result="lit"/><feComposite in="lit" in2="SourceAlpha" operator="in"/>`;
    holder.appendChild(f); made.set(key, id); return id;
  };
  const fit = el => {
    const W = el.offsetWidth, H = el.offsetHeight;
    if (W < 8 || H < 8 || W * H > 400000) return;
    const r = Math.round(Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, W / 2, H / 2));
    el.style.setProperty("--pg", `url(#${filterFor(W, H, Math.max(r, 2))})`); el.classList.add("pg-on");
  };
  const ro = new ResizeObserver(es => es.forEach(e => fit(e.target)));
  const seen = new WeakSet();
  const scan = root => { (root.matches && root.matches(SEL) ? [root] : []).concat([...(root.querySelectorAll ? root.querySelectorAll(SEL) : [])]).forEach(el => { if (seen.has(el) || el.closest(".card.is-logo")) return; seen.add(el); ro.observe(el); }); };
  scan(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && scan(n)))).observe(document.body, { childList: true, subtree: true });
})();


/* ---------- Glass lens sweep (Chromium): a big glass sphere slides across the screen, magnifying what is
   under it and splitting it into red / green / blue at the rim. Used between pages and in the intro.
   dsLens.sweep({ from, to, ms, y, onDone }) moves it; positions are fractions of the window width. ---------- */
(function () {
  const ua = navigator.userAgentData;
  const ok = ua && ua.brands && ua.brands.some(b => /Chromium/.test(b.brand)) && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const size = () => Math.round(Math.min(760, Math.max(360, Math.min(innerWidth, innerHeight) * .9)) / 2) * 2;
  const build = D => {
    const key = "ds-lens2-" + D;
    try { const c = JSON.parse(sessionStorage.getItem(key)); if (c && c.m && c.m.length === 4) return c; } catch (_) {}
    const R = D / 2, IOR = 1.5, SP = .16, eta = [1 / (IOR - SP), 1 / IOR, 1 / (IOR + SP)];
    const off = [new Float32Array(D * D * 2), new Float32Array(D * D * 2), new Float32Array(D * D * 2)], lit = new Float32Array(D * D);
    let max = 1;
    for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) {
      const x = (i + .5 - R) / R, y = (j + .5 - R) / R, u2 = x * x + y * y, k = j * D + i, p = k * 2;
      if (u2 >= 1) continue;
      const z = Math.max(Math.sqrt(1 - u2), .16), nl = Math.hypot(x, y, z), n = [x / nl, y / nl, z / nl];
      for (let c = 0; c < 3; c++) {
        const e = eta[c], ci = n[2], kk = 1 - e * e * (1 - ci * ci); if (kk < 0) continue;
        const f = e * ci - Math.sqrt(kk), rx = f * n[0], ry = f * n[1], rz = -e + f * n[2], q = Math.max(-rz, .25);
        const ox = rx / q * R * .55 - x * R * .32, oy = ry / q * R * .55 - y * R * .32;
        off[c][p] = ox; off[c][p + 1] = oy; max = Math.max(max, Math.abs(ox), Math.abs(oy));
      }
      const u = Math.sqrt(u2), face = Math.max(-(x * -.45 + y * -.75) / (u || 1), 0);
      const rim = Math.max(0, 1 - Math.abs(1 - u) * R / 1.6) * .55 * (.35 + .65 * face);
      const spec = Math.pow(Math.max(1 - Math.hypot(x + .4, y + .55) / .09, 0), 1.5) * .7;
      lit[k] = Math.min(rim + spec + Math.pow(u, 16) * .12, 1);
    }
    const png = fill => { const cv = document.createElement("canvas"); cv.width = cv.height = D; const g = cv.getContext("2d"), im = g.createImageData(D, D); fill(im.data); g.putImageData(im, 0, 0); return cv.toDataURL(); };
    const m = [0, 1, 2].map(c => png(Dd => { for (let k = 0; k < D * D; k++) { const q = k * 4; Dd[q] = 128 + off[c][k * 2] / max * 127; Dd[q + 1] = 128 + off[c][k * 2 + 1] / max * 127; Dd[q + 2] = 128; Dd[q + 3] = 255; } }));
    m.push(png(Dd => { for (let k = 0; k < D * D; k++) { const q = k * 4; Dd[q] = Dd[q + 1] = Dd[q + 2] = 255; Dd[q + 3] = lit[k] * 255; } }));
    const out = { m, sc: +(max * 2).toFixed(2) };
    try { sessionStorage.setItem(key, JSON.stringify(out)); } catch (_) {}
    return out;
  };
  let lens = null, D = 0;
  const make = () => {
    const d = size();
    if (lens && d === D) return lens;
    if (lens) lens.remove();
    D = d; const L = build(D);
    const svg = document.createElementNS(NS, "svg"); svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none";
    const ch = ["1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"];
    const img = (h, r) => `<feImage href="${h}" x="0" y="0" width="${D}" height="${D}" preserveAspectRatio="none" result="${r}"/>`;
    svg.innerHTML = `<filter id="ds-lens" x="0" y="0" width="${D}" height="${D}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
      [0, 1, 2].map(c => img(L.m[c], "m" + c) + `<feDisplacementMap in="SourceGraphic" in2="m${c}" scale="${L.sc}" xChannelSelector="R" yChannelSelector="G" result="d${c}"/><feColorMatrix in="d${c}" type="matrix" values="${ch[c]}" result="c${c}"/>`).join("") +
      `<feComposite in="c0" in2="c1" operator="arithmetic" k2="1" k3="1" result="rg"/><feComposite in="rg" in2="c2" operator="arithmetic" k2="1" k3="1" result="rgb"/>` +
      img(L.m[3], "lt") + `<feComposite in="rgb" in2="lt" operator="arithmetic" k2="1" k3="1"/></filter>`;
    lens = document.createElement("div"); lens.className = "ds-lens"; lens.setAttribute("aria-hidden", "true");
    lens.style.cssText = `width:${D}px;height:${D}px`;
    lens.append(svg); document.body.append(lens);
    return lens;
  };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const sweep = (o = {}) => {
    if (!ok || !document.body) { o.onDone && o.onDone(); return; }
    const el = make(), from = o.from ?? -.3, to = o.to ?? 1.3, ms = o.ms ?? 900, ez = o.ease || ease;
    const y = (o.y ?? .5) * innerHeight - D / 2, x = f => f * innerWidth - D / 2;
    el.style.transform = `translate(${x(from)}px, ${y}px)`; el.classList.add("is-on");
    const t0 = performance.now();
    const step = now => {
      const t = Math.min(1, (now - t0) / ms), f = from + (to - from) * ez(t);
      el.style.transform = `translate(${x(f)}px, ${y}px)`;
      if (t < 1) requestAnimationFrame(step);
      else { if (!o.keep) el.classList.remove("is-on"); o.onDone && o.onDone(); }
    };
    requestAnimationFrame(step);
  };
  window.dsLens = { sweep, ok };
  if (!ok) return;

  /* page transition: the lens rolls in from the left, the next page opens under it, and it rolls out to the right */
  let arrive = null; try { arrive = sessionStorage.getItem("ds-lens-go"); sessionStorage.removeItem("ds-lens-go"); } catch (_) {}
  if (arrive) sweep({ from: .5, to: 1.4, ms: 620, ease: t => 1 - Math.pow(1 - t, 3) });
  else if ("requestIdleCallback" in window) requestIdleCallback(() => { try { build(size()); } catch (_) {} }, { timeout: 4000 });
  const isPage = u => {
    if (u.origin !== location.origin || !/^https?:$/.test(u.protocol)) return false;
    if (u.pathname === location.pathname && u.search === location.search) return false;
    const last = u.pathname.split("/").pop();
    return !last || /\.html?$/i.test(last) || !/\./.test(last);
  };
  let going = false;
  addEventListener("click", e => {
    if (going || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (document.documentElement.classList.contains("ds-intro-run")) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.hasAttribute("download") || (a.target && a.target !== "_self") || a.closest(".cx, [data-no-lens]")) return;
    let u; try { u = new URL(a.href, location.href); } catch (_) { return; }
    if (!isPage(u) || /canvas\.html$/.test(u.pathname)) return;
    e.preventDefault(); going = true;
    try { sessionStorage.setItem("ds-lens-go", "1"); } catch (_) {}
    sweep({ from: -.4, to: .5, ms: 420, keep: true, ease: t => t * t * (3 - 2 * t), onDone: () => { (window.dsGo || (h => { location.href = h; }))(u.href); } });
  }, true);
  addEventListener("pageshow", e => { going = false; if (e.persisted && lens) lens.classList.remove("is-on"); });
})();
