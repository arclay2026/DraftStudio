/* Custom cursor: a sharp black arrow with a white outline. The arrow itself is a real system cursor
   (CSS cursor: url(...)), so it moves with zero delay; over a link, button or design card it swaps to a
   slightly tilted arrow. Mouse and trackpad only. Text fields keep the normal text cursor; the Canvas
   editor and the design-page magnifier keep their own. */
(() => {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (document.body && document.body.dataset.page === "canvas") return;
  document.documentElement.classList.add("has-cz");
})();
