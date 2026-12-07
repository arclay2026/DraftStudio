/* Shop pages (preview): sign in, checkout, order confirmed, account.
   Only the interface: nothing here talks to a server yet. Forms show a
   "preview" note instead of submitting. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // Small note at the bottom of the screen
  let toastT = 0;
  const toast = msg => {
    let t = $(".sp-toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "sp-toast";
      t.setAttribute("role", "status");
      document.body.append(t);
    }
    t.textContent = msg;
    t.classList.add("is-on");
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove("is-on"), 2600);
  };
  const PREVIEW = "Preview only. Nothing is sent, saved or charged yet.";

  // Show / hide password
  $$("[data-eye]").forEach(b => b.addEventListener("click", () => {
    const i = b.parentElement.querySelector("input");
    const show = i.type === "password";
    i.type = show ? "text" : "password";
    b.setAttribute("aria-label", show ? "Hide password" : "Show password");
  }));

  // Forms and actions don't do anything in the preview
  $$("form[data-preview]").forEach(f => f.addEventListener("submit", e => { e.preventDefault(); toast(PREVIEW); }));
  $$("[data-preview-click]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); toast(PREVIEW); }));

  // Copy buttons
  $$("[data-copy]").forEach(b => b.addEventListener("click", () => {
    const done = () => toast(`Copied ${b.dataset.copy}`);
    if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(done, done); else done();
  }));

  // Radio groups (payment methods)
  $$("[role=radiogroup]").forEach(g => g.addEventListener("click", e => {
    const r = e.target.closest("[role=radio]");
    if (!r) return;
    $$("[role=radio]", g).forEach(x => { x.setAttribute("aria-checked", x === r); x.tabIndex = x === r ? 0 : -1; });
  }));

  // Switches
  $$(".sp-switch").forEach(s => s.addEventListener("click", () => { if (!s.disabled) s.setAttribute("aria-checked", s.getAttribute("aria-checked") !== "true"); }));

  // "Add company details" and similar reveals
  $$("[data-more]").forEach(b => b.addEventListener("click", () => {
    const c = $(`[data-collapse="${b.dataset.more}"]`);
    const open = !c.classList.contains("is-open");
    c.classList.toggle("is-open", open);
    b.setAttribute("aria-expanded", open);
  }));

  /* ---------- Sign in ---------- */
  const au = $("[data-au]");
  if (au) {
    const TEXT = {
      signin: ["Sign in", "Welcome back", "Sign in to download your files, view receipts and manage your saved designs."],
      signup: ["Create account", "Join Drafty Labs", "Keep every purchase, certificate and saved design in one place."],
      forgot: ["Password reset", "Forgot your password?", "Enter the email you signed up with and I'll send you a secure link to choose a new one."]
    };
    const show = v => {
      $$(".au-view", au).forEach(x => { x.hidden = x.dataset.view !== v; });
      $("[data-au-eyebrow]").textContent = TEXT[v][0];
      $("[data-au-title]").textContent = TEXT[v][1];
      $("[data-au-sub]").textContent = TEXT[v][2];
      history.replaceState(null, "", v === "signin" ? location.pathname : "#" + v);
      const first = $(`.au-view[data-view="${v}"] input`, au);
      if (first && matchMedia("(pointer: fine)").matches) first.focus({ preventScroll: true });
    };
    $$("[data-goto], [data-goto-out]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); show(a.dataset.goto || a.dataset.gotoOut); }));
    if (TEXT[location.hash.slice(1)]) show(location.hash.slice(1));

    // Live password strength
    const pw = $("[data-pw]"), meter = $("[data-pw-meter]"), label = $("[data-pw-label]");
    const COMMON = ["password", "123456", "qwerty", "letmein", "welcome", "draftstudio", "iloveyou", "admin"];
    if (pw) pw.addEventListener("input", () => {
      const v = pw.value;
      const rules = {
        len: v.length >= 10,
        mix: /[a-z]/.test(v) && /[A-Z]/.test(v),
        num: /[\d\W_]/.test(v),
        common: v.length > 0 && !COMMON.some(c => v.toLowerCase().includes(c))
      };
      Object.entries(rules).forEach(([k, ok]) => $(`[data-rule="${k}"]`).classList.toggle("ok", ok));
      const s = v ? Object.values(rules).filter(Boolean).length : 0;
      meter.dataset.s = s;
      label.textContent = !v ? "Too short" : ["Too weak", "Weak", "Fair", "Good", "Strong"][s];
      label.style.color = s === 4 ? "var(--sp-ok)" : "";
    });
  }

  /* ---------- Checkout ---------- */
  const hold = $("[data-hold]"), holdBar = $("[data-hold-bar]");
  if (hold) {
    const TOTAL = 15 * 60;
    let left = TOTAL;
    const tick = () => {
      hold.textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
      if (holdBar) holdBar.style.transform = `scaleX(${left / TOTAL})`;
      if (left > 0) left--;
    };
    tick(); setInterval(tick, 1000);
  }
  const agree = $("[data-agree]"), pay = $("[data-pay]");
  if (agree && pay) {
    const sync = () => { pay.disabled = !agree.checked; };
    agree.addEventListener("change", sync); sync();
    pay.addEventListener("click", () => {
      pay.disabled = true;
      pay.innerHTML = '<span class="l"><span class="spin"></span>Connecting to PayFast…</span><span class="amt">R250.00</span>';
      setTimeout(() => { location.href = "thanks.html"; }, 1100);
    });
  }
  const rail = $(".co-rail"), toggle = $(".co-toggle");
  if (rail && toggle) toggle.addEventListener("click", () => {
    const open = rail.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", open);
    $("span", toggle).textContent = open ? "Hide order summary" : "Show order summary";
  });

  /* ---------- Order page: live invoice status ---------- */
  // The page shows one of four states, from the order's status on the server:
  // paid, pending (awaiting payment), failed or refunded. Elements carry
  // data-show="paid pending …" and CSS shows only those matching the state.
  // In the preview, the bar at the bottom switches between them.
  const ty = $("[data-ty]");
  if (ty) {
    const box = $("[data-ty-paid]"), wait = $("[data-ty-wait]");
    const steps = $$("[data-ty-steps] li"), bar = $$(".sp-steps li");
    const TITLE = { paid: "Payment successful", pending: "Waiting for payment", failed: "Payment failed", refunded: "Order refunded" };
    const tick = bar[0] ? $("b", bar[0]).innerHTML : "";
    const setState = st => {
      box.dataset.status = st;
      $$("[data-demo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.demo === st));
      document.title = `${TITLE[st]} · Drafty Labs`;
      // top bar: all steps done once paid; otherwise still on Payment
      bar.forEach((li, i) => {
        const done = st === "paid" || st === "refunded" ? true : i === 0;
        const on = !done && i === 1;
        li.className = done ? "is-done" : on ? "is-on" : "";
        $("b", li).innerHTML = done ? tick : String(i + 1);
      });
      const u = new URL(location.href); u.searchParams.set("state", st); history.replaceState(null, "", u);
    };
    const show = st => { wait.hidden = true; box.hidden = false; setState(st); };
    const run = () => {
      box.hidden = true; wait.hidden = false;
      steps.forEach(s => s.classList.remove("ok"));
      steps.forEach((s, i) => setTimeout(() => s.classList.add("ok"), 500 + i * 650));
      setTimeout(() => { show("paid"); scrollTo(0, 0); }, 500 + steps.length * 650 + 300);
    };
    const start = new URLSearchParams(location.search).get("state");
    if (TITLE[start]) show(start); else run();
    $$("[data-demo]").forEach(b => b.addEventListener("click", () => show(b.dataset.demo)));
    const replay = $("[data-ty-replay]");
    replay && replay.addEventListener("click", e => { e.preventDefault(); run(); });
  }

  /* ---------- Account ---------- */
  const ac = $("[data-ua]");
  if (ac) {
    const tabs = $$(".sp-tabs [data-tab]", ac);
    // Accounts aren't connected yet, so only the wishlist is live: the profile card and the other tabs are greyed out
    const LIVE = ["wishlist"];
    ac.classList.add("is-preview");
    tabs.forEach(b => { if (!LIVE.includes(b.dataset.tab)) { b.setAttribute("aria-disabled", "true"); b.tabIndex = -1; b.dataset.tip = "Coming soon"; } });
    const open = id => {
      if (!LIVE.includes(id)) id = LIVE[0];
      tabs.forEach(b => b.setAttribute("aria-selected", b.dataset.tab === id));
      $$("[data-panel]", ac).forEach(p => { p.hidden = p.dataset.panel !== id; });
      history.replaceState(null, "", "#" + id);
    };
    tabs.forEach(b => b.addEventListener("click", () => { if (b.getAttribute("aria-disabled") !== "true") open(b.dataset.tab); }));
    $$("[data-tab-link]", ac).forEach(a => a.addEventListener("click", e => { e.preventDefault(); open(a.dataset.tabLink); scrollTo({ top: 0, behavior: "smooth" }); }));
    open(location.hash.slice(1) || LIVE[0]);

    // Settings menu: highlight the section in view
    const links = $$(".st-nav a", ac);
    links.forEach(a => a.addEventListener("click", e => {
      e.preventDefault();
      const t = $(a.getAttribute("href"));
      t && t.scrollIntoView({ behavior: "smooth", block: "start" });
      links.forEach(x => x.classList.toggle("is-on", x === a));
    }));

    // Wishlist: only the designs this visitor bookmarked (the same "ds-saved" list the bookmark buttons use
    // across the site), newest first. Removing one here unsaves it everywhere, so it stays gone after a refresh.
    const wl = $("[data-wishlist]");
    if (wl && window.DS) {
      const KEY = "ds-saved";
      const getSaved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
      const setSaved = ids => { try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch (e) {} };
      const sm = src => src.replace(/^previews\//, "previews/sm/").replace(/\.(jpe?g|png)$/i, ".webp");
      const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
      const SAVED = '<svg class="mi" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="M499.4-220.2a70.1 70.1 0 0 0 -47.9 3.3l-134.6 57.7a87.8 87.8 0 0 1 -59.7 5.4a98.3 98.3 0 0 1 -53.1-37.9a86.9 86.9 0 0 1 -14.1-49.3l0-464.6a144.4 144.4 0 0 1 144.4-144.4l290.2 0a144.4 144.4 0 0 1 145.4 144.4l0 464.6a85 85 0 0 1 -20.1 57.2a97.9 97.9 0 0 1 -56.7 32a90.3 90.3 0 0 1 -51-7.8l-133.7-57.3a71.6 71.6 0 0 0 -9.1-3.3z"/></svg>';
      const card = it => {
        const paid = !!it.price;
        const chip = paid ? '<span class="sp-chip is-dark">1 OF 1</span>' : "";
        const status = paid ? '<span class="sp-status is-warn">Available · 1 left</span>' : '<span class="sp-status">Free download</span>';
        const price = paid ? `${it.priceFrom ? "From " : ""}${esc(it.price)}` : "Free";
        const buy = `<a class="sp-btn is-sm is-primary is-block wl-buy" href="${paid ? "checkout.html" : "item.html?id=" + encodeURIComponent(it.id)}">${paid ? "Buy now" : "Download"}</a>`;
        return `<article class="wl-card" data-id="${esc(it.id)}">
          <div class="wl-img"><img src="${sm(it.preview)}" onerror="this.onerror=null;this.src='${esc(it.preview)}'" alt="" loading="lazy">${chip}${buy}</div>
          <button class="wl-save" type="button" aria-label="Remove from wishlist" data-unsave>${SAVED}</button>
          <div class="wl-body"><div><b>${esc(it.title.split(" — ")[0])}</b><small>${status}</small></div><span class="wl-price">${price}</span></div>
        </article>`;
      };
      const counts = $$("[data-wl-n]");
      const draw = () => {
        const ids = getSaved();
        const list = ids.slice().reverse().map(id => DS.items.find(it => it.id === id)).filter(Boolean);
        counts.forEach(n => { n.textContent = list.length; });
        wl.innerHTML = list.length ? list.map(card).join("")
          : `<div class="wl-empty"><b>Nothing saved yet.</b><span>Tap the bookmark on any design to keep it here.</span><a class="sp-btn is-sm is-primary" href="browse.html">Browse files</a></div>`;
      };
      draw();
      // saved or removed in another tab: stay in step
      addEventListener("storage", e => { if (e.key === KEY) draw(); });
      wl.addEventListener("click", e => {
        const h = e.target.closest("[data-unsave]");
        if (!h) return;
        const c = h.closest(".wl-card"), id = c.dataset.id;
        setSaved(getSaved().filter(x => x !== id));
        c.style.transition = "opacity .25s, transform .25s";
        c.style.opacity = "0"; c.style.transform = "scale(.97)";
        setTimeout(draw, 250);
        toast("Removed from your wishlist");
      });
    }
  }
})();

/* Same image lock as js/site.js (this page doesn't load site.js) */
(() => {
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

})();
