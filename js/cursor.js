/* Custom cursor: a sharp black arrow with a white outline that follows the mouse. Over a link, button or
   design card it tilts slightly and a small "Open ↗" tag pops out beside it.
   Mouse and trackpad only (touch screens keep their normal behaviour). Text fields keep the normal text
   cursor, and the Canvas editor and the design-page magnifier keep their own. */
(() => {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (document.body && document.body.dataset.page === "canvas") return;
  const root = document.documentElement;
  root.classList.add("has-cz");
  const wrap = document.createElement("div");
  wrap.className = "cz"; wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML = '<i class="cz-arrow"><svg viewBox="0 0 26 26"><path d="M3 2.5 22 11l-8.2 2.4L10.8 22z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></i><i class="cz-tag">Open ↗</i>';
  document.body.append(wrap);
  const arrow = wrap.firstChild, tag = wrap.lastChild;
  const LINK = "a[href], button:not(:disabled), [role=button], label[for], summary, select, .xp-p, .card, .drop-tile";
  const TEXT = "input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=button]):not([type=submit]), textarea, [contenteditable=''], [contenteditable=true]";
  const OWN = "canvas, [data-zoom], .lightbox, iframe";
  let mx = -100, my = -100, tx = -100, ty = -100, raf = 0, seen = false;
  const draw = () => {
    raf = 0;
    arrow.style.transform = `translate(${mx}px, ${my}px)`;
    tx += (mx - tx) * .25; ty += (my - ty) * .25;
    tag.style.transform = `translate(${tx}px, ${ty}px)`;
    if (Math.abs(mx - tx) + Math.abs(my - ty) > .3) raf = requestAnimationFrame(draw);
  };
  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    mx = e.clientX; my = e.clientY;
    if (!seen) { seen = true; tx = mx; ty = my; wrap.classList.add("is-on"); }
    const t = e.target;
    const own = t.closest && t.closest(OWN + "," + TEXT);
    wrap.classList.toggle("is-hidden", !!own);
    // text fields, canvases and embeds get the normal cursor back; the magnifier hides it itself
    root.classList.toggle("cz-native", !!(t.closest && t.closest(TEXT + ", canvas, iframe")));
    wrap.classList.toggle("is-link", !own && !!(t.closest && t.closest(LINK)));
    if (!raf) raf = requestAnimationFrame(draw);
  }, { passive: true });
  document.addEventListener("pointerleave", () => wrap.classList.remove("is-on"));
  document.addEventListener("pointerenter", () => { if (seen) wrap.classList.add("is-on"); });
  addEventListener("pointerdown", () => wrap.classList.add("is-down"));
  addEventListener("pointerup", () => wrap.classList.remove("is-down"));
})();
