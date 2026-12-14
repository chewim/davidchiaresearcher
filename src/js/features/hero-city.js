/** Home hero: the isometric "city" drawn on canvas, pinned under "How I work". */
import { page, onScroll } from "../core.js";

/* ---------------------------------------------------------------------
 * Hero mesh — "research becomes product".
 * A subtle 3D wireframe surface (the research). Signals appear across it
 * and travel along the grid lines node by node toward one point, lighting
 * the vertices they pass. Each arrival brightens the point, lifts the
 * surface a little more and strengthens the vertical line rising from it:
 * evidence accumulating into a decision. Runs only while visible; a calm
 * static frame is drawn under prefers-reduced-motion.
 * ------------------------------------------------------------------- */

// Hero — isometric "blueprint city": research draws the plot, then a block is built and lights up

export function initHeroCity() {
  const hero = document.querySelector(".hero");
  if (!hero || hero.querySelector(".hero__mesh")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "hero__mesh hero__city";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const F_TOP = "#16140f", F_L = "#12100c", F_R = "#0f0d0a";
  let w = 0, h = 0, TW = 46, ox = 0, oy = 0, UH = 15;
  let raf = 0, running = false, last = 0;
  let cycle = { plot: 0, t0: 0 };

  const iso = (i, j) => [ox + (i - j) * TW / 2, oy + (i + j) * TW / 4];

  // Buildings that get "built" at the focal plot: [di, dj, height] per block.
  // A stepped footprint with different heights, not a single box.
  // Built from a height map (rows = j, columns = i, 0 = empty). Priority order = tallest first.
  const fromGrid = (g) => {
    const out = [];
    g.forEach((row, j) => row.forEach((hh, i) => { if (hh) out.push([i, j, hh]); }));
    return out.sort((p, q) => q[2] - p[2] || (p[0] + p[1]) - (q[0] + q[1]));
  };
  const SHAPES_L = [
    fromGrid([[3, 5, 7, 4, 2], [2, 4, 6, 3, 1], [1, 3, 4, 2, 0], [0, 1, 2, 1, 0]]),
    fromGrid([[2, 2, 4, 6, 3], [3, 1, 2, 4, 2], [5, 2, 1, 2, 1], [2, 3, 1, 0, 0]]),
  ];
  const SHAPES_S = [
    fromGrid([[3, 4, 2], [2, 3, 1], [1, 2, 1]]),
    fromGrid([[1, 3, 2], [2, 4, 1], [3, 1, 2]]),
  ];
  let shapes = SHAPES_L, anchor = null;

  function build() {
    shapes = w < 720 ? SHAPES_S : SHAPES_L;
    const span = Math.ceil((w + h * 2) / TW) + 4;
    // focal point on screen (where the product "appears")
    // building in the middle of the panorama, always above the text block
    const copy = hero.querySelector(".hero__copy");
    const room = copy ? copy.getBoundingClientRect().top - canvas.getBoundingClientRect().top : h * 0.5;
    const fx = w * 0.5;
    const hdr = document.getElementById("site-header");
    // measured as at the top of the page (the header is fixed), so it doesn't depend on scroll
    const top = hdr ? Math.max(0, hdr.offsetHeight - (canvas.getBoundingClientRect().top + window.scrollY)) : 0;
    // centre the building in the free band between the navbar and the text
    const fy = w < 720
      ? top + Math.min((h - top) * 0.24, 210)
      : Math.max(top + 6 * UH + 24, Math.min(top + (room - top) * 0.62, room - TW * 1.6));
    const cells = [];
    for (let j = -span; j < span; j++) for (let i = -span; i < span; i++) {
      const [x, y] = iso(i + 0.5, j + 0.5);
      if (x < -TW || x > w + TW || y < -TW * 2 || y > h + TW * 2) continue;
      cells.push({ i, j, x, y, d: Math.hypot(x - fx, (y - fy) * 1.6) });
    }
    cells.sort((a, b) => a.d - b.d);
    anchor = cells.length ? { i: cells[0].i, j: cells[0].j } : { i: 0, j: 0 };
    // the footprint grows from the anchor: shift it so its centre sits on the focal point
    const all = shapes.flat();
    anchor.i -= Math.round(all.reduce((m, c) => m + c[0], 0) / all.length);
    anchor.j -= Math.round(all.reduce((m, c) => m + c[1], 0) / all.length);
    // keep the footprint (of every shape) and the cells in front of it clear
    const reserved = new Set();
    shapes.forEach((shape) => shape.forEach(([a, b]) => {
      [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2], [2, 2]].forEach(([x, y]) => reserved.add((anchor.i + a + x) + "," + (anchor.j + b + y)));
    }));
    (w < 720 ? NOISE_S : NOISE_L).forEach(([a, b]) => reserved.add((anchor.i + a) + "," + (anchor.j + b)));
    // cells where small cubes can surface from the mesh: away from the building and the text
    const copyTop = room;
    // (and out of the column above the building, where the phase badge sits)
    spots = cells.filter((c) => !reserved.has(c.i + "," + c.j) && c.d > TW * 4.2 && c.y > top + TW * 1.6 && c.y < copyTop - TW * 0.4
      && !(Math.abs(c.x - fx) < TW * 3.2 && c.y < fy));
    focus = [fx, fy];
    hdrBottom = top;
    buildMesh();
  }

  // The mesh: the isometric grid drawn once to an offscreen canvas, with nodes at the
  // crossings and a radial fade, so it reads strongest around the building.
  let meshCv = null, spots = [], focus = [0, 0], ghosts = [], nextGhost = 0, hdrBottom = 0;
  function buildMesh() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    meshCv = meshCv || document.createElement("canvas");
    meshCv.width = Math.round(w * dpr); meshCv.height = Math.round(h * dpr);
    const m = meshCv.getContext("2d");
    m.setTransform(dpr, 0, 0, dpr, 0, 0);
    m.clearRect(0, 0, w, h);
    const span = Math.ceil((w + h * 2) / TW) + 4;
    m.lineWidth = 1; m.strokeStyle = "rgba(242, 240, 232, 0.16)"; m.beginPath();
    for (let k = -span; k <= span; k++) {
      const a = iso(k, -span), b = iso(k, span); m.moveTo(a[0], a[1]); m.lineTo(b[0], b[1]);
      const c = iso(-span, k), d = iso(span, k); m.moveTo(c[0], c[1]); m.lineTo(d[0], d[1]);
    }
    m.stroke();
    m.fillStyle = "rgba(242, 240, 232, 0.42)";
    for (let j = -span; j <= span; j++) for (let i = -span; i <= span; i++) {
      const [x, y] = iso(i, j);
      if (x < -2 || x > w + 2 || y < -2 || y > h + 2) continue;
      m.fillRect(x - 1, y - 1, 2, 2);
    }
    // radial fade: full around the building, never below ~30% so the panorama stays wide
    m.globalCompositeOperation = "destination-in";
    const R = Math.hypot(Math.max(focus[0], w - focus[0]), Math.max(focus[1], h - focus[1]));
    const g = m.createRadialGradient(focus[0], focus[1], TW * 1.5, focus[0], focus[1], R);
    g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.45, "rgba(0,0,0,0.55)"); g.addColorStop(1, "rgba(0,0,0,0.28)");
    m.fillStyle = g; m.fillRect(0, 0, w, h);
    // a faint warm glow on the plot where the building rises
    m.globalCompositeOperation = "source-over";
    const g2 = m.createRadialGradient(focus[0], focus[1], 0, focus[0], focus[1], TW * 4);
    g2.addColorStop(0, "rgba(240, 210, 122, 0.06)"); g2.addColorStop(1, "rgba(240, 210, 122, 0)");
    m.fillStyle = g2; m.fillRect(0, 0, w, h);

    // bright copy of the same mesh, revealed only inside the ripple band
    hiCv = hiCv || document.createElement("canvas");
    waveCv = waveCv || document.createElement("canvas");
    [hiCv, waveCv].forEach((c) => { c.width = meshCv.width; c.height = meshCv.height; });
    const hctx = hiCv.getContext("2d");
    hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hctx.lineWidth = 1; hctx.strokeStyle = "rgba(255, 236, 180, 0.5)"; hctx.beginPath();
    for (let k = -span; k <= span; k++) {
      const a = iso(k, -span), b = iso(k, span); hctx.moveTo(a[0], a[1]); hctx.lineTo(b[0], b[1]);
      const c = iso(-span, k), d = iso(span, k); hctx.moveTo(c[0], c[1]); hctx.lineTo(d[0], d[1]);
    }
    hctx.stroke();
    hctx.fillStyle = "rgba(255, 236, 180, 0.95)";
    for (let j = -span; j <= span; j++) for (let i = -span; i <= span; i++) {
      const [x, y] = iso(i, j);
      if (x < -2 || x > w + 2 || y < -2 || y > h + 2) continue;
      hctx.fillRect(x - 1.25, y - 1.25, 2.5, 2.5);
    }
    waveDpr = dpr;
  }

  // A soft wave of light that travels out from the building across the mesh, in perspective,
  // so the ground breathes instead of sitting still. Two waves, offset, every ~6 s.
  let hiCv = null, waveCv = null, waveDpr = 1;
  const WAVE = 6200;
  function drawWave(now) {
    if (!hiCv || !waveCv) return;
    const wctx = waveCv.getContext("2d");
    const Rmax = Math.hypot(w, h) * 0.75, band = TW * 1.2;
    wctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.globalCompositeOperation = "source-over";
    wctx.clearRect(0, 0, waveCv.width, waveCv.height);
    let any = false;
    for (const off of [0, 0.5]) {
      const k = ((now / WAVE) + off) % 1;
      const r = k * Rmax, a = 0.85 * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - k);
      if (a < 0.01) continue;
      any = true;
      wctx.setTransform(waveDpr, 0, 0, waveDpr * 0.5, focus[0] * waveDpr, focus[1] * waveDpr);   // flattened: isometric ripple
      const g = wctx.createRadialGradient(0, 0, Math.max(0, r - band), 0, 0, r + band);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.5, `rgba(0,0,0,${a})`); g.addColorStop(1, "rgba(0,0,0,0)");
      wctx.fillStyle = g;
      wctx.fillRect(-(r + band), -(r + band), (r + band) * 2, (r + band) * 2);
    }
    if (!any) return;
    wctx.setTransform(1, 0, 0, 1, 0, 0);
    wctx.globalCompositeOperation = "source-in";
    wctx.drawImage(hiCv, 0, 0);
    ctx.drawImage(waveCv, 0, 0, w, h);
  }

  // small cubes that surface from the mesh and sink back, here and there
  const G_UP = 900, G_HOLD = 1600, G_DOWN = 900, G_LIFE = G_UP + G_HOLD + G_DOWN;
  function updateGhosts(now) {
    ghosts = ghosts.filter((g) => now - g.t0 < G_LIFE);
    const maxG = w < 720 ? 3 : 7;
    if (now >= nextGhost && ghosts.length < maxG && spots.length) {
      const s = spots[Math.floor(Math.random() * spots.length)];
      if (!ghosts.some((g) => Math.abs(g.i - s.i) + Math.abs(g.j - s.j) < 3)) {
        ghosts.push({ i: s.i, j: s.j, hgt: 1 + Math.floor(Math.random() * 3), t0: now });
      }
      nextGhost = now + 350 + Math.random() * 500;
    }
  }
  function drawGhost(g, now) {
    const t = now - g.t0;
    const r = t < G_UP ? ease(t / G_UP) : t < G_UP + G_HOLD ? 1 : 1 - ease((t - G_UP - G_HOLD) / G_DOWN);
    if (r <= 0.01) return;
    const a = 0.1 + 0.22 * r;
    const { N, E, S, W } = corners(g.i, g.j, 0.04);
    poly([N, E, S, W], `rgba(240, 210, 122, ${0.05 * r})`, `rgba(240, 210, 122, ${0.3 * r})`);   // the cell lights up on the mesh
    drawBox({ i: g.i, j: g.j }, g.hgt * UH * r, `rgba(242, 240, 232, ${a})`, [`rgba(30, 27, 21, ${0.9 * r})`, `rgba(22, 20, 15, ${0.9 * r})`, `rgba(18, 16, 12, ${0.9 * r})`], null, 0.04);
  }

  function resize() {
    // phones: 1.5x is sharp enough for thin lines and halves the pixels to paint
    const dpr = Math.min(window.devicePixelRatio || 1, canvas.clientWidth < 720 ? 1.5 : 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    TW = w < 600 ? 44 : Math.round(Math.min(84, Math.max(60, w * 0.044))); UH = TW * 0.34;   // scales up on large screens
    ox = w * 0.5; oy = -h * 0.35;
    build();
  }

  function poly(pts, fill, stroke) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  }
  const up = (p, z) => [p[0], p[1] - z];

  function corners(i, j, m) {
    return { N: iso(i + m, j + m), E: iso(i + 1 - m, j + m), S: iso(i + 1 - m, j + 1 - m), W: iso(i + m, j + 1 - m) };
  }

  function drawBox(it, z, stroke, faces, glow, inset) {
    const { N, E, S, W } = corners(it.i, it.j, inset == null ? 0.1 : inset);
    const Nz = up(N, z), Ez = up(E, z), Sz = up(S, z), Wz = up(W, z);
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 18; }
    poly([W, S, Sz, Wz], faces[1], stroke);
    poly([S, E, Ez, Sz], faces[2], stroke);
    poly([Nz, Ez, Sz, Wz], faces[0], stroke);
    ctx.shadowBlur = 0;
  }

  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  // The hero tells the same story as "How I work", on a loop:
  // 1 understand (signals on the mesh) → 2 define (noise drops, the plot is outlined)
  // → 3 prioritize (cells numbered) → 4 build (blocks rise in that order) → hold → fade.
  const U = 1700, D = 1500, PR = 1500, RISE = 800, HOLD = 2600, FADE = 900;
  let STAG = 230;   // set per shape: bigger footprints rise faster, so the build stays ~2.5 s
  const tBuild = U + D + PR;
  const buildEnd = (n) => tBuild + STAG * (n - 1) + RISE;
  const cycleLen = (n) => buildEnd(n) + HOLD + FADE;
  const NOISE_L = [[-3, -1], [4, -2], [-2, 4], [5, 2], [-4, 2], [3, 5], [1, -3], [-1, -3], [5, -1], [-3, 5]];
  const NOISE_S = [[-2, -1], [3, -1], [-1, 3], [3, 2], [-2, 1], [1, -2]];

  // While the page is being scrolled the drawing holds still (and its clock
  // pauses), so the scroll gets the whole frame budget: no judder on phones
  let scrollingUntil = 0, prevNow = 0, heroCovered = false;
  const howEl = document.querySelector(".how");
  // the hero stays pinned under "How I work" (it slides over it): pin it by its bottom edge
  // when it is taller than the screen, and stop drawing while it is fully covered
  const setPin = () => document.documentElement.style.setProperty("--hero-pin", Math.min(0, window.innerHeight - hero.offsetHeight) + "px");
  setPin(); window.addEventListener("resize", setPin);
  onScroll(() => {
    scrollingUntil = performance.now() + 180;
    const cov = !!howEl && howEl.getBoundingClientRect().top <= 0;
    if (cov !== heroCovered) { heroCovered = cov; hero.classList.toggle("is-covered", cov); }   // hidden = not painted
  }, hero.closest(".stage") || hero);
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = prevNow ? now - prevNow : 0; prevNow = now;
    if (now < scrollingUntil) { cycle.t0 += dt; last = now; return; }
    if (heroCovered) { cycle.t0 += dt; last = now; return; }   // tapado por la capa de Cómo trabajo
    if (now - last < 33) return;                  // ~30fps is plenty for this
    last = now;
    render(now);
  }

  // outline of the footprint: the grid edges not shared by two cells of the building
  function perimeter(shape) {
    const set = new Set(shape.map(([a, b]) => a + "," + b));
    const has = (a, b) => set.has(a + "," + b);
    const edges = [];
    shape.forEach(([a, b]) => {
      if (!has(a, b - 1)) edges.push([[a, b], [a + 1, b]]);
      if (!has(a + 1, b)) edges.push([[a + 1, b], [a + 1, b + 1]]);
      if (!has(a, b + 1)) edges.push([[a + 1, b + 1], [a, b + 1]]);
      if (!has(a - 1, b)) edges.push([[a, b + 1], [a, b]]);
    });
    const cx = shape.reduce((s, [a]) => s + a + 0.5, 0) / shape.length;
    const cy = shape.reduce((s, [, b]) => s + b + 0.5, 0) / shape.length;
    const ang = ([[x1, y1], [x2, y2]]) => Math.atan2((y1 + y2) / 2 - cy, (x1 + x2) / 2 - cx);
    edges.sort((p, q) => ang(p) - ang(q));       // sweep around the plot
    const corners = new Map();
    edges.forEach((ed) => ed.forEach(([x, y]) => corners.set(x + "," + y, [x, y])));
    return { edges, corners: [...corners.values()] };
  }

  function render(now) {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1;
    if (meshCv) ctx.drawImage(meshCv, 0, 0, w, h);
    if (!reduce) drawWave(now);
    if (!reduce) { updateGhosts(now); ghosts.sort((p, q) => (p.i + p.j) - (q.i + q.j)).forEach((g) => drawGhost(g, now)); }
    let t = reduce ? buildEnd(shapes[cycle.plot].length) + 400 : now - cycle.t0;
    if (!reduce && t > cycleLen(shapes[cycle.plot % shapes.length].length)) { cycle.plot = (cycle.plot + 1) % shapes.length; cycle.t0 = now; t = 0; }
    const cur = shapes[cycle.plot % shapes.length];
    STAG = Math.min(230, 1900 / Math.max(1, cur.length - 1));
    const total = cycleLen(cur.length);
    const lit = 1 - clamp01((t - (total - FADE)) / FADE);
    const pU = clamp01(t / U), pD = clamp01((t - U) / D), pP = clamp01((t - U - D) / PR);
    const { edges, corners } = perimeter(cur);
    const P = (x, y) => iso(anchor.i + x, anchor.j + y);
    const noise = w < 720 ? NOISE_S : NOISE_L;

    // 1 · understand: signals light up across the mesh — the plot's cells (warm) and noise around it
    const sig = cur.map(([a, b], k) => ({ a, b, at: 0.1 + (k / cur.length) * 0.6, keep: true }))
      .concat(noise.map(([a, b], k) => ({ a, b, at: 0.04 + (k / noise.length) * 0.7, keep: false })));
    sig.forEach((s) => {
      const on = clamp01((pU - s.at) / 0.18);
      if (on <= 0) return;
      const off = s.keep ? clamp01((pP - 0.1) / 0.5) : clamp01(pD / 0.5);   // 2 · noise drops; 3 · kept signals become numbers
      const al = on * (1 - off) * lit;
      if (al <= 0.01) return;
      const [x, y] = P(s.a + 0.5, s.b + 0.5);
      const fresh = 1 - clamp01((pU - s.at - 0.15) / 0.3);
      if (fresh > 0) {
        ctx.strokeStyle = `rgba(240, 210, 122, ${0.5 * fresh * al})`;
        ctx.beginPath(); ctx.arc(x, y, 3 + (1 - fresh) * TW * 0.34, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = s.keep ? `rgba(240, 210, 122, ${0.95 * al})` : `rgba(242, 240, 232, ${0.7 * al})`;
      ctx.beginPath(); ctx.arc(x, y, s.keep ? 3.2 : 2.5, 0, Math.PI * 2); ctx.fill();
    });

    // 2 · define: a dashed outline closes around the signals that matter
    if (pD > 0) {
      ctx.save();
      ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
      ctx.strokeStyle = `rgba(240, 210, 122, ${(0.2 + 0.6 * pD) * lit})`;
      const shown = edges.length * clamp01((pD - 0.2) / 0.75);
      edges.forEach(([[x1, y1], [x2, y2]], k) => {
        const f = clamp01(shown - k);
        if (f <= 0) return;
        const a = P(x1, y1), b = P(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      });
      ctx.restore();
    }

    // 3 · prioritize: the cells inside the outline get their order, then construction guides go up
    if (pP > 0) {
      ctx.save();
      ctx.setLineDash([2, 5]);
      cur.forEach(([a, b], k) => {
        const f = clamp01((pP - k * (0.55 / cur.length)) / 0.25);
        if (f <= 0) return;
        const gone = clamp01((t - tBuild - k * STAG) / (RISE * 0.6));   // the number leaves as its block rises
        poly([P(a, b), P(a + 1, b), P(a + 1, b + 1), P(a, b + 1)], `rgba(240, 210, 122, ${0.07 * f * lit})`, `rgba(240, 210, 122, ${0.28 * f * lit})`);
        if (gone < 1 && k < 5) {   // only the first ones carry a number: the priority reads without clutter
          const [x, y] = P(a + 0.5, b + 0.5);
          ctx.fillStyle = `rgba(240, 210, 122, ${0.9 * f * (1 - gone) * lit})`;
          ctx.font = `600 ${Math.round(TW * 0.21)}px "JetBrains Mono", monospace`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(k + 1), x, y + 1);
        }
      });
      ctx.restore();
      const gA = clamp01((pP - 0.4) / 0.4) * (1 - clamp01((t - tBuild) / (buildEnd(cur.length) - tBuild)));
      if (gA > 0) {
        const maxH = Math.max(...cur.map((c) => c[2])) * UH * 1.25;
        ctx.save(); ctx.setLineDash([3, 5]);
        ctx.strokeStyle = `rgba(240, 210, 122, ${0.4 * gA * lit})`;
        corners.forEach(([x, y]) => {
          const p = P(x, y);
          ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - maxH * clamp01((pP - 0.4) / 0.5)); ctx.stroke();
        });
        ctx.restore();
      }
    }

    // 4 · build: blocks rise in priority order (drawn back to front)
    if (t > tBuild) {
      // keep the outline visible under the building
      ctx.save(); ctx.setLineDash([4, 4]);
      ctx.strokeStyle = `rgba(240, 210, 122, ${0.5 * lit})`;
      edges.forEach(([[x1, y1], [x2, y2]]) => { const a = P(x1, y1), b = P(x2, y2); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
      ctx.restore();
      cur.map(([a, b, hh], k) => ({ i: anchor.i + a, j: anchor.j + b, hgt: hh, k }))
        .sort((p, q) => (p.i + p.j) - (q.i + q.j) || p.i - q.i)
        .forEach((it) => drawBlock(it, t, lit));
      const end = buildEnd(cur.length);
      if (t > end && lit > 0) {          // dashed ring over the tallest block once the building stands
        const top = cur.reduce((m, c) => (c[2] > m[2] ? c : m), cur[0]);
        const c = up(P(top[0] + 0.5, top[1] + 0.5), top[2] * UH);
        ctx.save(); ctx.setLineDash([2, 4]);
        ctx.strokeStyle = `rgba(240, 210, 122, ${0.45 * lit * clamp01((t - end) / 400)})`;
        ctx.beginPath(); ctx.arc(c[0], c[1], TW * 0.6, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // (no phase chip in the hero: the phases are named in "How I work", right below)
  }

  function drawBlock(it, t, lit) {
    const r = ease(clamp01((t - tBuild - it.k * STAG) / RISE));
    if (r <= 0) return;
    const H = it.hgt * UH * r;
    const a = 0.25 + 0.75 * lit;
    const edge = `rgba(255, 226, 150, ${0.12 + 0.7 * lit})`;
    const faces = lit > 0.05 ? [`rgba(70, 58, 28, ${a})`, `rgba(48, 40, 20, ${a})`, `rgba(38, 32, 16, ${a})`] : [F_TOP, F_L, F_R];
    drawBox({ i: it.i, j: it.j }, H, edge, faces, lit > 0.2 ? `rgba(255, 205, 100, ${0.45 * lit})` : null, 0.04);
  }

  // The first loop starts with the signals already found (no empty wait on arrival); when the hero
  // leaves the screen and comes back, the story resumes where it was instead of starting over.
  const LEAD = U;
  let pausedAt = 0;
  function start() {
    if (running || reduce) return;
    running = true;
    const now = performance.now();
    cycle.t0 = pausedAt ? cycle.t0 + (now - pausedAt) : now - LEAD;
    pausedAt = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() { if (running) pausedAt = performance.now(); running = false; cancelAnimationFrame(raf); }

  cycle.t0 = performance.now() - LEAD;
  resize();
  render(performance.now());
  // Mobile browsers resize the viewport while scrolling (address bar);
  // only rebuild when the width changes or the height changes a lot
  let lastW = window.innerWidth, lastH = window.innerHeight;
  window.addEventListener("resize", () => {
    const dw = window.innerWidth !== lastW, dh = Math.abs(window.innerHeight - lastH) > 160;
    if (!dw && !dh) return;
    lastW = window.innerWidth; lastH = window.innerHeight;
    resize(); render(performance.now());
  });
  if (reduce) return;
  if ("IntersectionObserver" in window) {
    let vis = false;
    new IntersectionObserver((e) => { vis = e[0].isIntersecting; vis && !document.hidden ? start() : stop(); }).observe(hero);
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : vis && start()));
  } else start();
}
