/** Home "How I work": four phases narrated while the panel is pinned. */
import { onScroll, labelFont, HOW_STACKED } from "../core.js";

/* ---------------------------------------------------------------------
 * "How I work": a sticky panel that narrates the 3 phases as you scroll.
 * The drawing is scrubbed by scroll: signals appear on the mesh (understand),
 * the noise drops and a footprint is marked (prioritize), blocks rise (build).
 * ------------------------------------------------------------------- */

export function initHow() {
  const sec = document.querySelector(".how");
  if (!sec) return;
  const track = sec.querySelector(".how__track");
  const list = sec.querySelector(".how__steps");
  const steps = Array.from(sec.querySelectorAll(".how__step"));
  const segs = Array.from(sec.querySelectorAll(".how__idx button"));
  // background lightening: native scroll-timeline in CSS; this is only the fallback
  const veil = !(window.CSS && CSS.supports("animation-timeline: view()")) && sec.querySelector(".how__sticky");
  const canvas = sec.querySelector(".how__canvas");
  const ctx = canvas && canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const short = window.matchMedia("(max-height: 600px)");      // landscape phones: no sticky panel
  const stacked = window.matchMedia(HOW_STACKED);              // drawing on top, phase below
  const isStatic = () => reduce || short.matches;

  // where the signals that matter appear (phase 1), inside the frame
  const SHAPE = [[0, 0, 6], [1, 0, 4], [0, 1, 4], [2, 0, 2], [1, 1, 2], [0, 2, 2], [2, 1, 1], [1, 2, 1]];
  // define + prioritize: a 4×4 frame split into four 2×2 cells (priority 1 → 4)
  const FRAME = 4, QUAD = 2, QUADS = [[0, 0], [QUAD, 0], [0, QUAD], [QUAD, QUAD]];
  const NOISE = [[-3, -1], [4, -2], [-2, 4], [5, 3], [-4, 2], [3, 5], [1, -3], [-1, -4], [6, 0], [-3, 6]];
  const sig = SHAPE.map(([a, b], k) => ({ a, b, at: 0.12 + k * 0.1, keep: true }))
    .concat(NOISE.map(([a, b], k) => ({ a, b, at: 0.06 + k * 0.085, keep: false })))
    .sort((p, q) => p.at - q.at);
  let w = 0, h = 0, bw = 0, bh = 0, TW = 50, UH = 17, ox = 0, oy = 0, prog = reduce ? 1 : 0, phase = -1, pre = 0, now = 0;
  const iso = (i, j) => [ox + (i - j) * TW / 2, oy + (i + j) * TW / 4];
  const up = (p, z) => [p[0], p[1] - z];
  const c01 = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => 1 - Math.pow(1 - v, 3);
  function poly(pts, fill, stroke) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  function resize() {
    if (!ctx) return;
    // mobile: the illustration takes the room the (tallest) phase text leaves
    const txt = sec.querySelector(".how__text");
    if (txt) sec.style.setProperty("--how-tx", txt.offsetHeight + "px");
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 720 ? 1.5 : 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // the drawing is laid out on the visual box; on mobile the canvas bleeds
    // past it (the mesh fades into the background instead of being framed)
    const box = canvas.parentElement;
    bw = box.clientWidth || w; bh = box.clientHeight || h;
    const bx = -canvas.offsetLeft, by = -canvas.offsetTop;
    TW = Math.max(18, Math.min(bw / 9, bh / 6.2)); UH = TW * 0.34;
    if (stacked.matches) { ox = bx + bw / 2; oy = by + bh * 0.7 - TW * 0.75; }   // footprint centred, room above for the tallest block
    else {   // beside the text: pulled towards it (never under it: the widest phase-1 signal stays clear) and up to its height
      const clear = txt ? txt.getBoundingClientRect().right - box.getBoundingClientRect().left + 3 * TW : 0;
      ox = bx + Math.min(bw * 0.6, Math.max(bw * 0.42, clear)); oy = by + bh * 0.5 - TW * 0.5;
    }
    draw();
  }
  function draw() {
    if (!ctx || !w) return;
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;
    const p1 = c01(prog * 4), pD = c01(prog * 4 - 1), p2 = c01(prog * 4 - 2), p3 = c01(prog * 4 - 3);
    // mesh with a radial fade
    const R = Math.max(bw, bh) * (w > bw + 1 ? 0.8 : 0.62), [cx, cy] = iso(FRAME / 2, FRAME / 2);
    const span = Math.ceil(Math.max(w, h) / TW) + 3;
    for (let k = -span; k <= span; k++) {
      [[iso(k, -span), iso(k, span)], [iso(-span, k), iso(span, k)]].forEach(([a, b]) => {
        ctx.strokeStyle = "rgba(242, 240, 232, 0.09)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      });
    }
    const vg = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
    // fade to the section's base colour (DS token), so the drawing has no visible edge
    const hex = getComputedStyle(document.documentElement).getPropertyValue("--c-bg-alt").trim().replace("#", "");
    const bgm = hex.length === 6 ? [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ") : "19, 17, 13";
    vg.addColorStop(0, `rgba(${bgm}, 0)`); vg.addColorStop(1, `rgba(${bgm}, 1)`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);

    // 1 · understand: signals light up across the mesh. They start appearing while the
    // section scrolls in (so the panel never looks empty / "finished"), and the ones still
    // to come wait as faint pulsing dots: there is more ahead.
    const p1v = Math.max(p1, pre);
    sig.forEach((s, k) => {
      const a = c01((p1v - s.at) / 0.12);
      if (a < 1 && pD < 1) {
        const [gx, gy] = iso(s.a + 0.5, s.b + 0.5);
        const pulse = 0.55 + 0.45 * Math.sin(now / 520 + k * 1.7);
        ctx.fillStyle = `rgba(240, 210, 122, ${0.22 * (1 - a) * (1 - pD) * pulse})`;
        ctx.beginPath(); ctx.arc(gx, gy, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      if (a <= 0) return;
      const drop = s.keep ? c01((p2 - 0.15) / 0.4) : c01(pD / 0.45);   // 2 · define: the noise drops out; 3 · the kept signals become cells
      const alpha = a * (1 - drop);
      if (alpha <= 0.01) return;
      const [x, y] = iso(s.a + 0.5, s.b + 0.5);
      const fresh = 1 - c01((p1v - s.at - 0.12) / 0.25);
      if (fresh > 0) { ctx.strokeStyle = `rgba(240, 210, 122, ${0.5 * fresh * alpha})`; ctx.beginPath(); ctx.arc(x, y, 4 + (1 - fresh) * TW * 0.35, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = s.keep ? `rgba(240, 210, 122, ${0.95 * alpha})` : `rgba(242, 240, 232, ${0.75 * alpha})`;
      ctx.beginPath(); ctx.arc(x, y, s.keep ? 3.2 : 2.6, 0, Math.PI * 2); ctx.fill();
    });

    // 2 · define: the problem is framed — a dashed square closes around the signals that matter
    if (pD > 0) {
      const edges = [];
      for (let k = 0; k < FRAME; k++) edges.push([[k, 0], [k + 1, 0]]);
      for (let k = 0; k < FRAME; k++) edges.push([[FRAME, k], [FRAME, k + 1]]);
      for (let k = FRAME; k > 0; k--) edges.push([[k, FRAME], [k - 1, FRAME]]);
      for (let k = FRAME; k > 0; k--) edges.push([[0, k], [0, k - 1]]);
      const shown = edges.length * c01((pD - 0.25) / 0.6);
      const fadeOut = 1 - c01(p3 * 1.5);
      ctx.save(); ctx.setLineDash([5, 5]); ctx.lineWidth = 1.2;
      ctx.strokeStyle = `rgba(240, 210, 122, ${0.75 * fadeOut})`;
      edges.forEach(([[x1, y1], [x2, y2]], k) => {
        const f = c01(shown - k); if (f <= 0) return;
        const A = iso(x1, y1), B = iso(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f);
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
      });
      ctx.restore();
    }

    // 3 · prioritize: the framed problem splits into four big cells, numbered 1–4 by priority
    // (the first ones are brighter: that is where building starts)
    QUADS.forEach(([a, b], k) => {
      const f = c01((p2 - 0.2 - k * 0.12) / 0.2);
      if (f <= 0) return;
      const fade = 1 - c01(p3 * 1.4), weight = 1 - k * 0.18, q = QUAD;
      poly([iso(a, b), iso(a + q, b), iso(a + q, b + q), iso(a, b + q)], `rgba(240, 210, 122, ${0.12 * f * weight})`, `rgba(240, 210, 122, ${(0.2 + 0.4 * f) * weight * (0.4 + 0.6 * fade)})`);
      if (fade > 0.05) {
        const [x, y] = iso(a + q / 2, b + q / 2);
        ctx.fillStyle = `rgba(240, 210, 122, ${0.95 * f * fade * weight})`;
        ctx.font = labelFont(Math.round(TW * 0.5)); ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(k + 1), x, y + TW * 0.03);
      }
    });

    // 4 · build: each priority rises as one piece, as far as its priority allows — the first is built,
    // the rest only started (prototype, research…). Drawn back to front.
    const LEVEL = [5, 2.6, 1.4, 0.6], WEIGHT = [1, 0.8, 0.65, 0.5];
    QUADS.map((c, k) => ({ c, k })).sort((p, q) => (p.c[0] + p.c[1]) - (q.c[0] + q.c[1])).forEach(({ c: [a, b], k }) => {
      const r = ease(c01((p3 - k * 0.08) / 0.45));
      if (r <= 0) return;
      const q = QUAD, m = 0.06, z = LEVEL[k] * UH * r, wgt = WEIGHT[k];
      const N = iso(a + m, b + m), E = iso(a + q - m, b + m), S = iso(a + q - m, b + q - m), W = iso(a + m, b + q - m);
      const edge = `rgba(255, 226, 150, ${0.85 * wgt})`;
      if (k === 0) { ctx.shadowColor = "rgba(255, 205, 100, 0.35)"; ctx.shadowBlur = 18; }
      poly([W, S, up(S, z), up(W, z)], `rgba(48, 40, 20, ${0.97 * wgt})`, edge);
      poly([S, E, up(E, z), up(S, z)], `rgba(38, 32, 16, ${0.97 * wgt})`, edge);
      poly([up(N, z), up(E, z), up(S, z), up(W, z)], `rgba(70, 58, 28, ${0.97 * wgt})`, edge);
      ctx.shadowBlur = 0;
    });
  }
  function update() {
    const r = track.getBoundingClientRect();
    const total = track.offsetHeight - window.innerHeight;
    sec.classList.toggle("is-static", isStatic());
    prog = isStatic() ? 1 : c01(-r.top / Math.max(1, total));
    pre = isStatic() ? 0 : 0.5 * c01((window.innerHeight - r.top) / window.innerHeight);   // head start while it scrolls in
    const ph = Math.min(3, Math.floor(prog * 4 + 0.0001));
    if (ph !== phase) {
      phase = ph;
      steps.forEach((s, k) => s.classList.toggle("is-active", k === ph));
      if (isStatic()) steps.forEach((s) => s.classList.add("is-active"));
      segs.forEach((s, k) => { if (k === ph) s.setAttribute("aria-current", "step"); else s.removeAttribute("aria-current"); });
    }
    segs.forEach((s, k) => s.style.setProperty("--f", c01(prog * 4 - k).toFixed(3)));
    // desktop wheel (DS .is-wheel): it rests on each phase and turns around the change, so the phase in front can be read
    const wheel = !isStatic() && !stacked.matches;
    list.classList.toggle("is-wheel", wheel);
    if (wheel) {
      const v = Math.min(3, Math.max(0, prog * 4 - 0.5)), k = Math.min(2, Math.floor(v)), f = c01((v - k - 0.2) / 0.6);
      const p = k + f * f * (3 - 2 * f);
      list.style.setProperty("--p", p.toFixed(3));
      steps.forEach((s, i) => s.classList.toggle("is-far", Math.abs(i - p) > 1.5));   // out of sight: not clickable either
    } else list.style.removeProperty("--p");
    if (veil) veil.style.setProperty("--how-p", prog.toFixed(3));
    draw();
  }
  if (!reduce) onScroll(update, sec);
  // phase index (segments on stacked screens, closed phase titles on desktop): each takes you to the middle of its phase
  const goTo = (k) => {
    const top = track.getBoundingClientRect().top + window.scrollY, total = track.offsetHeight - window.innerHeight;
    const y = top + total * (k + 0.5) / 4;
    if (window.__lenis) window.__lenis.scrollTo(y); else window.scrollTo({ top: y, behavior: "smooth" });
  };
  segs.forEach((s, k) => s.addEventListener("click", () => goTo(k)));
  sec.querySelectorAll(".how__go").forEach((b, k) => b.addEventListener("click", () => { if (!isStatic() && k !== phase) goTo(k); }));
  window.addEventListener("resize", () => { phase = -1; update(); resize(); });
  resize(); update();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  // idle pulse of the dots still to come (only while phase 1 is on screen)
  if (!reduce && "IntersectionObserver" in window) {
    let on = false, raf = 0, last = 0;
    const loop = (t) => {
      if (!on) return;
      raf = requestAnimationFrame(loop);
      if (t - last < 40 || phase > 0 || isStatic()) return;
      last = t; now = t; draw();
    };
    new IntersectionObserver((es) => { on = es[0].isIntersecting; cancelAnimationFrame(raf); if (on) raf = requestAnimationFrame(loop); }).observe(sec);
  }
}
