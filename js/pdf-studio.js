/* =====================================================================
   DRAFTY LABS — PDF STUDIO
   Edits PDFs in the browser. Nothing is uploaded.
   - pdf.js draws the pages; each page on screen has a Fabric canvas on
     top for what the visitor adds (text, highlights, drawings, shapes,
     images, signatures, stamps, black-out boxes).
   - What's added is kept in points, in the page as it's shown (after
     turning), so zoom and page turns don't move anything.
   - Saving uses pdf-lib: the original pages are copied as they are
     (their text stays text) and the additions are drawn on top as real
     PDF text, shapes and images.
   - Black-out boxes really remove what's under them: those pages are
     redrawn as an image with the boxes painted in, so the hidden text
     can't be copied out afterwards.
   site.js calls window.PdfStudio(kit) with its shared helpers.
   ===================================================================== */
(function () {
  "use strict";

  const SCRIPT = (document.currentScript && document.currentScript.src) || location.href;
  const VER = (SCRIPT.match(/[?&]v=(\w+)/) || [, ""])[1];
  const url = p => new URL(p + (VER && !p.endsWith("/") ? "?v=" + VER : ""), SCRIPT).href;
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const MAX_PX = isIOS ? 9e6 : 16e6;                 // the most pixels one page canvas may use
  const PHONE = (() => {
    try { return !!(navigator.share && navigator.canShare) && matchMedia("(pointer: coarse)").matches && navigator.canShare({ files: [new File(["x"], "x.pdf", { type: "application/pdf" })] }); }
    catch (e) { return false; }
  })();
  const IN_APP = /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat|Pinterest/i.test(navigator.userAgent);
  const KEY = "ds-pdf", SIG_KEY = "ds-pdf-sigs";
  // the site's signature colour (Settings > Appearance), blue unless someone picked another
  const accent = () => getComputedStyle(document.documentElement).getPropertyValue("--ac").trim() || "#1f7aff";
  const tint = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16}, ${n >> 8 & 255}, ${n & 255}, ${a})`; };
  let BLUE = accent();

  /* ---------- icons ---------- */
  const CUSTOM = {
    highlight: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"><path d="M150 46l60 60-92 92-60-60z"/><path d="M58 138l-14 44 30 30 44-14"/><path d="M28 228h64"/></g>',
    sign: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"><path d="M36 164c20-44 40-80 58-80 22 0 2 76-14 92 24-40 44-56 56-56 14 0-2 40 12 40 12 0 22-22 38-22 10 0 14 12 34 12"/><path d="M36 214h184"/></g>',
    redact: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round"><rect x="36" y="52" width="184" height="152" rx="16"/></g><rect x="68" y="108" width="120" height="40" rx="6" fill="currentColor"/>',
    stamp: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"><circle cx="128" cy="72" r="32"/><path d="M112 104l-8 40h48l-8-40"/><rect x="40" y="144" width="176" height="36" rx="10"/><path d="M60 212h136"/></g>',
    pages: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round"><rect x="72" y="32" width="136" height="168" rx="14"/><path d="M48 72v136a16 16 0 0 0 16 16h104"/></g>',
    merge: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"><rect x="28" y="40" width="88" height="112" rx="12"/><rect x="140" y="40" width="88" height="112" rx="12"/><path d="M72 152v24a24 24 0 0 0 24 24h64a24 24 0 0 0 24-24v-24"/><path d="M128 200v28"/></g>',
    split: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"><rect x="72" y="28" width="112" height="200" rx="14"/><path d="M40 128h176" stroke-dasharray="20 18"/></g>',
    compress: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"><path d="M128 28v64M100 64l28 28 28-28M128 228v-64M100 192l28-28 28 28M44 128h168"/></g>',
    bold: '<path d="M80 40h64a48 48 0 0 1 0 96H80zM80 136h76a44 44 0 0 1 0 88H80z" fill="none" stroke="currentColor" stroke-width="20" stroke-linejoin="round"/>',
    italic: '<path d="M112 48h80M64 208h80M152 48l-48 160" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round"/>',
    chevd: '<path d="M64 96l64 64 64-64" fill="none" stroke="currentColor" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>',
    rotl: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M64 112a72 72 0 1 1 12 74"/><path d="M60 56v56h56"/></g>',
    rotr: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M192 112a72 72 0 1 0-12 74"/><path d="M196 56v56h-56"/></g>',
    blank: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"><path d="M64 32h88l48 48v128a16 16 0 0 1-16 16H64a16 16 0 0 1-16-16V48a16 16 0 0 1 16-16z"/><path d="M128 112v64M96 144h64"/></g>',
    ellipse: '<ellipse cx="128" cy="128" rx="92" ry="68" fill="none" stroke="currentColor" stroke-width="16"/>',
    square: '<rect x="40" y="56" width="176" height="144" rx="10" fill="none" stroke="currentColor" stroke-width="16"/>',
    line: '<path d="M48 208L208 48" fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round"/>',
    arrow: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M48 208L208 48"/><path d="M120 48h88v88"/></g>',
    fit: '<g fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="M40 96V56a16 16 0 0 1 16-16h40M160 40h40a16 16 0 0 1 16 16v40M216 160v40a16 16 0 0 1-16 16h-40M96 216H56a16 16 0 0 1-16-16v-40"/></g>'
  };
  const ic = n => `<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${CUSTOM[n] || (window.DS_UI_ICONS || {})[n] || ""}</svg>`;

  /* ---------- small helpers ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const tick = () => new Promise(r => setTimeout(r, 0));
  const uid = () => Math.random().toString(36).slice(2, 10);
  const kb = n => n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
  const baseName = n => n.replace(/\.[^.]+$/, "") || "document";
  const tr = s => (((window.DS_I18N || {}).strings || {})[s] || s);
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const hex = c => { const m = /^#?([\da-f]{6})$/i.exec(c || ""); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const toHex = (r, g, b) => "#" + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const inv = m => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; };
  const app = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const save = (blob, name) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    // Safari on iPhone asks "Download?" first: the file has to outlive that question
    setTimeout(() => URL.revokeObjectURL(a.href), 120000);
  };
  const dataToBytes = async src => new Uint8Array(await (await fetch(src)).arrayBuffer());
  const blobUrl = canvas => new Promise(r => canvas.toBlob(b => r(URL.createObjectURL(b)), "image/png"));

  /* ---------- fonts: text is shown in faces that measure the same as the PDF standard fonts ---------- */
  const FONTS = {
    sans: { css: '"PS Sans", Arial, Helvetica, sans-serif', label: "Sans", pdf: ["Helvetica", "HelveticaBold", "HelveticaOblique", "HelveticaBoldOblique"] },
    serif: { css: '"Times New Roman", Times, "Liberation Serif", Tinos, serif', label: "Serif", pdf: ["TimesRoman", "TimesRomanBold", "TimesRomanItalic", "TimesRomanBoldItalic"] },
    mono: { css: '"Courier New", Courier, "Liberation Mono", Cousine, monospace', label: "Mono", pdf: ["Courier", "CourierBold", "CourierOblique", "CourierBoldOblique"] }
  };
  const fontKey = fam => { const f = String(fam || "").split(",")[0].toLowerCase(); return /courier|mono/.test(f) ? "mono" : /times|serif/.test(f) && !/sans/.test(f) ? "serif" : "sans"; };
  let fontsReady = null;
  const loadFonts = () => fontsReady || (fontsReady = (async () => {
    const faces = [["Regular", "normal", "normal"], ["Bold", "bold", "normal"], ["Italic", "normal", "italic"], ["BoldItalic", "bold", "italic"]];
    await Promise.all(faces.map(async ([f, weight, style]) => {
      try { const face = new FontFace("PS Sans", `url(${url("vendor/pdfjs/standard_fonts/LiberationSans-" + f + ".ttf")})`, { weight, style }); document.fonts.add(await face.load()); } catch (e) {}
    }));
  })());
  let sigFonts = null;
  const SIG_FONTS = ["Caveat", "Dancing Script", "Great Vibes"];
  const loadSigFonts = () => sigFonts || (sigFonts = new Promise(res => {
    const l = document.createElement("link"); l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Caveat:wght@500&family=Dancing+Script:wght@500&family=Great+Vibes&display=swap";
    l.onload = () => Promise.all(SIG_FONTS.map(f => document.fonts.load(`40px "${f}"`).catch(() => {}))).then(res);
    l.onerror = () => res();
    document.head.appendChild(l);
  }));

  /* ---------- pdf.js, loaded the first time a file is opened ---------- */
  let pdfjsP = null;
  const getPdfjs = () => pdfjsP || (pdfjsP = import(url("vendor/pdfjs/pdf.min.mjs")).then(m => {
    m.GlobalWorkerOptions.workerSrc = url("vendor/pdfjs/pdf.worker.min.mjs");
    return m;
  }));

  window.PdfStudio = function (kit) {
    const { $, $$, toast } = kit;
    const start = $("[data-ps-start]"), ed = $("[data-ps-ed]");
    if (!start || !ed || !window.fabric || !window.PDFLib) return;
    const F = window.fabric;
    const root = document.documentElement;

    /* ---------- remembered choices ---------- */
    const DEF = { font: "sans", size: 12, bold: false, italic: false, color: "#1d1e22", shape: "rect", stroke: "#1d1e22", fill: "", sw: 2,
      ink: "#1f4fd1", inkW: 2, hl: "#ffd84d", small: false };
    const O = Object.assign({}, DEF, load());
    const remember = () => store(KEY, O);
    const TEXT_COLORS = ["#1d1e22", "#5b5e66", "#1f4fd1", "#e5484d", "#2f9e5b", "#ffffff"];
    const SHAPE_COLORS = ["#1d1e22", "#1f4fd1", "#e5484d", "#2f9e5b", "#f5a524", "#ffffff"];
    const HL_COLORS = ["#ffd84d", "#9be37a", "#ff9ec4", "#8cc8ff", "#ffb35c"];
    const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];
    const STAMPS = [["Approved", "#2f9e5b"], ["Paid", "#1f4fd1"], ["Draft", "#6b6e76"], ["Confidential", "#e5484d"], ["Received", "#c26a00"]];

    /* ---------- Fabric: the site's handles (rounded corners, slim edge pills, a blue turn knob) ---------- */
    F.Object.prototype.set({ transparentCorners: false, cornerColor: "#fff", cornerStrokeColor: BLUE, borderColor: BLUE, cornerSize: 12, touchCornerSize: 28,
      borderScaleFactor: 1.25, padding: 0, borderOpacityWhenMoving: .6 });
    F.IText.prototype.set({ editingBorderColor: BLUE, cursorColor: BLUE, selectionColor: tint(BLUE, .3) });
    // a new signature colour picked while a file is open repaints the handles straight away
    document.addEventListener("ds-pref", e => {
      if (e.detail.name !== "accent") return;
      BLUE = accent();
      F.Object.prototype.set({ cornerStrokeColor: BLUE, borderColor: BLUE });
      F.IText.prototype.set({ editingBorderColor: BLUE, cursorColor: BLUE, selectionColor: tint(BLUE, .3) });
      mounted.forEach(m => { m.fc.selectionColor = tint(BLUE, .07); m.fc.selectionBorderColor = BLUE; m.fc.requestRenderAll(); });
    });
    (() => {
      const rad = F.util.degreesToRadians;
      const lift = ctx => { ctx.shadowColor = "rgba(16, 24, 40, .2)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1; };
      const chip = (ctx, l, t, angle, w, h, r) => {
        ctx.save(); ctx.translate(l, t); ctx.rotate(angle); lift(ctx);
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, r); ctx.fill();
        ctx.shadowColor = "transparent"; ctx.strokeStyle = BLUE; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
      };
      const corner = (ctx, l, t, s, o) => chip(ctx, l, t, rad(o.angle || 0), 10, 10, 3);
      const edge = sideways => (ctx, l, t, s, o) => chip(ctx, l, t, rad(o.angle || 0) + (sideways ? Math.PI / 2 : 0), 16, 6, 3);
      const turn = (ctx, l, t) => {
        ctx.save(); lift(ctx); ctx.shadowBlur = 5; ctx.fillStyle = BLUE; ctx.beginPath(); ctx.arc(l, t, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        const r = 3.9, a = -Math.PI * .15, ex = l + r * Math.cos(a), ey = t + r * Math.sin(a);
        ctx.save(); ctx.strokeStyle = ctx.fillStyle = "#fff"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(l, t, r, a, Math.PI * 1.35); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ex + 2.6, ey - .4); ctx.lineTo(ex - .6, ey - 2.8); ctx.lineTo(ex - .9, ey + 1.6); ctx.closePath(); ctx.fill(); ctx.restore();
      };
      [F.Object.prototype.controls, F.Textbox && F.Textbox.prototype.controls].filter(Boolean).forEach(C => {
        ["tl", "tr", "bl", "br"].forEach(k => { if (C[k]) C[k].render = corner; });
        ["mt", "mb"].forEach(k => { if (C[k]) C[k].render = edge(false); });
        ["ml", "mr"].forEach(k => { if (C[k]) C[k].render = edge(true); });
        if (C.mtr) Object.assign(C.mtr, { render: turn, withConnection: true, offsetY: -30, sizeX: 20, sizeY: 20 });
      });
    })();
    const PROPS = ["kind", "selectable", "evented", "hasControls", "lockScalingFlip"];

    /* ---------- start screen ---------- */
    $$("[data-ic]", start).forEach(el => { el.innerHTML = ic(el.dataset.ic); });
    const TASKS = [
      ["edit", "pencil", "Edit and add text", "Type on any page, add images and notes"],
      ["sign", "sign", "Fill and sign", "Fill in forms and add your signature"],
      ["merge", "merge", "Merge PDFs", "Join several files into one"],
      ["split", "split", "Split and extract", "Take out the pages you need"],
      ["arrange", "pages", "Arrange pages", "Reorder, rotate and delete pages"],
      ["redact", "redact", "Black out details", "Removes the text for good, not just hides it"],
      ["compress", "compress", "Make it smaller", "Shrink the file for email and uploads"],
      ["photos", "image", "Photos to PDF", "Turn photos or scans into one PDF"]
    ];
    $("[data-ps-tasks]", start).innerHTML = TASKS.map(([k, i, t, s]) =>
      `<button type="button" class="ps-task" data-task="${k}"><span class="ps-ti">${ic(i)}</span><span><b>${t}</b><small>${s}</small></span></button>`).join("");
    const picker = document.createElement("input");
    picker.type = "file"; picker.hidden = true; document.body.appendChild(picker);
    let pickFor = null;
    const pick = (accept, multiple, then) => { picker.accept = accept; picker.multiple = multiple; picker.value = ""; pickFor = then; picker.click(); };
    picker.addEventListener("change", () => { const f = [...picker.files]; picker.value = ""; if (f.length && pickFor) pickFor(f); });
    const PDF_OR_IMG = "application/pdf,.pdf,image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic";
    let task = null;
    $("[data-ps-choose]", start).addEventListener("click", () => { task = null; pick(PDF_OR_IMG, true, openFiles); });
    $("[data-ps-tasks]", start).addEventListener("click", e => {
      const b = e.target.closest("[data-task]"); if (!b) return;
      task = b.dataset.task;
      if (task === "photos") pick("image/*", true, openFiles);
      else pick("application/pdf,.pdf", task === "merge", openFiles);
    });
    const drop = $("[data-ps-drop]", start);
    ["dragenter", "dragover"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); drop.classList.add("is-over"); }));
    ["dragleave", "drop"].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); if (t === "drop" || !drop.contains(e.relatedTarget)) drop.classList.remove("is-over"); }));
    drop.addEventListener("drop", e => { task = null; const f = [...(e.dataTransfer.files || [])]; if (f.length) openFiles(f); });

    /* ---------- the model ---------- */
    // sources: { name, bytes, size, doc (pdf.js), enc (password), bad (pdf-lib can't read it) }
    // pages:   { id, src, num, orot, rot, w, h, kind: "pdf" | "blank" | "img", img, objs: [], v }
    //          w and h are the page's size in points before any turn
    let sources = [], pages = [], Z = 1, tool = "select", docName = "Document", totalBytes = 0;
    const turned = p => (p.orot + p.rot) % 180 !== 0;
    const dw = p => (turned(p) ? p.h : p.w), dh = p => (turned(p) ? p.w : p.h);
    const pageById = id => pages.find(p => p.id === id);

    /* ---------- opening files ---------- */
    const isPdf = f => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
    const isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(f.name);

    function askPassword(name, wrong) {
      return new Promise(res => {
        const m = dialog(wrong ? "Wrong password" : "This PDF is locked",
          `<p>${wrong ? "That password didn't open it. Try again." : "Type the password to open it."}</p><input class="ps-input" type="password" autocomplete="off" style="margin-top:14px" aria-label="Password" data-pw>`,
          [["Cancel", "no"], ["Open", "yes", true]], v => res(v === "yes" ? $("[data-pw]", m).value : null));
        const inp = $("[data-pw]", m); inp.focus();
        inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("[data-v=yes]", m).click(); } });
      });
    }

    async function readPdf(file) {
      const lib = await getPdfjs();
      const bytes = new Uint8Array(await file.arrayBuffer());
      const task = lib.getDocument({ data: bytes.slice(0), cMapUrl: url("vendor/pdfjs/cmaps/"), cMapPacked: true, standardFontDataUrl: url("vendor/pdfjs/standard_fonts/"),
        wasmUrl: url("vendor/pdfjs/wasm/"), isEvalSupported: false, enableXfa: false });
      let enc = false;
      task.onPassword = async (update, reason) => {
        enc = true;
        const pw = await askPassword(file.name, reason === lib.PasswordResponses.INCORRECT_PASSWORD);
        if (pw === null) { task.destroy(); return; }
        update(pw);
      };
      const doc = await task.promise;
      return { name: file.name, bytes, size: file.size, doc, enc };
    }

    async function readImage(file) {
      const u = URL.createObjectURL(file), img = new Image();
      img.src = u;
      try { await img.decode(); } catch (e) { URL.revokeObjectURL(u); throw new Error("img"); }
      // photos become pages of the photo's shape, the long side as long as an A4 page
      const s = 842 / Math.max(img.naturalWidth, img.naturalHeight);
      // keep a JPEG or PNG copy: those go into a PDF as they are
      let src = u;
      if (!/^image\/(jpeg|png)$/.test(file.type)) {
        const c = document.createElement("canvas"), k = Math.min(1, 4000 / Math.max(img.naturalWidth, img.naturalHeight));
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        src = await new Promise(r => c.toBlob(b => r(URL.createObjectURL(b)), "image/jpeg", .92));
        URL.revokeObjectURL(u);
      }
      return { id: uid(), src: -1, num: 0, orot: 0, rot: 0, w: Math.round(img.naturalWidth * s), h: Math.round(img.naturalHeight * s), kind: "img", img: src, objs: [], v: 0 };
    }

    // adds the files' pages after page index `at` (the end when left out); returns how many pages came in
    async function addFiles(files, at) {
      const list = files.filter(f => isPdf(f) || isImg(f));
      if (!list.length) { toast("Choose a PDF or photos"); return 0; }
      const added = [], fails = [];
      for (const f of list) {
        try {
          if (isPdf(f)) {
            const s = await readPdf(f), si = sources.push(s) - 1;
            for (let n = 1; n <= s.doc.numPages; n++) {
              const pg = await s.doc.getPage(n), vp = pg.getViewport({ scale: 1, rotation: 0 });
              added.push({ id: uid(), src: si, num: n, orot: pg.rotate || 0, rot: 0, w: vp.width, h: vp.height, kind: "pdf", objs: [], v: 0 });
            }
          } else added.push(await readImage(f));
          totalBytes += f.size;
        } catch (e) { if (!/destroy|abort/i.test(String(e && (e.name + e.message)))) fails.push(f.name); else fails.push(null); }
      }
      if (fails.some(Boolean)) toast(fails.length === 1 ? `Couldn't open ${fails[0]}` : `${fails.filter(Boolean).length} files couldn't be opened`);
      if (!added.length) return 0;
      pages.splice(at === undefined ? pages.length : at, 0, ...added);
      return added.length;
    }

    async function openFiles(files) {
      busy("Opening…");
      const first = files.find(f => isPdf(f) || isImg(f));
      const n = await addFiles(files);
      busy(false);
      if (!n) return;
      docName = first ? (isPdf(first) ? baseName(first.name) : files.length > 1 ? "Photos" : baseName(first.name)) : "Document";
      openEditor();
    }

    /* ---------- dialogs ---------- */
    function dialog(title, body, buttons, done, cls = "") {
      const m = document.createElement("div");
      m.className = "ps-modal";
      m.innerHTML = `<div class="ps-dlg ${cls}" role="dialog" aria-modal="true" aria-label="${title}"><header><strong>${title}</strong><button type="button" class="ps-ib" data-v="x" aria-label="Close">${ic("close")}</button></header>
        <div class="ps-dlg-body">${body}</div>${buttons && buttons.length ? `<footer>${buttons.map(([l, v, main]) => `<button type="button" class="btn${main ? " btn-dark" : ""}" data-v="${v}">${l}</button>`).join("")}</footer>` : ""}</div>`;
      document.body.appendChild(m);
      const close = v => { if (!m.isConnected) return; m.remove(); document.removeEventListener("keydown", esc, true); if (done) done(v); };
      const esc = e => { if (e.key === "Escape") { e.stopPropagation(); close(null); } };
      document.addEventListener("keydown", esc, true);
      m.addEventListener("pointerdown", e => { if (e.target === m) close(null); });
      m.addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b && !b.closest(".ps-keep")) close(b.dataset.v === "x" ? null : b.dataset.v); });
      m.close = close;
      return m;
    }
    const ask = (title, text, yes) => new Promise(res => dialog(title, `<p>${text}</p>`, [["Cancel", "no"], [yes, "yes", true]], v => res(v === "yes"), "is-ask"));

    /* ---------- the editor ---------- */
    const TOOLS = [["select", "select", "Select", "V"], ["text", "type", "Text", "T"], ["highlight", "highlight", "Highlight", "H"], ["draw", "pencil", "Draw", "D"],
      ["shape", "rect", "Shapes", "S"], ["image", "image", "Image", ""], ["sign", "sign", "Sign", ""], ["redact", "redact", "Black out", "B"], ["stamp", "stamp", "Stamp", ""]];
    ed.innerHTML = `
      <div class="ps-scroll" data-scroll><div class="ps-stack" data-stack></div></div>
      <div class="ps-top">
        <div class="ps-file">${ic("file")}<span><b data-name data-no-i18n></b><small data-meta></small></span><button type="button" class="ps-ib" data-act="close" aria-label="Close file" data-tip="Close file">${ic("close")}</button></div>
        <div class="ps-float ps-toolbar" role="toolbar" aria-label="Tools">${TOOLS.map(([k, i, l, key]) => `<button type="button" class="ps-tb" data-tool="${k}" aria-label="${l}" data-tip="${l}${key ? " · " + key : ""}">${ic(i)}<span>${l}</span></button>`).join("")}</div>
        <div class="ps-right">
          <div class="ps-float ps-hist"><button type="button" class="ps-ib" data-act="undo" aria-label="Undo" data-tip="Undo">${ic("undo")}</button><button type="button" class="ps-ib" data-act="redo" aria-label="Redo" data-tip="Redo">${ic("redo")}</button></div>
          <div class="ps-dl"><button type="button" class="btn btn-dark" data-act="download">${ic("download")}<span data-dl-label>Download</span></button><button type="button" class="btn btn-dark" data-act="dlmenu" aria-label="Download options" data-tip="Download options">${ic("chevd")}</button></div>
        </div>
      </div>
      <div class="ps-float ps-bottom">
        <button type="button" class="ps-ib" data-act="pages" aria-label="Pages" data-tip="Pages">${ic("pages")}</button><span class="ps-sep"></span>
        <button type="button" class="ps-ib" data-act="prev" aria-label="Previous page" data-tip="Previous page">${ic("left")}</button><span class="ps-pg" data-pg data-no-i18n>1 / 1</span>
        <button type="button" class="ps-ib" data-act="next" aria-label="Next page" data-tip="Next page">${ic("right")}</button><span class="ps-sep"></span>
        <button type="button" class="ps-ib" data-act="zout" aria-label="Zoom out" data-tip="Zoom out">${ic("minus")}</button><button type="button" class="ps-zoom" data-act="zmenu" data-zoom data-no-i18n aria-label="Zoom">100%</button>
        <button type="button" class="ps-ib" data-act="zin" aria-label="Zoom in" data-tip="Zoom in">${ic("plus")}</button>
      </div>
      <div class="ps-ctx" data-ctx hidden></div>
      <div class="ps-sheet" data-sheet hidden></div>
      <div class="ps-busy" data-busy hidden><div data-busy-text></div></div>
      <div class="ps-dropcover" data-cover hidden>Drop to add these pages at the end</div>`;
    const scroller = $("[data-scroll]", ed), stack = $("[data-stack]", ed), ctxEl = $("[data-ctx]", ed), sheet = $("[data-sheet]", ed);
    const busyEl = $("[data-busy]", ed), coverEl = $("[data-cover]", ed);
    const chooseBtn = $("[data-ps-choose]", start), chooseLabel = chooseBtn.textContent;
    function busy(text) {
      if (!text) { busyEl.hidden = true; start.style.cursor = ""; chooseBtn.textContent = tr(chooseLabel); chooseBtn.disabled = false; return; }
      $("[data-busy-text]", busyEl).textContent = tr(text);
      if (ed.hidden) { start.style.cursor = "progress"; chooseBtn.textContent = tr(text); chooseBtn.disabled = true; } else busyEl.hidden = false;
    }

    // the editor fills the window under the site's top bar
    const measureTop = () => {
      const r = ed.getBoundingClientRect();
      ed.style.setProperty("--ps-top", Math.max(0, Math.round(r.top + window.scrollY)) + "px");
    };
    function openEditor() {
      start.style.cursor = "";
      start.hidden = true; ed.hidden = false;
      root.classList.add("ps-open"); document.body.classList.add("ps-open");
      root.dataset.rail = "";                             // fold the site menu to its icon strip (not saved)
      window.scrollTo(0, 0); measureTop();
      requestAnimationFrame(measureTop);
      undoStack = []; redoStack = [];
      autoFit = true; lastW = 0; fitWidth(); layout(); setTool(task === "edit" ? "text" : task === "sign" ? "select" : task === "redact" ? "redact" : "select");
      snapshot(true); cleanState = undoStack[0];
      paintMeta();
      if (task === "sign") setTimeout(signDialog, 200);
      if (task === "merge" || task === "arrange" || task === "split") openSheet(task === "split" ? "Select the pages you want, then choose Extract." : task === "merge" ? "Drag pages to put them in order. Add more files with Add PDF." : "");
      if (task === "compress") { O.small = true; paintDl(); setTimeout(() => dlMenu($("[data-act=dlmenu]", ed)), 250); }
      task = null;
    }
    async function closeEditor() {
      flush();
      if (state() !== cleanState && !(await ask("Close this file?", "Your changes haven't been downloaded. They'll be lost if you close the file.", "Close file"))) return;
      unmountAll(); stack.innerHTML = ""; sheet.hidden = true; ctxEl.hidden = true;
      sources.forEach(s => { try { s.doc.destroy(); } catch (e) {} });
      sources = []; pages = []; totalBytes = 0; thumbCache.clear();
      ed.hidden = true; start.hidden = false;
      root.classList.remove("ps-open"); document.body.classList.remove("ps-open");
      let keep = false; try { keep = localStorage.getItem("ds-rail") === "1"; } catch (e) {}
      if (!keep) delete root.dataset.rail;
    }
    function paintMeta() {
      $("[data-name]", ed).textContent = docName + ".pdf";
      $("[data-meta]", ed).innerHTML = `<span>${pages.length === 1 ? "1 page" : pages.length + " pages"}</span>${totalBytes ? ` · <span data-no-i18n>${kb(totalBytes)}</span>` : ""}`;
    }
    window.addEventListener("resize", () => { if (!ed.hidden) { measureTop(); placeCtx(); } });
    // typing focuses a hidden field that would scroll the window under the site's top bar: keep the window still
    window.addEventListener("scroll", () => { if (!ed.hidden && (scrollX || scrollY)) window.scrollTo(0, 0); }, { passive: true });
    // the site menu folds away as a file opens: fit again once the space settles
    let lastW = 0;
    new ResizeObserver(() => {
      const w = scroller.clientWidth;
      if (ed.hidden || !w || Math.abs(w - lastW) < 2) return;
      lastW = w;
      if (autoFit && pages.length) { const i = curIndex(); fitWidth(); layout(); goTo(i); rerenderSoon(); }
    }).observe(scroller);

    /* ---------- zoom and layout ---------- */
    const PT = 96 / 72;
    let autoFit = true;                                   // follows the window's width until the visitor zooms                                   // 100% shows a point as 1/72 inch on screen
    const ZOOMS = [.25, .33, .5, .67, .75, .9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4];
    const maxW = () => Math.max(...pages.map(dw), 100);
    // fit the width, but no wider than a comfortable reading size
    const fitWidth = () => { const avail = Math.min(scroller.clientWidth - (innerWidth < 720 ? 24 : 48), 880); Z = clamp(avail / maxW(), .25 * PT, 4 * PT); };
    const fitPage = () => { const p = pages[curIndex()] || pages[0]; const ah = scroller.clientHeight - 200, aw = scroller.clientWidth - 48; Z = clamp(Math.min(aw / dw(p), ah / dh(p)), .25 * PT, 4 * PT); };
    function layout() {
      const have = new Map($$(".ps-page", stack).map(el => [el.dataset.id, el]));
      const frag = [];
      pages.forEach((p, i) => {
        let el = have.get(p.id);
        if (!el) { el = document.createElement("div"); el.className = "ps-page"; el.dataset.id = p.id; el.innerHTML = `<span class="ps-num" data-no-i18n></span>`; io.observe(el); }
        have.delete(p.id);
        el.style.width = Math.round(dw(p) * Z) + "px"; el.style.height = Math.round(dh(p) * Z) + "px";
        el.querySelector(".ps-num").textContent = i + 1;
        frag.push(el);
      });
      have.forEach((el, id) => { unmount(id); io.unobserve(el); el.remove(); });
      frag.forEach(el => stack.appendChild(el));        // keeps the order
      mounted.forEach((m, id) => { const p = pageById(id); if (p) sizeMount(p, m); });
      $("[data-zoom]", ed).textContent = Math.round(Z / PT * 100) + "%";
      paintPg(); paintMeta(); placeCtx();
    }
    function setZoom(z, ax, ay) {
      z = clamp(z, .25 * PT, 4 * PT);
      if (Math.abs(z - Z) < 1e-4) return;
      // keep the point under the pointer (or the middle of the view) where it is
      const r = scroller.getBoundingClientRect();
      const px = ax === undefined ? r.width / 2 : ax - r.left, py = ay === undefined ? r.height / 2 : ay - r.top;
      const sx = scroller.scrollLeft + px, sy = scroller.scrollTop + py;
      const padTop = parseFloat(getComputedStyle(stack).paddingTop);
      const k = z / Z; Z = z; autoFit = false;
      layout();
      scroller.scrollLeft = sx * k - px;
      scroller.scrollTop = padTop + (sy - padTop) * k - py;
      rerenderSoon();
    }
    const stepZoom = dir => {
      const cur = Z / PT;
      const next = dir > 0 ? ZOOMS.find(z => z > cur + .001) : [...ZOOMS].reverse().find(z => z < cur - .001);
      if (next) setZoom(next * PT);
    };
    scroller.addEventListener("wheel", e => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom(Z * Math.exp(-e.deltaY * .01), e.clientX, e.clientY);
    }, { passive: false });
    // two fingers on a phone
    let pinch = null;
    scroller.addEventListener("touchstart", e => {
      if (e.touches.length !== 2) return;
      const [a, b] = e.touches;
      pinch = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: Z };
      mounted.forEach(m => { if (m.fc) { m.fc.discardActiveObject(); m.fc.requestRenderAll(); } });
    }, { passive: true });
    scroller.addEventListener("touchmove", e => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const [a, b] = e.touches;
      setZoom(pinch.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch.d, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
    }, { passive: false });
    scroller.addEventListener("touchend", e => { if (e.touches.length < 2) pinch = null; });

    /* ---------- which page is in view ---------- */
    function curIndex() {
      const r = scroller.getBoundingClientRect(), mid = r.top + r.height * .4;
      const els = $$(".ps-page", stack);
      let best = 0, bd = Infinity;
      els.forEach((el, i) => { const b = el.getBoundingClientRect(); const d = b.top <= mid && b.bottom >= mid ? 0 : Math.min(Math.abs(b.top - mid), Math.abs(b.bottom - mid)); if (d < bd) { bd = d; best = i; } });
      return best;
    }
    const paintPg = () => { $("[data-pg]", ed).textContent = `${pages.length ? curIndex() + 1 : 0} / ${pages.length}`; };
    // where a smooth scroll is headed, so quick clicks on next keep counting from there
    let navTo = null, navT = 0;
    const here = () => (navTo !== null ? navTo : curIndex());
    const goTo = (i, smooth) => {
      i = clamp(i, 0, pages.length - 1);
      const el = $$(".ps-page", stack)[i]; if (!el) return;
      if (smooth) { navTo = i; clearTimeout(navT); navT = setTimeout(() => { navTo = null; }, 700); }
      scroller.scrollTo({ top: el.offsetTop - parseFloat(getComputedStyle(stack).paddingTop), behavior: smooth ? "smooth" : "auto" });
    };
    let scrollRaf = 0;
    scroller.addEventListener("scroll", () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; paintPg(); placeCtx(); hideHover(); });
    }, { passive: true });

    /* ---------- pages on screen: a pdf.js canvas with a Fabric canvas over it ---------- */
    const mounted = new Map();                           // page id -> { el, cv, fc, task, z, text }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        const id = en.target.dataset.id, p = pageById(id);
        if (!p) return;
        if (en.isIntersecting) mount(p, en.target);
        else unmount(id);
      });
    }, { root: scroller, rootMargin: "800px 0px" });

    function mount(p, el) {
      if (mounted.has(p.id)) return;
      const m = { el, z: 0, task: null, bg: null };
      mounted.set(p.id, m);
      const fcEl = document.createElement("canvas");
      el.prepend(fcEl);
      const fc = m.fc = new F.Canvas(fcEl, { preserveObjectStacking: true, selectionColor: tint(BLUE, .07), selectionBorderColor: BLUE, selectionLineWidth: 1,
        targetFindTolerance: 4, stopContextMenu: true, enableRetinaScaling: true, uniformScaling: true, allowTouchScrolling: true });
      fc.pageId = p.id;
      // on a touch screen a swipe that doesn't start on something added scrolls the pages (Fabric would keep it)
      fc.wrapperEl.addEventListener("touchstart", e => {
        if (e.touches.length > 1) { e.stopPropagation(); return; }
        if (tool !== "select" && tool !== "text") return;
        if (!fc.findTarget(e)) e.stopPropagation();
      }, { capture: true, passive: true });
      sizeMount(p, m);
      wire(fc, p);
      loadObjs(fc, p.objs).then(() => applyTool(fc));
      render(p, m);
    }
    function sizeMount(p, m) {
      const w = Math.round(dw(p) * Z), h = Math.round(dh(p) * Z);
      // the page picture is in points, so it stretches with the zoom until it's drawn again
      m.fc.setDimensions({ width: w, height: h });
      m.fc.setZoom(Z);
      m.fc.requestRenderAll();
    }
    function unmount(id, discard) {
      const m = mounted.get(id); if (!m) return;
      const p = pageById(id);
      if (p && m.fc && !discard) { const was = p.objs; p.objs = objsOf(m.fc); if (JSON.stringify(was) !== JSON.stringify(p.objs)) p.v++; }
      if (m.task) { try { m.task.cancel(); } catch (e) {} }
      try { m.fc.dispose(); } catch (e) {}
      m.el.querySelectorAll(".canvas-container, canvas").forEach(c => c.remove());
      mounted.delete(id);
    }
    const unmountAll = () => [...mounted.keys()].forEach(id => unmount(id));
    // the observer only reports changes: mount what's already near the view
    const mountVisible = () => {
      const v = scroller.getBoundingClientRect();
      $$(".ps-page", stack).forEach(el => { const r = el.getBoundingClientRect(); if (r.bottom > v.top - 800 && r.top < v.bottom + 800) { const p = pageById(el.dataset.id); if (p) mount(p, el); } });
    };
    const objsOf = fc => fc.getObjects().map(o => o.toObject(PROPS));
    const loadObjs = (fc, objs) => new Promise(res => {
      if (!objs || !objs.length) return res();
      F.util.enlivenObjects(objs, list => { fc.renderOnAddRemove = false; list.forEach(o => fc.add(o)); fc.renderOnAddRemove = true; fc.requestRenderAll(); res(); });
    });
    const enliven = objs => new Promise(res => (objs && objs.length ? F.util.enlivenObjects(objs, res) : res([])));

    // pdf pages: draw with pdf.js; photo pages: draw the photo; blank pages: plain white
    async function render(p, m) {
      const z = Z, dpr = Math.min(devicePixelRatio || 1, 3);
      let k = z * dpr;
      const area = dw(p) * dh(p) * k * k;
      if (area > MAX_PX) k *= Math.sqrt(MAX_PX / area);
      const w = Math.round(dw(p) * k), h = Math.round(dh(p) * k);
      if (m.task) { try { m.task.cancel(); } catch (e) {} m.task = null; }
      m.el.classList.add("is-loading");
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const x = c.getContext("2d");
      x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
      try {
        if (p.kind === "pdf") {
          const pg = await sources[p.src].doc.getPage(p.num);
          if (!mounted.has(p.id) || mounted.get(p.id) !== m) return;
          const vp = pg.getViewport({ scale: w / dw(p), rotation: (p.orot + p.rot) % 360 });
          m.task = pg.render({ canvas: c, viewport: vp, background: "#ffffff" });
          await m.task.promise;
          m.task = null;
        } else if (p.kind === "img") {
          const img = await imgEl(p.img);
          drawTurned(x, img, w, h, p.rot);
        }
      } catch (e) {
        if (e && e.name === "RenderingCancelledException") return;
      }
      if (mounted.get(p.id) !== m) return;
      m.bg = c;
      m.fc.setBackgroundImage(new F.Image(c, { left: 0, top: 0, scaleX: dw(p) / w, scaleY: dh(p) / h, objectCaching: false }), () => m.fc.requestRenderAll());
      m.z = z;
      m.el.classList.remove("is-loading");
    }
    const imgCache = new Map();
    const imgEl = src => {
      if (!imgCache.has(src)) imgCache.set(src, new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }));
      return imgCache.get(src);
    };
    // a photo page turned by its own turn (photos have no turn of their own)
    function drawTurned(x, img, w, h, rot) {
      x.save(); x.translate(w / 2, h / 2); x.rotate(rot * Math.PI / 180);
      const iw = rot % 180 ? h : w, ih = rot % 180 ? w : h;
      x.drawImage(img, -iw / 2, -ih / 2, iw, ih); x.restore();
    }
    let rerenderT = 0;
    const rerenderSoon = () => { clearTimeout(rerenderT); rerenderT = setTimeout(() => mounted.forEach((m, id) => { if (Math.abs(m.z - Z) > 1e-4) { const p = pageById(id); if (p) render(p, m); } }), 160); };
    // after a page turns: its canvas is dropped (what's on it was turned in the model) and made again when shown
    const redrawPage = p => unmount(p.id, true);

    /* ---------- the PDF's own text, for snapping highlights and editing lines ---------- */
    const textCache = new Map();                         // "src:num:rot" -> lines in points, page as shown
    async function linesOf(p) {
      if (p.kind !== "pdf") return [];
      const key = `${p.src}:${p.num}:${(p.orot + p.rot) % 360}`;
      if (textCache.has(key)) return textCache.get(key);
      const lib = await getPdfjs();
      const pg = await sources[p.src].doc.getPage(p.num);
      const vp = pg.getViewport({ scale: 1, rotation: (p.orot + p.rot) % 360 });
      const tc = await pg.getTextContent();
      const items = [];
      tc.items.forEach(it => {
        if (!it.str || !it.str.trim()) return;
        const t = it.transform, len = Math.hypot(t[0], t[1]) || 1, ux = t[0] / len, uy = t[1] / len;
        const hgt = it.height || Math.hypot(t[2], t[3]);
        const wid = it.width;
        const bp = vp.convertToViewportPoint(t[4], t[5]);
        // the item's box in PDF space, turned into the page as shown
        const pts = [[0, -.22], [wid, -.22], [wid, .95], [0, .95]].map(([a, b]) => vp.convertToViewportPoint(t[4] + ux * a - uy * b * hgt, t[5] + uy * a + ux * b * hgt));
        const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
        const style = tc.styles[it.fontName] || {};
        // which way the line runs on screen (a turned page turns its text too)
        const tip = vp.convertToViewportPoint(t[4] + ux * 10, t[5] + uy * 10);
        const angle = Math.round(Math.atan2(tip[1] - bp[1], tip[0] - bp[0]) * 180 / Math.PI);
        items.push({ str: it.str, bx: bp[0], base: bp[1], x: Math.min(...xs), y: Math.min(...ys), r: Math.max(...xs), b: Math.max(...ys), size: hgt, fam: style.fontFamily || "", font: it.fontName, upright: angle === 0, eol: it.hasEOL });
      });
      // join items that sit on the same line and touch into lines
      items.sort((a, b) => (Math.abs(a.y - b.y) < Math.min(a.size, b.size) * .4 ? a.x - b.x : a.y - b.y));
      const lines = [];
      items.forEach(it => {
        const L = lines[lines.length - 1];
        if (L && Math.abs(L.y - it.y) < it.size * .4 && Math.abs(L.size - it.size) < it.size * .3 && it.x - L.r < it.size * 1.2 && it.x >= L.r - it.size * .5) {
          const gap = it.x - L.r;
          L.str += (gap > it.size * .15 && !/\s$/.test(L.str) && !/^\s/.test(it.str) ? " " : "") + it.str;
          L.r = Math.max(L.r, it.r); L.y = Math.min(L.y, it.y); L.b = Math.max(L.b, it.b); L.items.push(it);
        } else lines.push(Object.assign({}, it, { items: [it] }));
      });
      // font name hints at weight and style
      lines.forEach(L => {
        const name = (L.font + " " + L.fam).toLowerCase();
        L.bold = /bold|black|heavy|semibold/.test(name);
        L.italic = /italic|oblique/.test(name);
      });
      textCache.set(key, lines);
      return lines;
    }
    // what the real font of a text item is called (pdf.js knows it once the page is drawn)
    async function realFont(p, L) {
      try {
        const pg = await sources[p.src].doc.getPage(p.num);
        const f = pg.commonObjs.has(L.font) ? pg.commonObjs.get(L.font) : null;
        return f ? (f.name || "") + " " + (f.loadedName || "") : "";
      } catch (e) { return ""; }
    }

    /* ---------- the hover outline on PDF text (Text tool) ---------- */
    let hoverEl = null, hoverLine = null;
    const hideHover = () => { if (hoverEl) hoverEl.hidden = true; hoverLine = null; };
    function showHover(p, L) {
      const m = mounted.get(p.id); if (!m) return;
      if (!hoverEl) { hoverEl = document.createElement("div"); hoverEl.className = "ps-hover"; }
      if (hoverEl.parentNode !== m.el) m.el.appendChild(hoverEl);
      hoverEl.hidden = false;
      const pad = 2;
      Object.assign(hoverEl.style, { left: (L.x * Z - pad) + "px", top: (L.y * Z - pad) + "px", width: ((L.r - L.x) * Z + pad * 2) + "px", height: ((L.b - L.y) * Z + pad * 2) + "px" });
      hoverLine = { p, L };
    }

    /* ---------- tools ---------- */
    function setTool(t) {
      if (t === "image") { pick("image/*", false, f => addImageFile(f[0])); return; }
      if (t === "sign") { signDialog(); return; }
      tool = t;
      $$("[data-tool]", ed).forEach(b => b.classList.toggle("is-on", b.dataset.tool === t));
      hideHover();
      mounted.forEach(m => { if (t !== "select" && t !== "text") m.fc.discardActiveObject(); applyTool(m.fc); if (t === "text" || t === "highlight") { const p = pageById(m.fc.pageId); if (p) linesOf(p).catch(() => {}); } });
      paintCtx();
    }
    function applyTool(fc) {
      const drawing = ["highlight", "shape", "redact"].includes(tool);
      fc.isDrawingMode = tool === "draw";
      if (fc.isDrawingMode) {
        const b = fc.freeDrawingBrush = new F.PencilBrush(fc);
        b.color = O.ink; b.width = O.inkW; b.decimate = .4;
      }
      fc.selection = tool === "select";
      fc.skipTargetFind = drawing;
      fc.defaultCursor = drawing ? "crosshair" : tool === "text" ? "text" : "default";
      fc.hoverCursor = drawing ? "crosshair" : "move";
      fc.getObjects().forEach(o => { if (o.kind === "cover") { o.selectable = false; o.evented = false; } });
      fc.requestRenderAll();
    }
    $(".ps-toolbar", ed).addEventListener("click", e => { const b = e.target.closest("[data-tool]"); if (b) setTool(b.dataset.tool); });

    // after something is made: back to Select with it selected
    function place(fc, o, edit) {
      if (!fc.getObjects().includes(o)) fc.add(o);
      fc.setActiveObject(o); fc.requestRenderAll();
      if (tool !== "select") setTool("select");
      if (edit && o.enterEditing) { o.enterEditing(); o.selectAll(); }
      changed();
    }
    const newText = (str, at) => new F.IText(str, Object.assign({
      fontFamily: FONTS[O.font].css, fontSize: O.size, fontWeight: O.bold ? "bold" : "normal", fontStyle: O.italic ? "italic" : "normal", fill: O.color,
      lineHeight: 1.16, kind: "text", lockScalingFlip: true, padding: 2
    }, at));

    // pointer events on one page's Fabric canvas
    function wire(fc, p) {
      let drag = null, textAt = null;
      const pt = e => fc.getPointer(e.e);
      fc.on("mouse:down", async e => {
        // only one page holds a selection
        mounted.forEach(m => { if (m.fc !== fc && m.fc.getActiveObject()) { m.fc.discardActiveObject(); m.fc.requestRenderAll(); } });
        closeMenu();
        if (tool === "text" && !e.target) { textAt = pt(e); return; }
        if (["highlight", "shape", "redact"].includes(tool)) {
          const q = pt(e);
          drag = { x: q.x, y: q.y, o: null };
        }
      });
      fc.on("mouse:move", e => {
        if (drag) {
          const q = pt(e);
          if (!drag.o) {
            if (Math.hypot(q.x - drag.x, q.y - drag.y) * Z < 3) return;
            drag.o = draftShape(drag.x, drag.y);
            fc.add(drag.o);
          }
          sizeDraft(drag.o, drag.x, drag.y, q.x, q.y, e.e.shiftKey);
          fc.requestRenderAll();
          return;
        }
        if (tool === "text" && !e.target) hoverText(fc, p, pt(e));
        else if (hoverLine) hideHover();
      });
      fc.on("mouse:out", () => { if (tool === "text") hideHover(); });
      fc.on("mouse:up", async e => {
        if (textAt) {
          const q = textAt; textAt = null;
          const L = (await linesOf(p).catch(() => [])).find(l => l.upright && q.x >= l.x - 2 && q.x <= l.r + 2 && q.y >= l.y - 2 && q.y <= l.b + 2);
          if (L) return editLine(fc, p, L);
          await loadFonts();
          const o = newText("Type here", { left: q.x, top: q.y - O.size * .62 });
          place(fc, o, true);
          return;
        }
        if (!drag) return;
        const d = drag; drag = null;
        if (!d.o) {
          // a click without a drag: a ready-made box for black-out and shapes, a word for highlight
          if (tool === "highlight") { const q = pt(e); const made = await snapHighlight(fc, p, q.x - 1, q.y - 1, q.x + 1, q.y + 1, true); if (made) changed(); return; }
          const s = tool === "redact" ? [120, 18] : [120, 80];
          d.o = draftShape(d.x - s[0] / 2, d.y - s[1] / 2); fc.add(d.o); sizeDraft(d.o, d.x - s[0] / 2, d.y - s[1] / 2, d.x + s[0] / 2, d.y + s[1] / 2);
          if (O.shape === "line" || O.shape === "arrow") sizeDraft(d.o, d.x - 50, d.y, d.x + 50, d.y);
        }
        if (tool === "highlight") {
          const b = d.o.getBoundingRect(true, true); fc.remove(d.o);
          const made = await snapHighlight(fc, p, b.left, b.top, b.left + b.width, b.top + b.height);
          if (!made) { const r = new F.Rect({ left: b.left, top: b.top, width: Math.max(4, b.width), height: Math.max(4, b.height), fill: O.hl, globalCompositeOperation: "multiply", kind: "highlight", strokeWidth: 0 }); fc.add(r); fc.setActiveObject(r); }
          fc.requestRenderAll(); changed(); paintCtx(); return;
        }
        finishShape(d.o);
        d.o.setCoords();
        if (tool === "redact") { fc.setActiveObject(d.o); fc.requestRenderAll(); changed(); paintCtx(); return; }
        place(fc, d.o);
      });
      fc.on("object:added", e => { const o = e.target; if (o.type === "i-text") o.setControlsVisibility({ mt: false, mb: false, ml: false, mr: false }); });
      fc.on("path:created", e => { e.path.set({ kind: "ink", fill: null, strokeLineCap: "round", strokeLineJoin: "round" }); changed(); });
      fc.on("object:modified", e => { bake(e.target); changed(); });
      fc.on("text:editing:exited", e => {
        const o = e.target;
        if (o && !o.text.trim() && o.kind === "text") fc.remove(o);
        clearTimeout(snapT); snapT = setTimeout(() => snapshot(), 0);
      });
      fc.on("text:changed", () => placeCtx());
      ["selection:created", "selection:updated", "selection:cleared"].forEach(n => fc.on(n, () => paintCtx()));
      ["object:moving", "object:scaling", "object:rotating"].forEach(n => fc.on(n, () => ctxEl.classList.add("is-quiet")));
      fc.on("mouse:up:before", () => ctxEl.classList.remove("is-quiet"));
      fc.on("after:render", () => { if (fc.getActiveObject()) placeCtx(); });
    }

    function hoverText(fc, p, q) {
      const L = (textCache.get(`${p.src}:${p.num}:${(p.orot + p.rot) % 360}`) || []).find(l => l.upright && q.x >= l.x - 2 && q.x <= l.r + 2 && q.y >= l.y - 2 && q.y <= l.b + 2);
      if (!textCache.has(`${p.src}:${p.num}:${(p.orot + p.rot) % 360}`)) linesOf(p).catch(() => {});
      if (L) showHover(p, L); else hideHover();
    }

    // Edit a line of the PDF's own text: cover it with the paper colour and type it again on top
    async function editLine(fc, p, L) {
      hideHover();
      await loadFonts();
      const m = mounted.get(p.id);
      const { bg, ink } = sample(m, L);
      const name = (await realFont(p, L)).toLowerCase() + " " + (L.font + " " + L.fam).toLowerCase();
      const key = /courier|mono|consol/.test(name) ? "mono" : /times|serif|georgia|garamond|minion|cambria|book/.test(name) && !/sans/.test(name) ? "serif" : "sans";
      const bold = /bold|black|heavy|semibold|demi/.test(name), italic = /italic|oblique/.test(name);
      const pad = Math.max(1, L.size * .08);
      const cover = new F.Rect({ left: L.x - pad, top: L.y - pad, width: L.r - L.x + pad * 2, height: L.b - L.y + pad * 2, fill: bg, strokeWidth: 0, kind: "cover", selectable: false, evented: false });
      fc.add(cover);
      const size = Math.round(L.size * 10) / 10;
      const o = new F.IText(L.str, { fontFamily: FONTS[key].css, fontSize: size, fontWeight: bold ? "bold" : "normal", fontStyle: italic ? "italic" : "normal", fill: ink,
        lineHeight: 1.16, kind: "text", lockScalingFlip: true, padding: 2, left: L.x, top: 0 });
      // line the new baseline up with the old one
      o.set({ left: L.items[0].bx, top: L.items[0].base - o.getHeightOfLine(0) / o.lineHeight * (1 - o._fontSizeFraction) });
      place(fc, o, true);
    }
    // the paper colour around a line, and its darkest ink
    function sample(m, L) {
      const out = { bg: "#ffffff", ink: "#1d1e22" };
      try {
        const c = m.bg; if (!c) return out;
        const kx = c.width / dw(pageById(m.fc.pageId));
        const x0 = Math.max(0, Math.floor(L.x * kx) - 3), y0 = Math.max(0, Math.floor(L.y * kx) - 3);
        const w = Math.min(c.width - x0, Math.ceil((L.r - L.x) * kx) + 6), h = Math.min(c.height - y0, Math.ceil((L.b - L.y) * kx) + 6);
        const d = c.getContext("2d").getImageData(x0, y0, w, h).data;
        const counts = new Map(); let dark = null, dl = 999;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2], l = .3 * r + .59 * g + .11 * b;
          const k = (r >> 3) + "," + (g >> 3) + "," + (b >> 3); counts.set(k, (counts.get(k) || 0) + 1);
          if (l < dl) { dl = l; dark = [r, g, b]; }
        }
        let top = null, n = 0; counts.forEach((v, k) => { if (v > n) { n = v; top = k; } });
        if (top) { const [r, g, b] = top.split(",").map(v => v * 8 + 4); out.bg = toHex(Math.min(255, r), Math.min(255, g), Math.min(255, b)); if (n / (d.length / 4) > .5 && r > 236 && g > 236 && b > 236) out.bg = "#ffffff"; }
        if (dark && dl < 200) out.ink = toHex(...dark);
      } catch (e) {}
      return out;
    }

    // highlights follow the text: one bar per line, cut to where the drag went
    async function snapHighlight(fc, p, x0, y0, x1, y1, word) {
      let lines = [];
      try { lines = await linesOf(p); } catch (e) {}
      const bars = [];
      lines.forEach(L => {
        if (!L.upright || L.b < y0 || L.y > y1 || L.r < x0 || L.x > x1) return;
        // the items (words or runs) the drag touches
        const its = L.items.filter(it => it.r >= x0 && it.x <= x1 && it.b >= y0 && it.y <= y1);
        if (!its.length) return;
        let l = Math.min(...its.map(i => i.x)), r = Math.max(...its.map(i => i.r));
        if (word && its.length === 1) {
          // a click: just the word under the pointer
          const it = its[0], n = it.str.length || 1, cw = (it.r - it.x) / n;
          let a = clamp(Math.floor((x0 - it.x) / cw), 0, n - 1), b = a;
          while (a > 0 && /\S/.test(it.str[a - 1])) a--;
          while (b < n - 1 && /\S/.test(it.str[b + 1])) b++;
          if (/\s/.test(it.str[a])) return;
          l = it.x + a * cw; r = it.x + (b + 1) * cw;
        } else if (!word) {
          // cut to the drag inside the first and last runs, by character
          const cut = (it, x, end) => { const n = it.str.length || 1, cw = (it.r - it.x) / n; const k = clamp(Math.round((x - it.x) / cw), 0, n); return it.x + k * cw; };
          if (its.length) { const f = its.find(i => i.x === l), z = its.find(i => i.r === r); if (f && x0 > f.x && y0 > L.y && y0 < L.b) l = cut(f, x0); if (z && x1 < z.r && y1 > L.y && y1 < L.b) r = cut(z, x1, true); }
        }
        if (r - l < 1) return;
        bars.push(new F.Rect({ left: l, top: L.y, width: r - l, height: L.b - L.y, fill: O.hl, strokeWidth: 0, globalCompositeOperation: "multiply", kind: "highlight" }));
      });
      if (!bars.length) return false;
      const o = bars.length === 1 ? bars[0] : new F.Group(bars, { kind: "highlight", globalCompositeOperation: "multiply" });
      fc.add(o); fc.setActiveObject(o); fc.requestRenderAll();
      return true;
    }

    // shapes while they're dragged out
    function draftShape(x, y) {
      if (tool === "redact") return new F.Rect({ left: x, top: y, width: 1, height: 1, fill: "#000000", strokeWidth: 0, kind: "redact" });
      if (tool === "highlight") return new F.Rect({ left: x, top: y, width: 1, height: 1, fill: O.hl, opacity: .6, strokeWidth: 0 });
      const style = { stroke: O.stroke, strokeWidth: O.sw, fill: O.fill || "", strokeUniform: false, kind: "shape", strokeLineCap: "round", strokeLineJoin: "round" };
      if (O.shape === "ellipse") return new F.Ellipse(Object.assign({ left: x, top: y, rx: .5, ry: .5 }, style));
      if (O.shape === "line" || O.shape === "arrow") return new F.Path("M 0 0 L 1 1", Object.assign({}, style, { fill: "", kind: O.shape, objectCaching: false }));
      return new F.Rect(Object.assign({ left: x, top: y, width: 1, height: 1 }, style));
    }
    function sizeDraft(o, x0, y0, x1, y1, even) {
      if (o.type === "path") {
        if (even) { const a = Math.round(Math.atan2(y1 - y0, x1 - x0) / (Math.PI / 4)) * Math.PI / 4, d = Math.hypot(x1 - x0, y1 - y0); x1 = x0 + Math.cos(a) * d; y1 = y0 + Math.sin(a) * d; }
        const path = linePath(x0, y0, x1, y1, o.kind === "arrow", o.strokeWidth);
        const n = new F.Path(path, {});
        o.set({ path: n.path, pathOffset: n.pathOffset, width: n.width, height: n.height, left: n.left, top: n.top });
        o.setCoords(); return;
      }
      let w = Math.abs(x1 - x0), h = Math.abs(y1 - y0);
      if (even) w = h = Math.max(w, h);
      const l = x1 < x0 ? x0 - w : x0, t = y1 < y0 ? y0 - h : y0;
      if (o.type === "ellipse") o.set({ left: l, top: t, rx: w / 2, ry: h / 2 });
      else o.set({ left: l, top: t, width: w, height: h });
      o.setCoords();
    }
    function linePath(x0, y0, x1, y1, arrow, sw) {
      let d = `M ${x0} ${y0} L ${x1} ${y1}`;
      if (arrow) {
        const a = Math.atan2(y1 - y0, x1 - x0), s = Math.max(8, sw * 4);
        const p1 = [x1 - s * Math.cos(a - .45), y1 - s * Math.sin(a - .45)], p2 = [x1 - s * Math.cos(a + .45), y1 - s * Math.sin(a + .45)];
        d += ` M ${p1[0]} ${p1[1]} L ${x1} ${y1} L ${p2[0]} ${p2[1]}`;
      }
      return d;
    }
    const finishShape = o => { if (o.type === "rect" && o.width < 2 && o.height < 2) o.set({ width: 60, height: 40 }); };
    // boxes keep their line weight when stretched: the stretch goes into their size
    function bake(o) {
      if (!o || o.group) return;
      if ((o.type === "rect" || o.type === "ellipse") && (o.scaleX !== 1 || o.scaleY !== 1) && o.kind !== "stamp") {
        if (o.type === "rect") o.set({ width: o.width * o.scaleX, height: o.height * o.scaleY, scaleX: 1, scaleY: 1 });
        else o.set({ rx: o.rx * o.scaleX, ry: o.ry * o.scaleY, width: o.rx * o.scaleX * 2, height: o.ry * o.scaleY * 2, scaleX: 1, scaleY: 1 });
        o.setCoords();
      }
      if (o.type === "i-text" && (o.scaleX !== 1 || o.scaleY !== 1) && Math.abs(o.scaleX - o.scaleY) < 1e-3) {
        o.set({ fontSize: Math.round(o.fontSize * o.scaleX * 10) / 10, scaleX: 1, scaleY: 1 }); o.setCoords();
      }
    }

    /* ---------- adding images, signatures and stamps ---------- */
    // the middle of what's visible of the page in view
    function spot() {
      const i = curIndex(), p = pages[i], m = p && mounted.get(p.id);
      if (!m) return null;
      const r = m.el.getBoundingClientRect(), v = scroller.getBoundingClientRect();
      const top = Math.max(r.top, v.top + 70), bottom = Math.min(r.bottom, v.bottom - 70);
      return { p, fc: m.fc, x: dw(p) / 2, y: clamp(((top + bottom) / 2 - r.top) / Z, 40, dh(p) - 40) };
    }
    async function addImageSrc(src, maxW, kind) {
      const s = spot(); if (!s) return;
      const img = await imgEl(src).catch(() => null);
      if (!img) return toast("Couldn't open that image");
      const o = new F.Image(img, { kind: kind || "image" });
      const k = Math.min(1, maxW / img.naturalWidth, (dh(s.p) * .6) / img.naturalHeight);
      o.scale(k);
      o.set({ left: s.x - img.naturalWidth * k / 2, top: s.y - img.naturalHeight * k / 2 });
      place(s.fc, o);
    }
    async function addImageFile(f) {
      if (!f || !isImg(f)) return toast("Choose an image");
      if (f.size > 25e6) return toast("That image is too big. Try one under 25 MB.");
      let src = URL.createObjectURL(f);
      if (!/^image\/(jpeg|png)$/.test(f.type)) {
        const img = await imgEl(src).catch(() => null); if (!img) return toast("Couldn't open that image");
        const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext("2d").drawImage(img, 0, 0);
        src = await blobUrl(c);
      }
      addImageSrc(src, dw(spot() ? spot().p : pages[0]) * .5);
    }
    async function addStamp(label, color) {
      const s = spot(); if (!s) return;
      await loadFonts();
      const text = label === "Date" ? new Date().toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : tr(label).toUpperCase();
      const t = new F.Text(text, { fontFamily: FONTS.sans.css, fontWeight: "bold", fontSize: 16, fill: color, charSpacing: 80, originX: "center", originY: "center", left: 0, top: 1 });
      const w = t.width + 26, h = 34;
      const r = new F.Rect({ width: w, height: h, rx: 6, ry: 6, fill: "", stroke: color, strokeWidth: 2.2, originX: "center", originY: "center", left: 0, top: 0 });
      const g = new F.Group([r, t], { kind: "stamp", angle: -6 });
      g.set({ left: s.x - g.width / 2, top: s.y - g.height / 2 });
      place(s.fc, g);
    }

    /* ---------- the bar above what's selected (or for the tool in hand) ---------- */
    const active = () => { for (const m of mounted.values()) { const o = m.fc.getActiveObject(); if (o) return { o, fc: m.fc, m }; } return null; };
    const kindOf = o => (o.type === "activeSelection" ? "many" : o.kind || (o.type === "i-text" ? "text" : o.type === "image" ? "image" : o.type === "path" ? "ink" : "shape"));
    const dot = (c, act, tip) => `<button type="button" class="ps-dot" data-act="${act}" aria-label="${tip}" data-tip="${tip}"><i style="--c:${c || "transparent"}"${c ? "" : ' class="is-none"'}></i></button>`;
    const btn = (act, icon, tip, on, bad) => `<button type="button" class="ps-ib${on ? " is-on" : ""}${bad ? " is-bad" : ""}" data-act="${act}" aria-label="${tip}" data-tip="${tip}">${ic(icon)}</button>`;
    const sep = '<span class="ps-sep"></span>';
    const common = `${sep}${btn("dup", "copy", "Duplicate")}${btn("del", "trash", "Delete", false, true)}`;
    function paintCtx() {
      const a = active();
      let h = "";
      if (a) {
        const o = a.o, k = kindOf(o);
        if (k === "text") {
          const key = fontKey(o.fontFamily);
          h = `<button type="button" class="ps-sel" data-act="font">${FONTS[key].label}${ic("chevd")}</button><button type="button" class="ps-sel" data-act="size" data-no-i18n>${+o.fontSize.toFixed(1)}${ic("chevd")}</button>${sep}
            ${btn("bold", "bold", "Bold", o.fontWeight === "bold")}${btn("italic", "italic", "Italic", o.fontStyle === "italic")}${dot(o.fill, "color", "Colour")}${common}`;
        } else if (k === "highlight") h = HL_COLORS.map(c => `<button type="button" class="ps-dot${hlColor(o) === c ? " is-on" : ""}" data-act="hl" data-c="${c}" aria-label="Colour"><i style="--c:${c}"></i></button>`).join("") + common;
        else if (k === "ink") h = `${dot(o.stroke, "ink", "Colour")}${strokes(o.strokeWidth, "inkw")}${common}`;
        else if (k === "shape" || k === "line" || k === "arrow") h = `${dot(o.stroke, "stroke", "Line colour")}${k === "shape" ? dot(o.fill, "fill", "Fill") : ""}${strokes(o.strokeWidth, "sw")}${common}`;
        else if (k === "redact") h = `<span class="ps-note">Removed for good when you download</span>${common}`;
        else h = `${btn("front", "front", "Bring to front")}${btn("back", "back", "Send to back")}${common}`;
      } else if (tool === "text") h = `<span class="ps-note">Click anywhere to add text, or click a line of the PDF to change it</span>`;
      else if (tool === "highlight") h = HL_COLORS.map(c => `<button type="button" class="ps-dot${O.hl === c ? " is-on" : ""}" data-act="hl" data-c="${c}" aria-label="Colour"><i style="--c:${c}"></i></button>`).join("") + `<span class="ps-note">Drag over text</span>`;
      else if (tool === "draw") h = `${dot(O.ink, "ink", "Colour")}${strokes(O.inkW, "inkw")}`;
      else if (tool === "shape") h = `${[["rect", "square", "Box"], ["ellipse", "ellipse", "Circle"], ["line", "line", "Line"], ["arrow", "arrow", "Arrow"]].map(([k, i, l]) => btn("shape:" + k, i, l, O.shape === k)).join("")}${sep}${dot(O.stroke, "stroke", "Line colour")}${O.shape === "rect" || O.shape === "ellipse" ? dot(O.fill, "fill", "Fill") : ""}${strokes(O.sw, "sw")}`;
      else if (tool === "redact") h = `<span class="ps-note">Draw a box over anything you want gone. What's under it is removed for good when you download.</span>`;
      else if (tool === "stamp") h = STAMPS.map(([l, c]) => `<button type="button" class="ps-stamp" data-act="stamp" data-l="${l}" data-c="${c}" style="--c:${c}">${l}</button>`).join("") + `<button type="button" class="ps-stamp" data-act="stamp" data-l="Date" data-c="#1d1e22" style="--c:#1d1e22">Date</button>`;
      ctxEl.innerHTML = h;
      ctxEl.hidden = !h;
      ctxEl.dataset.mode = a ? "sel" : "tool";
      placeCtx();
    }
    const hlColor = o => (o.type === "group" ? o.getObjects()[0].fill : o.fill);
    const strokes = (cur, act) => [1, 2, 4].map(w => `<button type="button" class="ps-stroke${Math.abs(cur - w) < .3 ? " is-on" : ""}" data-act="${act}" data-w="${w}" aria-label="Line weight ${w}"><i style="height:${[0, 1.5, 3, 0, 5][w]}px"></i></button>`).join("");
    function placeCtx() {
      if (ctxEl.hidden) return;
      const er = ed.getBoundingClientRect(), phone = innerWidth < 720;
      const cw = ctxEl.offsetWidth, ch = ctxEl.offsetHeight;
      const a = active();
      let x, y;
      if (a && !phone) {
        const r = a.m.el.getBoundingClientRect(), b = a.o.getBoundingRect();
        x = r.left - er.left + b.left + b.width / 2 - cw / 2;
        y = r.top - er.top + b.top - ch - 44;
        if (y < 74) y = r.top - er.top + b.top + b.height + 14;
        if (y > er.height - ch - 70) y = 74;
      } else { x = (er.width - cw) / 2; y = phone ? er.height - ch - 128 : 74; }
      ctxEl.style.left = clamp(x, 10, er.width - cw - 10) + "px";
      ctxEl.style.top = clamp(y, 10, er.height - ch - 10) + "px";
    }
    ctxEl.addEventListener("pointerdown", e => e.preventDefault());   // keeps text editing going
    ctxEl.addEventListener("click", e => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const act = b.dataset.act, a = active(), o = a && a.o;
      const set = (props, remember_) => {
        if (o) {
          const each = o.type === "activeSelection" || (o.type === "group" && o.kind === "highlight") ? o.getObjects() : [o];
          each.forEach(x => { if (o.isEditing && o.getSelectedText && o.selectionStart !== o.selectionEnd && ("fill" in props || "fontWeight" in props || "fontStyle" in props)) o.setSelectionStyles(props); else x.set(props); if (x.initDimensions) x.initDimensions(); x.setCoords(); });
          if (o.type === "path" && "strokeWidth" in props && (o.kind === "arrow")) {}
          a.fc.requestRenderAll(); changed();
        }
        if (remember_) { Object.assign(O, remember_); remember(); }
        paintCtx();
      };
      if (act === "dup") return duplicate();
      if (act === "del") return removeSel();
      if (act === "front" && o) { a.fc.bringToFront(o); a.fc.requestRenderAll(); return changed(); }
      if (act === "back" && o) { a.fc.sendToBack(o); a.fc.getObjects().filter(x => x.kind === "cover").forEach(c => a.fc.sendToBack(c)); a.fc.requestRenderAll(); return changed(); }
      if (act === "bold") return set({ fontWeight: o && o.fontWeight === "bold" ? "normal" : "bold" }, { bold: !(o && o.fontWeight === "bold") });
      if (act === "italic") return set({ fontStyle: o && o.fontStyle === "italic" ? "normal" : "italic" }, { italic: !(o && o.fontStyle === "italic") });
      if (act === "font") return menu(b, Object.entries(FONTS).map(([k, f]) => [f.label, k, fontKey(o.fontFamily) === k]), k => set({ fontFamily: FONTS[k].css }, { font: k }));
      if (act === "size") return menu(b, SIZES.map(s => [String(s), s, Math.abs(o.fontSize - s) < .05]), s => set({ fontSize: s }, { size: s }), true);
      if (act === "color") return swatches(b, TEXT_COLORS, o.fill, c => set({ fill: c }, { color: c }));
      if (act === "hl") { const c = b.dataset.c; if (o) set({ fill: c }, { hl: c }); else { O.hl = c; remember(); paintCtx(); } return; }
      if (act === "ink") return swatches(b, SHAPE_COLORS, o ? o.stroke : O.ink, c => { if (o) set({ stroke: c }, { ink: c }); else { O.ink = c; remember(); mounted.forEach(m => applyTool(m.fc)); paintCtx(); } });
      if (act === "inkw") { const w = +b.dataset.w; if (o) set({ strokeWidth: w }, { inkW: w }); else { O.inkW = w; remember(); mounted.forEach(m => applyTool(m.fc)); paintCtx(); } return; }
      if (act === "stroke") return swatches(b, SHAPE_COLORS, o ? o.stroke : O.stroke, c => (o ? set({ stroke: c }, { stroke: c }) : (Object.assign(O, { stroke: c }), remember(), paintCtx())));
      if (act === "fill") return swatches(b, ["", "#ffffff", "#fff3c4", "#dcebff", "#ffe0e0", "#1d1e22"], o ? o.fill : O.fill, c => (o ? set({ fill: c }, { fill: c }) : (Object.assign(O, { fill: c }), remember(), paintCtx())));
      if (act === "sw") {
        const w = +b.dataset.w;
        if (o && (o.kind === "arrow" || o.kind === "line")) { reline(o, w); a.fc.requestRenderAll(); changed(); O.sw = w; remember(); return paintCtx(); }
        return o ? set({ strokeWidth: w }, { sw: w }) : (O.sw = w, remember(), paintCtx());
      }
      if (act.startsWith("shape:")) { O.shape = act.slice(6); remember(); return paintCtx(); }
      if (act === "stamp") return addStamp(b.dataset.l, b.dataset.c);
    });
    // an arrow's head grows with its line
    function reline(o, w) {
      const pts = o.path.filter(c => c[0] === "M" || c[0] === "L").slice(0, 2).map(c => [c[1], c[2]]);
      const m = o.calcOwnMatrix();
      const [a, b] = pts.map(([x, y]) => F.util.transformPoint({ x: x - o.pathOffset.x, y: y - o.pathOffset.y }, m));
      const n = new F.Path(linePath(a.x, a.y, b.x, b.y, o.kind === "arrow", w), {});
      o.set({ path: n.path, pathOffset: n.pathOffset, width: n.width, height: n.height, left: n.left, top: n.top, angle: 0, scaleX: 1, scaleY: 1, strokeWidth: w });
      o.setCoords();
    }

    /* ---------- small menus ---------- */
    let menuEl = null;
    function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; $$(".ps-sel.is-open", ed).forEach(b => b.classList.remove("is-open")); } }
    function openMenuAt(anchor, el) {
      closeMenu();
      menuEl = el; document.body.appendChild(el);
      anchor.classList.add("is-open");
      const r = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
      let top = r.bottom + 6; if (top + h > innerHeight - 8) top = r.top - h - 6;
      el.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + "px";
      el.style.top = Math.max(8, top) + "px";
      el.addEventListener("pointerdown", e => e.preventDefault());
    }
    function menu(anchor, items, pickIt, scrollToOn) {
      const el = document.createElement("div"); el.className = "ps-menu"; el.setAttribute("role", "menu");
      el.innerHTML = items.map(([l, v, on, sub], i) => `<button type="button" role="menuitem" class="${on ? "is-on" : ""}${sub ? " ps-mi" : ""}" data-i="${i}">${sub ? `<span>${l}<small>${sub}</small></span>` : l}</button>`).join("");
      el.addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (!b) return; closeMenu(); pickIt(items[+b.dataset.i][1]); });
      openMenuAt(anchor, el);
      if (scrollToOn) { const on = el.querySelector(".is-on"); if (on) el.scrollTop = on.offsetTop - el.clientHeight / 2 + 17; }
    }
    function swatches(anchor, colors, cur, pickIt) {
      const el = document.createElement("div"); el.className = "ps-menu is-swatch";
      el.innerHTML = colors.map(c => `<button type="button" class="${(cur || "") === c ? "is-on" : ""}" data-c="${c}" aria-label="${c || "None"}"><i style="--c:${c || "transparent"}"${c ? "" : ' class="is-none"'}></i></button>`).join("");
      el.addEventListener("click", e => { const b = e.target.closest("[data-c]"); if (!b) return; closeMenu(); pickIt(b.dataset.c); });
      openMenuAt(anchor, el);
    }
    document.addEventListener("pointerdown", e => { if (menuEl && !menuEl.contains(e.target) && !e.target.closest(".is-open")) closeMenu(); });

    /* ---------- editing the selection ---------- */
    function removeSel() {
      const a = active(); if (!a) return;
      if (a.o.isEditing) return;
      const list = a.o.type === "activeSelection" ? a.o.getObjects() : [a.o];
      a.fc.discardActiveObject(); list.forEach(o => a.fc.remove(o)); a.fc.requestRenderAll(); changed(); paintCtx();
    }
    function duplicate() {
      const a = active(); if (!a) return;
      a.o.clone(c => {
        a.fc.discardActiveObject();
        c.set({ left: c.left + 12, top: c.top + 12 });
        if (c.type === "activeSelection") { c.canvas = a.fc; c.forEachObject(x => a.fc.add(x)); c.setCoords(); }
        else a.fc.add(c);
        a.fc.setActiveObject(c); a.fc.requestRenderAll(); changed();
      }, PROPS);
    }

    /* ---------- undo and redo ---------- */
    let undoStack = [], redoStack = [], snapT = 0, cleanState = "";
    const flush = () => mounted.forEach((m, id) => { const p = pageById(id); if (p) { const o = objsOf(m.fc), was = JSON.stringify(p.objs); p.objs = o; if (JSON.stringify(o) !== was) { p.v++; } } });
    const state = () => JSON.stringify(pages.map(p => ({ id: p.id, src: p.src, num: p.num, orot: p.orot, rot: p.rot, w: p.w, h: p.h, kind: p.kind, img: p.img, objs: p.objs, v: p.v })));
    function snapshot(reset) {
      flush();
      const s = state();
      if (!reset && undoStack[undoStack.length - 1] === s) return;
      undoStack.push(s); if (undoStack.length > 80) undoStack.splice(1, 1);
      redoStack = [];
      ready = null;
      paintHist();
    }
    // while text is being typed the step waits: leaving the text box saves it as one step
    const typing = () => { const a = active(); return !!(a && a.o.isEditing); };
    const changed = () => { clearTimeout(snapT); snapT = setTimeout(() => { if (!typing()) snapshot(); }, 60); };
    function restore(s) {
      const sel = curIndex();
      unmountAll();
      pages = JSON.parse(s);
      layout();
      mountVisible();
      ready = null; paintHist(); paintCtx(); if (!sheet.hidden) paintSheet();
      return sel;
    }
    function undo() { clearTimeout(snapT); snapshot(); if (undoStack.length < 2) return; redoStack.push(undoStack.pop()); const r = redoStack; restore(undoStack[undoStack.length - 1]); redoStack = r; paintHist(); }
    function redo() { if (!redoStack.length) return; const s = redoStack.pop(); undoStack.push(s); const r = redoStack; restore(s); redoStack = r; paintHist(); }
    const paintHist = () => { $("[data-act=undo]", ed).disabled = undoStack.length < 2; $("[data-act=redo]", ed).disabled = !redoStack.length; };

    /* ---------- the top and bottom bars ---------- */
    ed.addEventListener("click", e => {
      const b = e.target.closest("[data-act]");
      if (!b || b.closest(".ps-ctx") || b.closest(".ps-sheet")) return;
      const act = b.dataset.act;
      if (act === "close") closeEditor();
      else if (act === "undo") undo();
      else if (act === "redo") redo();
      else if (act === "download") download();
      else if (act === "dlmenu") dlMenu(b);
      else if (act === "pages") openSheet();
      else if (act === "prev") goTo(here() - 1, true);
      else if (act === "next") goTo(here() + 1, true);
      else if (act === "zin") stepZoom(1);
      else if (act === "zout") stepZoom(-1);
      else if (act === "zmenu") menu(b, [["Fit width", "w"], ["Fit page", "p"], ...[50, 75, 100, 125, 150, 200].map(z => [z + "%", z, Math.abs(Z / PT * 100 - z) < .5])], v => {
        const i = curIndex();
        if (v === "w") { fitWidth(); autoFit = true; layout(); } else if (v === "p") { fitPage(); autoFit = false; layout(); } else { Z = v / 100 * PT; autoFit = false; layout(); }
        goTo(i); rerenderSoon();
      });
    });
    function dlMenu(anchor) {
      menu(anchor, [
        ["Standard", false, !O.small, "Text stays text. Best quality."],
        ["Smaller file", true, O.small, "Pages become images. Good for email."]
      ], v => { O.small = v; remember(); paintDl(); ready = null; });
    }
    const paintDl = () => { $("[data-dl-label]", ed).textContent = tr(O.small ? "Download smaller" : "Download"); };
    paintDl();

    /* ---------- keys ---------- */
    document.addEventListener("keydown", e => {
      if (ed.hidden || document.querySelector(".ps-modal")) return;
      const a = active();
      if (a && a.o.isEditing) { if (e.key === "Escape") { a.o.exitEditing(); a.fc.requestRenderAll(); } return; }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
      const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      if (mod && k === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
      if (mod && k === "y") { e.preventDefault(); redo(); return; }
      if (mod && k === "d") { e.preventDefault(); duplicate(); return; }
      if (mod && (k === "=" || k === "+")) { e.preventDefault(); stepZoom(1); return; }
      if (mod && k === "-") { e.preventDefault(); stepZoom(-1); return; }
      if (mod && k === "s") { e.preventDefault(); download(); return; }
      if (mod) return;
      if ((k === "delete" || k === "backspace") && a) { e.preventDefault(); removeSel(); return; }
      if (k === "escape") { if (a) { a.fc.discardActiveObject(); a.fc.requestRenderAll(); paintCtx(); } else if (!sheet.hidden) closeSheet(); else setTool("select"); return; }
      if (a && k.startsWith("arrow")) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1, o = a.o;
        o.set({ left: o.left + (k === "arrowleft" ? -d : k === "arrowright" ? d : 0), top: o.top + (k === "arrowup" ? -d : k === "arrowdown" ? d : 0) });
        o.setCoords(); a.fc.requestRenderAll(); changed(); return;
      }
      if (!a && sheet.hidden && (k === "arrowright" || k === "arrowleft")) { e.preventDefault(); goTo(here() + (k === "arrowright" ? 1 : -1), true); return; }
      const t = TOOLS.find(x => x[3] && x[3].toLowerCase() === k);
      if (t && sheet.hidden) setTool(t[0]);
    });

    // dropping files on the open editor adds their pages
    let dragDepth = 0;
    ed.addEventListener("dragenter", e => { if (![...(e.dataTransfer.types || [])].includes("Files")) return; e.preventDefault(); dragDepth++; coverEl.hidden = false; });
    ed.addEventListener("dragover", e => { if ([...(e.dataTransfer.types || [])].includes("Files")) e.preventDefault(); });
    ed.addEventListener("dragleave", () => { if (--dragDepth <= 0) { dragDepth = 0; coverEl.hidden = true; } });
    ed.addEventListener("drop", async e => {
      e.preventDefault(); dragDepth = 0; coverEl.hidden = true;
      const f = [...(e.dataTransfer.files || [])]; if (!f.length) return;
      // a single image dropped on the page goes onto the page; anything else adds pages
      if (f.length === 1 && isImg(f[0]) && sheet.hidden) return addImageFile(f[0]);
      busy("Adding pages…"); const n = await addFiles(f); busy(false);
      if (n) { layout(); snapshot(); if (!sheet.hidden) paintSheet(); toast(n === 1 ? "1 page added" : `${n} pages added`); }
    });

    /* ---------- the pages sheet: reorder, turn, copy, delete, take out ---------- */
    let selPages = new Set(), lastPick = null;
    const thumbCache = new Map();                        // page id -> { key, url }
    function openSheet(hint) {
      flush();
      mounted.forEach(m => { m.fc.discardActiveObject(); });
      selPages = new Set(); lastPick = null;
      sheet.hidden = false; ctxEl.hidden = true;
      sheet.dataset.hint = hint || "";
      paintSheet();
      if (hint) toast(hint);
    }
    function closeSheet() { sheet.hidden = true; layout(); mountVisible(); paintCtx(); }
    function paintSheet() {
      const sel = selPages.size;
      sheet.innerHTML = `
        <div class="ps-sh-top">
          <h2>Pages<small data-no-i18n>${pages.length}</small></h2>
          <button type="button" class="btn" data-sh="blank" aria-label="Blank page">${ic("blank")}<span>Blank page</span></button>
          <button type="button" class="btn" data-sh="add" aria-label="Add PDF">${ic("plus")}<span>Add PDF</span></button>
          <button type="button" class="btn btn-dark" data-sh="done">Done</button>
        </div>
        <div class="ps-grid" data-grid>${pages.map((p, i) => `<div class="ps-card${selPages.has(p.id) ? " is-sel" : ""}" data-pid="${p.id}"><div class="ps-th"><i style="aspect-ratio:${dw(p)} / ${dh(p)};width:${dw(p) >= dh(p) ? "100%" : "auto"};height:${dw(p) >= dh(p) ? "auto" : "100%"}"></i>
          <div class="ps-quick"><button type="button" data-q="rotr" aria-label="Turn right" data-tip="Turn right">${ic("rotr")}</button><button type="button" data-q="del" aria-label="Delete page" data-tip="Delete page">${ic("trash")}</button></div></div><span data-no-i18n>${i + 1}</span></div>`).join("")}</div>
        <div class="ps-float ps-sh-bar" data-shbar>${sel ? `<b>${sel === 1 ? "1 page selected" : `${sel} pages selected`}</b>
          <button type="button" class="ps-pill" data-sh="rotl">${ic("rotl")}<span>Left</span></button><button type="button" class="ps-pill" data-sh="rotr">${ic("rotr")}<span>Right</span></button>
          <button type="button" class="ps-pill" data-sh="dup">${ic("copy")}<span>Duplicate</span></button><button type="button" class="ps-pill" data-sh="extract">${ic("download")}<span>Extract</span></button>
          <button type="button" class="ps-pill is-bad" data-sh="del">${ic("trash")}<span>Delete</span></button><span class="ps-sep"></span><button type="button" class="ps-pill" data-sh="none">Clear</button>`
          : `<span class="ps-note">${matchMedia("(pointer: coarse)").matches ? "Tap pages to select them. Press and hold to drag." : "Click pages to select them. Drag to reorder."}</span><button type="button" class="ps-pill" data-sh="all">Select all</button>`}</div>`;
      const gen = ++sheetGen;
      (async () => {
        for (const card of $$(".ps-card", sheet)) {
          if (gen !== sheetGen) return;
          const u = await thumb(pageById(card.dataset.pid));
          const i = card.querySelector(".ps-th > i"); if (!u || !i || !card.isConnected) continue;
          const img = new Image(); img.src = u; img.alt = ""; img.draggable = false;
          img.style.cssText = i.style.cssText; img.style.aspectRatio = ""; i.replaceWith(img);
        }
      })();
    }
    let sheetGen = 0;
    function paintSheetBar() { const g = $("[data-grid]", sheet); const st = g ? g.scrollTop : 0; paintSheet(); const g2 = $("[data-grid]", sheet); if (g2) g2.scrollTop = st; }

    // a small picture of a page, with what's been added on it
    async function thumb(p) {
      if (!p) return null;
      const key = `${p.rot}:${p.v}:${p.objs.length}:${JSON.stringify(p.objs).length}`;
      const c0 = thumbCache.get(p.id); if (c0 && c0.key === key) return c0.url;
      const W = 240, k = W / Math.max(dw(p), dh(p)) * 1.2;
      const c = document.createElement("canvas"); c.width = Math.round(dw(p) * k); c.height = Math.round(dh(p) * k);
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
      try {
        if (p.kind === "pdf") {
          const pg = await sources[p.src].doc.getPage(p.num);
          await pg.render({ canvas: c, viewport: pg.getViewport({ scale: k, rotation: (p.orot + p.rot) % 360 }), background: "#ffffff" }).promise;
        } else if (p.kind === "img") drawTurned(x, await imgEl(p.img), c.width, c.height, p.rot);
        if (p.objs.length) {
          await loadFonts();
          const under = document.createElement("canvas"); under.width = c.width; under.height = c.height; under.getContext("2d").drawImage(c, 0, 0);
          const sc = new F.StaticCanvas(null, { width: c.width, height: c.height, enableRetinaScaling: false });
          sc.backgroundImage = new F.Image(under, { scaleX: 1 / k, scaleY: 1 / k, objectCaching: false });
          (await enliven(p.objs)).forEach(o => sc.add(o));
          sc.setZoom(k); sc.renderAll();
          x.drawImage(sc.getElement(), 0, 0); sc.dispose();
        }
      } catch (e) {}
      const u = c.toDataURL("image/jpeg", .82);
      thumbCache.set(p.id, { key, url: u });
      return u;
    }

    // turning a page turns what's on it with it
    async function turnPage(p, by) {
      const W = dw(p), H = dh(p);
      const list = await enliven(p.objs);
      // a quarter turn right maps (x, y) to (H - y, x)
      const m = by === 90 ? [0, 1, -1, 0, H, 0] : by === -90 ? [0, -1, 1, 0, 0, W] : [-1, 0, 0, -1, W, H];
      list.forEach(o => {
        const t = F.util.multiplyTransformMatrices(m, o.calcTransformMatrix());
        F.util.applyTransformToObject(o, t);
        o.setCoords();
      });
      p.rot = ((p.rot + by) % 360 + 360) % 360;
      p.objs = list.map(o => o.toObject(PROPS));
      p.v++;
    }

    sheet.addEventListener("click", async e => {
      const q = e.target.closest("[data-q]");
      if (q) {
        const p = pageById(q.closest("[data-pid]").dataset.pid);
        if (q.dataset.q === "rotr") { await turnPage(p, 90); redrawPage(p); snapshot(); paintSheetBar(); }
        else if (q.dataset.q === "del") delPages([p.id]);
        return;
      }
      const b = e.target.closest("[data-sh]"); if (!b) return;
      const act = b.dataset.sh, ids = pages.filter(p => selPages.has(p.id)).map(p => p.id);
      if (act === "done") return closeSheet();
      if (act === "all") { selPages = new Set(pages.map(p => p.id)); return paintSheetBar(); }
      if (act === "none") { selPages.clear(); return paintSheetBar(); }
      if (act === "blank") {
        const i = ids.length ? pages.findIndex(p => p.id === ids[ids.length - 1]) + 1 : pages.length;
        const ref = pages[Math.max(0, i - 1)] || { w: 595.28, h: 841.89 };
        pages.splice(i, 0, { id: uid(), src: -1, num: 0, orot: 0, rot: 0, w: dw(ref), h: dh(ref), kind: "blank", objs: [], v: 0 });
        layout(); snapshot(); return paintSheetBar();
      }
      if (act === "add") return pick(PDF_OR_IMG, true, async f => {
        const i = ids.length ? pages.findIndex(p => p.id === ids[ids.length - 1]) + 1 : pages.length;
        busy("Adding pages…"); const n = await addFiles(f, i); busy(false);
        if (n) { layout(); snapshot(); paintSheetBar(); toast(n === 1 ? "1 page added" : `${n} pages added`); }
      });
      if (!ids.length) return;
      if (act === "rotl" || act === "rotr") { for (const id of ids) { const p = pageById(id); await turnPage(p, act === "rotl" ? -90 : 90); redrawPage(p); } snapshot(); return paintSheetBar(); }
      if (act === "dup") {
        const last = pages.findIndex(p => p.id === ids[ids.length - 1]);
        const copies = ids.map(id => { const p = pageById(id); return Object.assign({}, p, { id: uid(), objs: JSON.parse(JSON.stringify(p.objs)), v: 0 }); });
        pages.splice(last + 1, 0, ...copies);
        selPages = new Set(copies.map(c => c.id));
        layout(); snapshot(); return paintSheetBar();
      }
      if (act === "extract") return download(ids);
      if (act === "del") return delPages(ids);
    });
    function delPages(ids) {
      if (ids.length >= pages.length) return toast("A PDF needs at least one page");
      ids.forEach(id => { unmount(id); selPages.delete(id); thumbCache.delete(id); });
      pages = pages.filter(p => !ids.includes(p.id));
      layout(); snapshot(); paintSheetBar();
      toast(ids.length === 1 ? "Page deleted. Undo brings it back." : `${ids.length} pages deleted. Undo brings them back.`);
    }

    // picking and dragging cards
    let cardDrag = null;
    sheet.addEventListener("pointerdown", e => {
      const card = e.target.closest(".ps-card"); if (!card || e.target.closest("[data-q]") || e.button > 0) return;
      cardDrag = { id: card.dataset.pid, x: e.clientX, y: e.clientY, on: false, card, pid: e.pointerId, touch: e.pointerType === "touch" };
    });
    sheet.addEventListener("pointermove", e => {
      const d = cardDrag; if (!d) return;
      if (!d.on) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return;
        if (d.touch && !d.long) { cardDrag = null; return; }        // a swipe scrolls on a phone
        d.on = true;
        if (!selPages.has(d.id)) { selPages = new Set([d.id]); $$(".ps-card", sheet).forEach(c => c.classList.toggle("is-sel", c.dataset.pid === d.id)); }
        $$(".ps-card.is-sel", sheet).forEach(c => c.classList.add("is-drag"));
        const img = d.card.querySelector(".ps-th img, .ps-th i");
        d.ghost = document.createElement("div"); d.ghost.className = "ps-ghost";
        d.ghost.innerHTML = (img && img.tagName === "IMG" ? `<img src="${img.src}" alt="">` : "<i style='aspect-ratio:1/1.414'></i>") + (selPages.size > 1 ? `<b>${selPages.size}</b>` : "");
        document.body.appendChild(d.ghost);
        d.mark = document.createElement("i"); d.mark.className = "ps-mark"; $("[data-grid]", sheet).appendChild(d.mark);
        try { sheet.setPointerCapture(d.pid); } catch (er) {}
      }
      e.preventDefault();
      d.ghost.style.left = e.clientX - 60 + "px"; d.ghost.style.top = e.clientY - 70 + "px";
      // where it would land: before the card under the pointer, or after it on its right half
      const g = $("[data-grid]", sheet), gr = g.getBoundingClientRect();
      const cards = $$(".ps-card", sheet);
      let at = cards.length, ref = null, after = false;
      for (let i = 0; i < cards.length; i++) {
        const r = cards[i].getBoundingClientRect();
        if (e.clientY < r.top - 13) { at = i; ref = cards[i]; break; }
        if (e.clientY <= r.bottom + 13 && e.clientX < r.left + r.width / 2) { at = i; ref = cards[i]; break; }
        if (e.clientY <= r.bottom + 13) { at = i + 1; ref = cards[i]; after = true; }
      }
      d.at = at;
      if (ref) {
        const r = ref.getBoundingClientRect();
        Object.assign(d.mark.style, { left: (after ? r.right + 7 : r.left - 10) - gr.left + g.scrollLeft + "px", top: r.top - gr.top + g.scrollTop + 10 + "px", height: r.height - 20 + "px" });
      }
      // scroll near the edges
      if (e.clientY > gr.bottom - 50) g.scrollTop += 12; else if (e.clientY < gr.top + 50) g.scrollTop -= 12;
    });
    let longT = 0;
    sheet.addEventListener("pointerdown", e => {
      // on a phone, press and hold to drag
      if (e.pointerType !== "touch" || !cardDrag) return;
      clearTimeout(longT); longT = setTimeout(() => { if (cardDrag && !cardDrag.on) { cardDrag.long = true; if (navigator.vibrate) navigator.vibrate(10); } }, 350);
    });
    const endDrag = e => {
      clearTimeout(longT);
      const d = cardDrag; cardDrag = null; if (!d) return;
      if (!d.on) {
        if (e.type === "pointercancel") return;
        // a click picks: shift for a run, ctrl or cmd (or any tap on a phone) to add or take away
        const id = d.id;
        if (e.shiftKey && lastPick) {
          const a = pages.findIndex(p => p.id === lastPick), b = pages.findIndex(p => p.id === id);
          pages.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(p => selPages.add(p.id));
        } else if (e.metaKey || e.ctrlKey || d.touch) {
          selPages.has(id) ? selPages.delete(id) : selPages.add(id);
        } else if (selPages.size === 1 && selPages.has(id)) selPages.clear();
        else selPages = new Set([id]);
        lastPick = id;
        return paintSheetBar();
      }
      d.ghost.remove(); d.mark.remove();
      const moving = pages.filter(p => selPages.has(p.id));
      const before = pages.slice(0, d.at).filter(p => !selPages.has(p.id)).length;
      const rest = pages.filter(p => !selPages.has(p.id));
      rest.splice(before, 0, ...moving);
      const same = rest.every((p, i) => p === pages[i]);
      pages = rest;
      if (!same) { layout(); snapshot(); }
      paintSheetBar();
    };
    sheet.addEventListener("pointerup", endDrag);
    sheet.addEventListener("pointercancel", endDrag);
    sheet.addEventListener("dblclick", e => {
      const card = e.target.closest(".ps-card"); if (!card) return;
      const i = pages.findIndex(p => p.id === card.dataset.pid);
      closeSheet(); requestAnimationFrame(() => goTo(i));
    });

    /* ---------- signatures ---------- */
    const loadSigs = () => { try { return JSON.parse(localStorage.getItem(SIG_KEY)) || []; } catch (e) { return []; } };
    function signDialog() {
      const saved = loadSigs();
      let mode = saved.length ? "saved" : "draw", ink = "#1d1e22", font = 0;
      const m = dialog("Add your signature", `
        <div class="ps-tabs" role="tablist">${saved.length ? '<button type="button" data-tab="saved">Saved</button>' : ""}<button type="button" data-tab="draw">Draw</button><button type="button" data-tab="type">Type</button><button type="button" data-tab="upload">Upload</button></div>
        <div data-pane></div>
        <label class="ps-check" data-keepwrap><input type="checkbox" data-keep checked> Save on this device for next time</label>`,
        [["Cancel", "no"], ["Add signature", "yes", true]], async v => {
          if (v !== "yes") return;
        }, "is-sign");
      const pane = $("[data-pane]", m), add = $("[data-v=yes]", m);
      add.closest("footer").classList.add("ps-keep");
      $("[data-v=no]", m).addEventListener("click", () => m.close(null));
      let pad = null, typed = "", up = null;
      const inks = () => [["#1d1e22", "Black ink"], ["#1f4fd1", "Blue ink"]].map(([c, l]) => `<button type="button" class="ps-dot${ink === c ? " is-on" : ""}" data-ink="${c}" aria-label="${l}" data-tip="${l}"><i style="--c:${c}"></i></button>`).join("");
      function paint() {
        $$("[data-tab]", m).forEach(b => b.classList.toggle("is-on", b.dataset.tab === mode));
        $("[data-keepwrap]", m).hidden = mode === "saved";
        if (mode === "saved") {
          pane.innerHTML = `<div class="ps-saved">${loadSigs().map((s, i) => `<div><button type="button" class="ps-use" data-use="${i}"><img src="${s}" alt="Signature ${i + 1}"></button><button type="button" class="ps-x" data-rm="${i}" aria-label="Remove">${ic("close")}</button></div>`).join("")}</div>`;
          add.hidden = true;
        } else if (mode === "draw") {
          add.hidden = false;
          pane.innerHTML = `<div class="ps-pad"><canvas></canvas><span class="ps-pad-hint">Sign above the line</span></div>
            <div class="ps-pad-tools">${inks()}<button type="button" class="ps-pill" data-clear>Clear</button></div>`;
          pad = drawPad($("canvas", pane), () => ink);
        } else if (mode === "type") {
          add.hidden = false;
          pane.innerHTML = `<input class="ps-input" data-typed placeholder="Type your name" aria-label="Your name" autocomplete="name" value="${typed.replace(/"/g, "&quot;")}">
            <div class="ps-fonts">${SIG_FONTS.map((f, i) => `<button type="button" data-font="${i}" class="${i === font ? "is-on" : ""}" style="font-family:'${f}', cursive;color:${ink}" data-no-i18n>${typed || tr("Your name")}</button>`).join("")}</div>
            <div class="ps-pad-tools">${inks()}</div>`;
          loadSigFonts();
          const inp = $("[data-typed]", pane); inp.focus();
          inp.addEventListener("input", () => { typed = inp.value; $$("[data-font]", pane).forEach(b => { b.textContent = typed || tr("Your name"); }); });
        } else {
          add.hidden = false;
          pane.innerHTML = `<div class="ps-pad" style="display:grid;place-items:center;cursor:pointer" data-up>${up ? `<img src="${up}" alt="" style="max-width:90%;max-height:80%">` : `<span style="color:#6b6e76;font-size:13px">Choose a photo of your signature on white paper</span>`}</div>`;
        }
      }
      m.addEventListener("click", async e => {
        const t = e.target.closest("[data-tab]"); if (t) { mode = t.dataset.tab; paint(); return; }
        const ik = e.target.closest("[data-ink]"); if (ik) { ink = ik.dataset.ink; $$("[data-ink]", m).forEach(b => b.classList.toggle("is-on", b === ik)); if (pad) pad.recolor(); $$("[data-font]", m).forEach(b => { b.style.color = ink; }); return; }
        if (e.target.closest("[data-clear]")) { if (pad) pad.clear(); return; }
        const f = e.target.closest("[data-font]"); if (f) { font = +f.dataset.font; $$("[data-font]", m).forEach(b => b.classList.toggle("is-on", b === f)); return; }
        const u = e.target.closest("[data-use]"); if (u) { m.close(null); return addImageSrc(await toBlobUrl(loadSigs()[+u.dataset.use]), 170, "sign"); }
        const rm = e.target.closest("[data-rm]"); if (rm) { const s = loadSigs(); s.splice(+rm.dataset.rm, 1); store(SIG_KEY, s); if (!s.length) { mode = "draw"; $("[data-tab=saved]", m) && $("[data-tab=saved]", m).remove(); } paint(); return; }
        if (e.target.closest("[data-up]")) pick("image/*", false, async files => { up = await cleanSignature(files[0]); paint(); });
      });
      add.addEventListener("click", async () => {
        let c = null;
        if (mode === "draw") { if (!pad || pad.empty()) return toast("Sign in the box first"); c = pad.trimmed(); }
        else if (mode === "type") { if (!typed.trim()) return toast("Type your name first"); await loadSigFonts(); c = typedSignature(typed.trim(), SIG_FONTS[font], ink); }
        else if (mode === "upload") { if (!up) return toast("Choose a photo first"); c = await canvasOf(up); }
        if (!c) return;
        const data = c.toDataURL("image/png");
        if ($("[data-keep]", m).checked) { const s = loadSigs().filter(x => x !== data); s.unshift(data); store(SIG_KEY, s.slice(0, 4)); }
        m.close(null);
        addImageSrc(await toBlobUrl(data), 170, "sign");
      });
      paint();
    }
    const toBlobUrl = async data => URL.createObjectURL(await (await fetch(data)).blob());
    const canvasOf = async src => { const i = await imgEl(src); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext("2d").drawImage(i, 0, 0); return c; };
    // a drawing pad with smooth strokes
    function drawPad(c, inkOf) {
      const dpr = Math.min(devicePixelRatio || 1, 3), r = c.getBoundingClientRect();
      c.width = r.width * dpr; c.height = r.height * dpr;
      const x = c.getContext("2d"); x.scale(dpr, dpr); x.lineCap = x.lineJoin = "round";
      const strokes = []; let cur = null;
      const pos = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top, e.pressure || .5]; };
      const draw = () => {
        x.clearRect(0, 0, c.width, c.height);
        strokes.forEach(s => {
          x.strokeStyle = inkOf();
          if (s.length === 1) { x.beginPath(); x.arc(s[0][0], s[0][1], 1.3, 0, Math.PI * 2); x.fillStyle = inkOf(); x.fill(); return; }
          for (let i = 1; i < s.length; i++) {
            const a = s[i - 1], b = s[i], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            const sp = Math.hypot(b[0] - a[0], b[1] - a[1]);
            x.lineWidth = clamp(3.2 - sp * .08, 1.4, 3.2);
            x.beginPath();
            const pm = i > 1 ? [(s[i - 2][0] + a[0]) / 2, (s[i - 2][1] + a[1]) / 2] : a;
            x.moveTo(pm[0], pm[1]); x.quadraticCurveTo(a[0], a[1], mid[0], mid[1]); x.stroke();
          }
        });
        c.parentNode.querySelector(".ps-pad-hint").hidden = strokes.length > 0;
      };
      c.addEventListener("pointerdown", e => { e.preventDefault(); c.setPointerCapture(e.pointerId); cur = [pos(e)]; strokes.push(cur); draw(); });
      c.addEventListener("pointermove", e => { if (!cur) return; (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).forEach(ev => cur.push(pos(ev))); draw(); });
      const end = () => { if (cur) { cur.push(cur[cur.length - 1]); draw(); } cur = null; };
      c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
      return {
        empty: () => !strokes.length, clear: () => { strokes.length = 0; draw(); }, recolor: draw,
        trimmed: () => trim(c)
      };
    }
    // cut a canvas down to its ink
    function trim(c) {
      const x = c.getContext("2d"), d = x.getImageData(0, 0, c.width, c.height).data;
      let l = c.width, t = c.height, r = 0, b = 0;
      for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (d[(y * c.width + i) * 4 + 3] > 8) { if (i < l) l = i; if (i > r) r = i; if (y < t) t = y; if (y > b) b = y; }
      if (r <= l) return null;
      const pad = 6, o = document.createElement("canvas");
      o.width = r - l + pad * 2; o.height = b - t + pad * 2;
      o.getContext("2d").drawImage(c, l - pad, t - pad, o.width, o.height, 0, 0, o.width, o.height);
      return o;
    }
    function typedSignature(text, font, ink) {
      const c = document.createElement("canvas"), x = c.getContext("2d"), px = 120;
      x.font = `${px}px "${font}", cursive`;
      const w = Math.ceil(x.measureText(text).width) + px;
      c.width = w; c.height = px * 2;
      x.font = `${px}px "${font}", cursive`; x.fillStyle = ink; x.textBaseline = "middle"; x.fillText(text, px / 2, px);
      return trim(c);
    }
    // a photo of a signature: the paper turns see-through, the ink stays
    async function cleanSignature(file) {
      if (!file || !isImg(file)) return null;
      const u = URL.createObjectURL(file);
      try {
        const img = await imgEl(u), k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        const x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height);
        const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
        // the paper is the brightest common tone; anything close to it goes
        let sum = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 16) { const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; if (l > 120) { sum += l; n++; } }
        const paper = n ? sum / n : 235;
        for (let i = 0; i < d.length; i += 4) {
          const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2];
          const a = clamp((paper - 18 - l) / 50, 0, 1);
          d[i + 3] = Math.round(a * 255);
        }
        x.putImageData(id, 0, 0);
        const t = trim(c);
        return t ? t.toDataURL("image/png") : null;
      } catch (e) { toast("Couldn't open that image"); return null; } finally { URL.revokeObjectURL(u); }
    }

    /* ---------- saving ---------- */
    let ready = null, saving = false;
    async function download(only) {
      if (saving || !pages.length) return;
      const list = only ? pages.filter(p => only.includes(p.id)) : pages;
      const name = only ? `${docName}-pages.pdf` : `${docName}${O.small ? "-smaller" : sources.length ? "-edited" : ""}.pdf`;
      // made already with these settings: straight to the share sheet, inside this tap
      if (PHONE && ready && ready.key === readyKey(only)) { if (!(await share(ready.blob, ready.name))) save(ready.blob, ready.name); return; }
      saving = true;
      const btnEl = $("[data-act=download]", ed); btnEl.classList.add("is-busy");
      busy("Making your PDF…");
      try {
        flush();
        const prog = (i, n) => { if (n > 1) $("[data-busy-text]", busyEl).innerHTML = `<span>Making your PDF…</span> <span data-no-i18n>${i} / ${n}</span>`; };
        let blob = await build(list, false, prog);
        // pages as pictures only help scans and photos: keep whichever file is smaller
        if (O.small && !only) {
          const small = await build(list, true, prog);
          if (small.size < blob.size * .95) blob = small;
          else toast("This PDF is already small, so it's saved as it is.");
        }
        busy(false);
        if (PHONE) { ready = { key: readyKey(only), blob, name }; if (!(await share(blob, name))) { ready = null; save(blob, name); } }
        else save(blob, name);
        if (IN_APP) toast("If nothing downloads, open this page in Chrome or Safari.");
        if (!only) cleanState = state();
      } catch (e) {
        console.error(e);
        busy(false);
        toast("Couldn't make the PDF. Try again, or try the smaller file.");
      }
      btnEl.classList.remove("is-busy");
      saving = false;
    }
    const readyKey = only => (undoStack[undoStack.length - 1] || "").length + ":" + O.small + ":" + (only || []).join(",");
    async function share(blob, name) {
      const list = [new File([blob], name, { type: "application/pdf" })];
      if (!navigator.canShare({ files: list })) return false;
      try { await navigator.share({ files: list }); }
      catch (e) {
        if (e.name === "AbortError") return true;
        if (e.name === "NotAllowedError") { toast("Ready. Tap Download once more to save it."); return true; }
        return false;
      }
      return true;
    }

    // a page drawn as a picture (black-out boxes painted in), as JPEG bytes
    async function rasterPage(p, scale, redacts) {
      const W = dw(p), H = dh(p);
      let k = scale; if (W * H * k * k > MAX_PX) k = Math.sqrt(MAX_PX / (W * H));
      const c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(H * k);
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
      if (p.kind === "pdf") {
        const pg = await sources[p.src].doc.getPage(p.num);
        await pg.render({ canvas: c, viewport: pg.getViewport({ scale: c.width / W, rotation: (p.orot + p.rot) % 360 }), background: "#ffffff" }).promise;
      } else if (p.kind === "img") drawTurned(x, await imgEl(p.img), c.width, c.height, p.rot);
      if (redacts.length) {
        const sc = new F.StaticCanvas(null, { width: c.width, height: c.height, enableRetinaScaling: false });
        redacts.forEach(o => sc.add(o));
        sc.setZoom(c.width / W); sc.renderAll();
        x.drawImage(sc.getElement(), 0, 0); sc.dispose();
      }
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", scale > 2 ? .9 : .72));
      return new Uint8Array(await blob.arrayBuffer());
    }

    async function build(list, small, progress) {
      const { PDFDocument, StandardFonts, degrees, pushGraphicsState, popGraphicsState, concatTransformationMatrix, BlendMode, rgb } = window.PDFLib;
      await loadFonts();
      const out = await PDFDocument.create();
      out.setProducer("Drafty Labs PDF Studio"); out.setCreator("Drafty Labs PDF Studio");
      out.setTitle(docName);
      // the original files, read once each by pdf-lib (locked or broken ones are drawn as pictures instead)
      const libDocs = new Map();
      const libDoc = async si => {
        if (libDocs.has(si)) return libDocs.get(si);
        const s = sources[si];
        let d = null;
        if (!s.enc && !s.bad) { try { d = await PDFDocument.load(s.bytes, { updateMetadata: false }); } catch (e) { s.bad = true; } }
        libDocs.set(si, d); return d;
      };
      const fonts = {};
      const font = async name => fonts[name] || (fonts[name] = await out.embedFont(StandardFonts[name]));
      const images = new Map();
      const image = async src => {
        if (images.has(src)) return images.get(src);
        let bytes = await dataToBytes(src), im;
        const jpg = bytes[0] === 0xff && bytes[1] === 0xd8, png = bytes[0] === 0x89 && bytes[1] === 0x50;
        if (jpg) im = await out.embedJpg(bytes);
        else if (png) im = await out.embedPng(bytes);
        else { const c = await canvasOf(src); im = await out.embedPng(await dataToBytes(c.toDataURL("image/png"))); }
        images.set(src, im); return im;
      };
      // copy each file's pages in one go, so the pages share their fonts and pictures (a page used twice needs a second batch)
      const copies = new Map();                          // "src:num" -> copied pages, used in order
      if (!small) {
        const want = new Map();
        for (const p of list) if (p.kind === "pdf" && !p.objs.some(o => o.kind === "redact")) { const a = want.get(p.src) || []; a.push(p.num); want.set(p.src, a); }
        for (const [si, nums] of want) {
          const src = await libDoc(si); if (!src) continue;
          const left = nums.slice();
          while (left.length) {
            const batch = [...new Set(left)];
            batch.forEach(n => left.splice(left.indexOf(n), 1));
            const got = await out.copyPages(src, batch.map(n => n - 1));
            batch.forEach((n, k) => { const key = si + ":" + n; copies.set(key, (copies.get(key) || []).concat(got[k])); });
          }
        }
      }
      let lockedNote = false;
      for (let i = 0; i < list.length; i++) {
        progress(i + 1, list.length);
        if (i % 3 === 2) await tick();
        const p = list[i];
        const objs = await enliven(p.objs);
        const redacts = objs.filter(o => o.kind === "redact");
        let rest = objs.filter(o => o.kind !== "redact");
        const W = dw(p), H = dh(p);
        let page, M;
        const src = p.kind === "pdf" ? await libDoc(p.src) : null;
        if (p.kind === "pdf" && src && !small && !redacts.length) {
          // the original page, copied as it is
          const cp = (copies.get(p.src + ":" + p.num) || []).shift() || (await out.copyPages(src, [p.num - 1]))[0];
          page = out.addPage(cp);
          page.setRotation(degrees((p.orot + p.rot) % 360));
          const pg = await sources[p.src].doc.getPage(p.num);
          const vp = pg.getViewport({ scale: 1, rotation: (p.orot + p.rot) % 360 });
          M = inv(vp.transform);
        } else {
          page = out.addPage([W, H]);
          M = [1, 0, 0, -1, 0, H];
          if (p.kind !== "blank") {
            if (p.kind === "pdf" && sources[p.src].enc) lockedNote = true;
            if (p.kind === "img" && !small && !redacts.length && !p.rot) {
              const im = await image(p.img);
              page.drawImage(im, { x: 0, y: 0, width: W, height: H });
            } else {
              const jpg = await out.embedJpg(await rasterPage(p, small ? 150 / 72 : 220 / 72, await enliven(p.objs.filter(o => o.kind === "redact"))));
              page.drawImage(jpg, { x: 0, y: 0, width: W, height: H });
            }
          }
          // black-out boxes also go on top, in their place among the rest (the page under them is already a picture)
          rest = objs;
        }
        // what was added, drawn as real PDF content
        for (const o of rest) {
          page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...M));
          try { await drawObj(page, o, { font, image, BlendMode, rgb, pushGraphicsState, popGraphicsState, concatTransformationMatrix }); }
          catch (e) { console.warn(e); }
          page.pushOperators(popGraphicsState());
        }
      }
      if (lockedNote) toast("This PDF was locked, so its pages are saved as images.");
      const bytes = await out.save({ useObjectStreams: true });
      return new Blob([bytes], { type: "application/pdf" });
    }

    const col = (c, rgb) => { const v = hex(F.Color ? new F.Color(c).toHex().replace(/^#?/, "#") : c) || [0, 0, 0]; return rgb(v[0] / 255, v[1] / 255, v[2] / 255); };
    const alphaOf = c => { try { return new F.Color(c).getAlpha(); } catch (e) { return 1; } };
    async function drawObj(page, o, L) {
      const { rgb, pushGraphicsState, popGraphicsState, concatTransformationMatrix, BlendMode } = L;
      if (!o.visible) return;
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(...o.calcOwnMatrix()));
      const op = o.opacity === undefined ? 1 : o.opacity;
      const blend = o.globalCompositeOperation === "multiply" ? BlendMode.Multiply : undefined;
      const fill = o.fill && typeof o.fill === "string" && o.fill !== "transparent" ? o.fill : null;
      const stroke = o.stroke && o.strokeWidth > 0 ? o.stroke : null;
      const flip = () => page.pushOperators(concatTransformationMatrix(1, 0, 0, -1, 0, 0));
      const t = o.type;
      if (t === "group") {
        for (const c of o.getObjects()) {
          if (blend && !c.globalCompositeOperation) c.globalCompositeOperation = o.globalCompositeOperation;
          if (op < 1) c.opacity = (c.opacity === undefined ? 1 : c.opacity) * op;
          await drawObj(page, c, L);
        }
      } else if (t === "rect") {
        const w = o.width, h = o.height, rx = Math.min(o.rx || 0, w / 2), ry = Math.min(o.ry || 0, h / 2);
        const style = { color: fill ? col(fill, rgb) : undefined, opacity: op * (fill ? alphaOf(fill) : 1), borderColor: stroke ? col(stroke, rgb) : undefined, borderWidth: stroke ? o.strokeWidth : 0, borderOpacity: op, blendMode: blend };
        if (rx > 0) { flip(); page.drawSvgPath(roundRect(w, h, rx, ry), Object.assign({ x: 0, y: 0 }, style)); }
        else page.drawRectangle(Object.assign({ x: -w / 2, y: -h / 2, width: w, height: h }, style));
      } else if (t === "ellipse") {
        page.drawEllipse({ x: 0, y: 0, xScale: o.rx, yScale: o.ry, color: fill ? col(fill, rgb) : undefined, opacity: op, borderColor: stroke ? col(stroke, rgb) : undefined, borderWidth: stroke ? o.strokeWidth : 0, borderOpacity: op, blendMode: blend });
      } else if (t === "path") {
        flip();
        const d = o.path.map(c => c.join(" ")).join(" ");
        page.drawSvgPath(d, { x: -o.pathOffset.x, y: o.pathOffset.y, color: fill ? col(fill, rgb) : undefined, opacity: op, borderColor: stroke ? col(stroke, rgb) : undefined,
          borderWidth: stroke ? o.strokeWidth : 0, borderOpacity: op, borderLineCap: 1, blendMode: blend });
      } else if (t === "image") {
        flip();
        const el = o.getElement(), src = o.getSrc ? o.getSrc() : el.src;
        const im = await L.image(src);
        page.drawImage(im, { x: -o.width / 2, y: -o.height / 2, width: o.width, height: o.height, opacity: op, blendMode: blend });
      } else if (t === "i-text" || t === "text" || t === "textbox") {
        await drawText(page, o, L, op, flip);
      }
      page.pushOperators(popGraphicsState());
    }
    const roundRect = (w, h, rx, ry) => { const x = -w / 2, y = -h / 2; return `M ${x + rx} ${y} H ${x + w - rx} A ${rx} ${ry} 0 0 1 ${x + w} ${y + ry} V ${y + h - ry} A ${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h} H ${x + rx} A ${rx} ${ry} 0 0 1 ${x} ${y + h - ry} V ${y + ry} A ${rx} ${ry} 0 0 1 ${x + rx} ${y} Z`; };
    // text goes in as real text in the matching standard font; anything the font can't write goes in as a picture of the text
    async function drawText(page, o, L, op, flip) {
      const key = fontKey(o.fontFamily);
      const bold = o.fontWeight === "bold" || +o.fontWeight >= 600, it = o.fontStyle === "italic";
      const variant = FONTS[key].pdf[(bold ? 1 : 0) + (it ? 2 : 0)];
      const f = await L.font(variant);
      const plain = !o.styles || !Object.keys(o.styles).some(k => Object.keys(o.styles[k] || {}).length);
      let ok = plain;
      if (ok) { try { o._textLines.forEach(line => f.encodeText(line.join(""))); } catch (e) { ok = false; } }
      if (!ok) {
        // a picture of the text, sharp at print size
        const k = 4, el = o.toCanvasElement({ multiplier: k, withoutTransform: true, withoutShadow: true });
        const src = el.toDataURL("image/png");
        flip();
        const im = await L.image(src);
        const w = el.width / k, h = el.height / k;
        page.drawImage(im, { x: -w / 2, y: -h / 2, width: w, height: h, opacity: op });
        return;
      }
      if (o.backgroundColor) page.drawRectangle({ x: -o.width / 2, y: -o.height / 2, width: o.width, height: o.height, color: col(o.backgroundColor, L.rgb), opacity: op });
      flip();
      if (o.charSpacing) page.pushOperators(window.PDFLib.setCharacterSpacing(o.charSpacing / 1000 * o.fontSize));
      const left = o._getLeftOffset(), top = o._getTopOffset();
      let acc = 0;
      for (let i = 0; i < o._textLines.length; i++) {
        const hl = o.getHeightOfLine(i), line = o._textLines[i].join("");
        const base = top + acc + hl / o.lineHeight * (1 - o._fontSizeFraction);
        acc += hl;
        if (!line.trim()) continue;
        page.drawText(line, { x: left + o._getLineLeftOffset(i), y: -base, size: o.fontSize, font: f, color: col(o.fill, L.rgb), opacity: op * alphaOf(o.fill) });
      }
    }

    paintHist();
  };
})();
