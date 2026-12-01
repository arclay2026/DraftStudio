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

  /* Graphite ribbon: a thin smoky streak that follows the arrow and fades out behind it. One soft shade
     (graphite on light, faded white on dark). It is drawn on its own see-through layer and only animates
     while the mouse is moving, so the arrow stays instant. Off for anyone who prefers reduced motion. */
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const cv = document.createElement("canvas");
  cv.className = "cz-trail"; cv.setAttribute("aria-hidden", "true");
  document.body.append(cv);
  const ctx = cv.getContext("2d"), LIFE = 260, root = document.documentElement, darkMQ = matchMedia("(prefers-color-scheme: dark)");
  let pts = [], raf = 0, dpr = 1;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
  size(); addEventListener("resize", size, { passive: true });
  const isDark = () => root.dataset.theme === "dark" || (root.dataset.theme !== "light" && darkMQ.matches);
  const draw = () => {
    const now = performance.now();
    pts = pts.filter(p => now - p.t < LIFE);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (pts.length > 1) {
      // one tapered shape (wide at the arrow, a hairline at the tail) filled once, so it reads as a single smooth ribbon
      const ink = isDark() ? "235,237,242" : "30,32,38", L = [], R = [], n = pts.length;
      for (let i = 0; i < n; i++) {
        const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)];
        let dx = q.x - o.x, dy = q.y - o.y; const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
        const age = Math.max(0, 1 - (now - p.t) / LIFE), w = (.4 + 3.6 * (i / (n - 1)) * age);
        L.push([p.x - dy * w, p.y + dx * w]); R.push([p.x + dy * w, p.y - dx * w]);
      }
      const head = pts[n - 1], tail = pts[0], fresh = Math.max(0, 1 - (now - head.t) / LIFE);
      const g = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
      g.addColorStop(0, `rgba(${ink},${(.42 * fresh).toFixed(3)})`); g.addColorStop(1, `rgba(${ink},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
      for (let i = 1; i < n; i++) ctx.lineTo(L[i][0], L[i][1]);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
      ctx.closePath(); ctx.fill();
    }
    raf = pts.length ? requestAnimationFrame(draw) : 0;
    if (!raf) ctx.clearRect(0, 0, innerWidth, innerHeight);
  };
  addEventListener("pointermove", e => {
    if (e.pointerType !== "mouse") return;
    const now = performance.now(), last = pts[pts.length - 1];
    if (last && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 1.5) return;
    pts.push({ x: e.clientX, y: e.clientY, t: now }); if (pts.length > 40) pts.shift();
    if (!raf) raf = requestAnimationFrame(draw);
  }, { passive: true });
  document.addEventListener("pointerleave", () => { pts = []; });
})();
