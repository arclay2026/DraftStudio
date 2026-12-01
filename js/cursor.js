/* Custom cursor: a sharp black arrow with a white outline. The arrow itself is a real system cursor
   (CSS cursor: url(...)), so it moves with zero delay; over a link, button or design card it swaps to a
   slightly tilted arrow and a small "Open ↗" tag sits beside it, moved directly on every pointer move.
   Mouse and trackpad only. Text fields keep the normal text cursor; the Canvas editor and the design-page
   magnifier keep their own. */
(() => {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (document.body && document.body.dataset.page === "canvas") return;
  document.documentElement.classList.add("has-cz");
  const tag = document.createElement("div");
  tag.className = "cz-tag"; tag.setAttribute("aria-hidden", "true"); tag.textContent = "Open ↗";
  document.body.append(tag);
  const LINK = "a[href], button:not(:disabled), [role=button], label[for], summary, .xp-p, .card, .drop-tile, .sel-btn";
  const SKIP = "input, textarea, [contenteditable=''], [contenteditable=true], canvas, iframe, [data-zoom]";
  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    tag.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    const t = e.target;
    tag.classList.toggle("is-on", !!(t.closest && t.closest(LINK) && !t.closest(SKIP)));
  }, { passive: true });
  document.addEventListener("pointerleave", () => tag.classList.remove("is-on"));
})();
