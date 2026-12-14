/**
 * Progressive-enhancement layer: scroll reveal, scrollspy, floating actions,
 * reading time + TOC spy (case pages), copy-to-clipboard.
 * Runs after components.js has injected the header/footer.
 * Everything here is additive — if a piece fails, the page still works.
 */
(function () {
  const page = document.body.dataset.page;
  const lang = document.documentElement.lang === "en" ? "en" : "es";
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const strings =
    lang === "en"
      ? {
          backToTop: "Back to top",
          contact: "Contact",
          talk: "Let's talk",
          book: "Book 15 min",
          cv: "View CV",
          reading: "Reading",
          copied: "Copied",
        }
      : {
          backToTop: "Volver arriba",
          contact: "Contactar",
          talk: "Hablemos",
          book: "Agendar 15 min",
          cv: "Ver CV",
          reading: "Lectura",
          copied: "Copiado",
        };

  const homePage = lang === "es" ? "index-es.html" : "index.html";
  const contactHref = page === "home" ? "#contacto" : `${homePage}#contacto`;

  /* ---------------------------------------------------------------------
   * Scroll reveal — global motion system.
   * HTML carries the intent (.reveal / .reveal-title / .reveal-visual /
   * .reveal-group > .stagger-item); this only wires up the mask-title
   * line split and the IntersectionObserver activation. Content is never
   * permanently hidden: if JS or IO is unavailable, everything is shown.
   * ------------------------------------------------------------------- */
  // Data saver or a very slow connection: lighter experience (no auto slideshows / autoplay)
  (function () {
    const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) document.documentElement.classList.add("is-lite");
  })();

  function splitTitleLines(el) {
    if (el.dataset.split === "1") return;
    // <br> in the markup marks a deliberate break (e.g. one sentence per line);
    // each part still wraps naturally (balanced) if it doesn't fit the width
    const parts = el.innerHTML.split(/<br\s*\/?>/i).map((h) => {
      const d = document.createElement("div"); d.innerHTML = h; return d.textContent.trim().replace(/\s+/g, " ");
    }).filter(Boolean);
    if (parts.join(" ").split(" ").length < 2) return; // nothing meaningful to split

    // Measure line breaks on the actual continuous text run (not separate
    // word spans), with Range() over the real text node, so the lines we
    // lock in are exactly the ones the browser lays out.
    // If a deliberate part doesn't fit on one line (narrow screens), drop the
    // <br>s and balance the whole sentence instead, so no line is left orphaned
    const measure = (list) => {
    const lines = [];
    list.forEach((text) => {
      const words = text.split(" ");
      el.textContent = text;
      const textNode = el.firstChild;
      const range = document.createRange();
      let lineStart = 0, lastTop = null, pos = 0;
      words.forEach((word) => {
        const start = pos;
        const end = start + word.length;
        pos = end + 1; // skip the following space
        range.setStart(textNode, start);
        range.setEnd(textNode, end);
        const top = range.getBoundingClientRect().top;
        if (lastTop === null) lastTop = top;
        if (top !== lastTop) {
          lines.push(text.slice(lineStart, start).trim());
          lineStart = start;
          lastTop = top;
        }
      });
      lines.push(text.slice(lineStart).trim());
    });
    return lines;
    };
    let lines = measure(parts);
    if (parts.length > 1 && lines.length > parts.length) lines = measure([parts.join(" ")]);
    // Avoid a single-word last line: pull one word down from the line above
    const n = lines.length;
    if (n > 1 && !/\s/.test(lines[n - 1]) && lines[n - 2].split(" ").length >= 3) {
      const prev = lines[n - 2].split(" ");
      lines[n - 1] = prev.pop() + " " + lines[n - 1];
      lines[n - 2] = prev.join(" ");
    }

    el.textContent = "";
    lines.forEach((lineText, i) => {
      const mask = document.createElement("span");
      mask.className = "reveal-line-mask";
      const inner = document.createElement("span");
      inner.className = "reveal-line-inner";
      inner.style.transitionDelay = `${i * 70}ms`;
      inner.textContent = lineText;
      mask.appendChild(inner);
      el.appendChild(mask);
    });

    el.dataset.split = "1";
    el.classList.add("is-split");
    applyGlow(el);
    // once the lines have slid in, drop the clipping so nothing (descenders, glow) gets cut
    const unclipAll = () => setTimeout(() => el.classList.add("is-revealed"), 1300);
    if (el.classList.contains("is-visible") || prefersReducedMotion) unclipAll();
    else new MutationObserver((list, obs) => {
      if (el.classList.contains("is-visible")) { obs.disconnect(); unclipAll(); }
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  }

  // One glowing word per screen (data-glow on the title), like the banner's "builder"
  function applyGlow(el) {
    const word = el.dataset.glow;
    if (!word) return;
    const re = new RegExp("(^|\\s)(" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?=[\\s.,;:!?]|$)", "i");
    const inners = el.querySelectorAll(".reveal-line-inner");
    for (const inner of inners) {
      const m = inner.textContent.match(re);
      if (!m) continue;
      const i = m.index + m[1].length;
      const txt = inner.textContent;
      inner.textContent = "";
      inner.append(txt.slice(0, i));
      const s = document.createElement("span");
      s.className = "glow-word";
      s.textContent = txt.slice(i, i + m[2].length);
      inner.append(s, txt.slice(i + m[2].length));
      break;
    }
    // the line masks clip the glow during the reveal; let it breathe afterwards
    const unclip = () => setTimeout(() => el.classList.add("is-revealed"), 1300);
    if (el.classList.contains("is-visible") || prefersReducedMotion) unclip();
    else new MutationObserver((list, obs) => {
      if (el.classList.contains("is-visible")) { obs.disconnect(); unclip(); }
    }).observe(el, { attributes: true, attributeFilter: ["class"] });
  }

  /* Structural groups: rather than hand-tagging every paragraph, card and
   * figure across every page with .stagger-item, we recognize the site's
   * existing containers and reveal their direct children in sequence.
   * Adding a new case study or section automatically inherits the same
   * rhythm — nothing to remember to tag by hand. */
  const AUTO_GROUPS = [
    { container: ".case-section", items: "h2, h3, p, ul, ol, figure, blockquote, table, .callout", step: 90 },
    { container: ".evidence-flow", items: ".evidence-flow__step, .evidence-flow__arrow", step: 100 },
    { container: ".card-grid", items: ".project-card", step: 90 },
    { container: ".capability-grid", items: ".capability-card", step: 70 },
    { container: ".cv-section", items: ".cv-item, .tag-list", step: 70 },
  ];

  function directChildren(el, selector) {
    return Array.from(el.children).filter((child) => child.matches(selector));
  }

  function revealFamilyFor(el) {
    if (el.tagName === "FIGURE" || el.classList.contains("case-figure")) return "reveal-visual";
    return "reveal";
  }

  function prepareAutoGroups() {
    const groups = [];
    AUTO_GROUPS.forEach(({ container, items, step }) => {
      document.querySelectorAll(container).forEach((group) => {
        const children = directChildren(group, items);
        if (!children.length) return;
        children.forEach((child) => {
          if (!child.classList.contains("reveal") && !child.classList.contains("reveal-visual")) {
            child.classList.add(revealFamilyFor(child));
          }
        });
        group.classList.add("reveal-group");
        groups.push({ el: group, children, step });
      });
    });
    return groups;
  }

  function showAllRevealTargets() {
    document
      .querySelectorAll(".reveal, .reveal-title, .reveal-visual")
      .forEach((el) => el.classList.add("is-visible"));
  }

  /* ---------------------------------------------------------------------
   * Media frames: wraps every case figure and card image in one fixed 16:9
   * frame; the image fills it (object-fit: cover), so every image has the
   * same size, radius and border. Without JS images render as before.
   * ------------------------------------------------------------------- */
  function initMediaFrames() {
    document.querySelectorAll(".case-figure img, .project-card__image").forEach((img) => {
      if (img.closest(".media-frame")) return;
      const frame = document.createElement("span");
      frame.className = "media-frame";
      img.parentNode.insertBefore(frame, img);
      frame.appendChild(img);
    });
  }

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
  function initHeroCity() {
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
    window.addEventListener("scroll", () => {
      scrollingUntil = performance.now() + 180;
      const cov = !!howEl && howEl.getBoundingClientRect().top <= 0;
      if (cov !== heroCovered) { heroCovered = cov; hero.classList.toggle("is-covered", cov); }   // hidden = not painted
    }, { passive: true });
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

    function start() { if (running || reduce) return; running = true; cycle.t0 = performance.now(); raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); }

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

  /* ---------------------------------------------------------------------
   * "How I work": a sticky panel that narrates the 3 phases as you scroll.
   * The drawing is scrubbed by scroll: signals appear on the mesh (understand),
   * the noise drops and a footprint is marked (prioritize), blocks rise (build).
   * ------------------------------------------------------------------- */
  function initHow() {
    const sec = document.querySelector(".how");
    if (!sec) return;
    const track = sec.querySelector(".how__track");
    const steps = Array.from(sec.querySelectorAll(".how__step"));
    const caps = Array.from(sec.querySelectorAll(".how__cap > span"));
    const bar = sec.querySelector(".how__rail i");
    const count = sec.querySelector(".how__count b");
    const canvas = sec.querySelector(".how__canvas");
    const ctx = canvas && canvas.getContext("2d");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const short = window.matchMedia("(max-height: 600px)");      // landscape phones: no sticky panel
    const isStatic = () => reduce || short.matches;

    // footprint [di, dj, height], from the hero building
    const SHAPE = [[0, 0, 6], [1, 0, 4], [0, 1, 4], [2, 0, 2], [1, 1, 2], [0, 2, 2], [2, 1, 1], [1, 2, 1]];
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
      ox = bx + bw / 2; oy = by + bh * 0.7 - TW * 0.75;     // footprint centred, room above for the tallest block
      draw();
    }
    function draw() {
      if (!ctx || !w) return;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      const p1 = c01(prog * 4), pD = c01(prog * 4 - 1), p2 = c01(prog * 4 - 2), p3 = c01(prog * 4 - 3);
      // mesh with a radial fade
      const R = Math.max(bw, bh) * (w > bw + 1 ? 0.8 : 0.62), [cx, cy] = iso(1.5, 1.5);
      const span = Math.ceil(Math.max(w, h) / TW) + 3;
      for (let k = -span; k <= span; k++) {
        [[iso(k, -span), iso(k, span)], [iso(-span, k), iso(span, k)]].forEach(([a, b]) => {
          ctx.strokeStyle = "rgba(242, 240, 232, 0.09)"; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        });
      }
      const vg = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
      const bgm = (getComputedStyle(sec).backgroundColor.match(/\d+/g) || [19, 17, 13]).slice(0, 3).join(", ");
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

      // 2 · define: the problem is framed — a dashed outline closes around the signals that matter
      if (pD > 0) {
        const set = new Set(SHAPE.map(([a, b]) => a + "," + b)), has = (a, b) => set.has(a + "," + b);
        const edges = [];
        SHAPE.forEach(([a, b]) => {
          if (!has(a, b - 1)) edges.push([[a, b], [a + 1, b]]);
          if (!has(a + 1, b)) edges.push([[a + 1, b], [a + 1, b + 1]]);
          if (!has(a, b + 1)) edges.push([[a + 1, b + 1], [a, b + 1]]);
          if (!has(a - 1, b)) edges.push([[a, b + 1], [a, b]]);
        });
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

      // 3 · prioritize: the cells inside the outline are numbered in order
      SHAPE.forEach(([a, b], k) => {
        const f = c01((p2 - 0.2 - k * 0.07) / 0.2);
        if (f <= 0) return;
        const fade = 1 - c01(p3 * 1.4);
        poly([iso(a, b), iso(a + 1, b), iso(a + 1, b + 1), iso(a, b + 1)], `rgba(240, 210, 122, ${0.1 * f})`, `rgba(240, 210, 122, ${(0.15 + 0.35 * f) * (0.4 + 0.6 * fade)})`);
        if (fade > 0.05) {
          const [x, y] = iso(a + 0.5, b + 0.5);
          ctx.fillStyle = `rgba(240, 210, 122, ${0.85 * f * fade})`;
          ctx.font = `600 ${Math.round(TW * 0.2)}px "JetBrains Mono", monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(k + 1), x, y + TW * 0.02);
        }
      });

      // 4 · build: blocks rise in priority order, back to front for drawing
      const order = SHAPE.map((s, k) => ({ s, k })).sort((p, q) => (p.s[0] + p.s[1]) - (q.s[0] + q.s[1]) || p.s[0] - q.s[0]);
      order.forEach(({ s: [a, b, hh], k }) => {
        const r = ease(c01((p3 - k * 0.07) / 0.35));
        if (r <= 0) return;
        const z = hh * UH * r, m = 0.04;
        const N = iso(a + m, b + m), E = iso(a + 1 - m, b + m), S = iso(a + 1 - m, b + 1 - m), W = iso(a + m, b + 1 - m);
        const edge = "rgba(255, 226, 150, 0.85)";
        ctx.shadowColor = "rgba(255, 205, 100, 0.4)"; ctx.shadowBlur = 16;
        poly([W, S, up(S, z), up(W, z)], "rgba(48, 40, 20, 0.97)", edge);
        poly([S, E, up(E, z), up(S, z)], "rgba(38, 32, 16, 0.97)", edge);
        poly([up(N, z), up(E, z), up(S, z), up(W, z)], "rgba(70, 58, 28, 0.97)", edge);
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
        steps.forEach((s, k) => { s.classList.toggle("is-active", k === ph); s.classList.toggle("is-done", k < ph); });
        if (isStatic()) steps.forEach((s) => s.classList.add("is-active"));
        caps.forEach((c, k) => c.classList.toggle("is-on", k === ph));
        if (count) count.textContent = "0" + (ph + 1);
      }
      if (bar) bar.style.transform = `scaleX(${prog})`;
      draw();
    }
    let tick = false;
    const onScroll = () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; update(); }); } };
    if (!reduce) window.addEventListener("scroll", onScroll, { passive: true });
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

  /* Research cases: the chain (starting point → finding → decision) plays in when the case is on screen */


  /* Recognition: a sticky panel where the laurels light up one after the other as you scroll */
  // Product cards: quick crossfade through several product images
  function initPicSlides() {
    // The images only play when the visitor is paying attention to that card:
    // desktop → while hovering it; touch → the card centred on screen, once scrolling stops.
    // One card at a time, one loop, then back to the cover. Scrolling pauses it.
    const pics = Array.from(document.querySelectorAll(".pic--slides[data-slides]"));
    if (!pics.length || document.documentElement.classList.contains("is-lite") || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const STEP = 1700, FIRST = 450, IDLE = 650;
    const hover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const cards = pics.map((pic) => {
      const srcs = pic.dataset.slides.split(",").filter(Boolean);
      const c = { pic, srcs, built: false, idx: 0, timer: null, slides: [], dots: [], left: 0 };
      c.build = () => {
        if (c.built) return; c.built = true;
        c.slides = srcs.map((src) => {
          const im = new Image();
          im.className = "pic__slide"; im.alt = ""; im.decoding = "async"; im.src = src;
          im.setAttribute("aria-hidden", "true"); im.style.objectPosition = "50% 50%";
          pic.appendChild(im); return im;
        });
        const bar = document.createElement("span"); bar.className = "pic__dots"; bar.setAttribute("aria-hidden", "true");
        for (let k = 0; k <= srcs.length; k++) { const d = document.createElement("i"); if (!k) d.className = "is-on"; bar.appendChild(d); c.dots.push(d); }
        pic.appendChild(bar);
      };
      c.show = (k) => {
        c.idx = k;
        pic.classList.toggle("is-moved", k > 0);
        c.slides.forEach((im, j) => im.classList.toggle("is-on", j === k - 1));
        c.dots.forEach((d, j) => d.classList.toggle("is-on", j === k));
      };
      c.tick = () => {
        const k = (c.idx + 1) % (srcs.length + 1);
        const im = c.slides[k - 1];
        if (im && !im.complete) { c.timer = setTimeout(c.tick, 200); return; }
        c.show(k); c.left--;
        if (c.left > 0) c.timer = setTimeout(c.tick, k === 0 ? STEP * 1.6 : STEP); else c.timer = null;
      };
      c.play = () => { c.build(); if (c.timer) return; c.left = srcs.length + 1 - c.idx; c.timer = setTimeout(c.tick, FIRST); };
      c.pause = () => { clearTimeout(c.timer); c.timer = null; };
      c.reset = () => { c.pause(); if (c.idx) c.show(0); };
      return c;
    });

    if (hover) {
      cards.forEach((c) => {
        const entry = c.pic.closest(".entry") || c.pic;
        entry.addEventListener("mouseenter", () => { c.build(); c.play(); });
        entry.addEventListener("mouseleave", () => c.reset());
        // preload when it comes near, so the first hover is instant
        if ("IntersectionObserver" in window) new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { c.build(); io.disconnect(); } }), { rootMargin: "300px 0px" }).observe(c.pic);
      });
      return;
    }
    // touch: play the card nearest the centre of the screen once the scroll settles
    let idleT = 0, active = null;
    const pick = () => {
      const mid = window.innerHeight / 2;
      let best = null, bd = Infinity;
      cards.forEach((c) => {
        const r = c.pic.getBoundingClientRect();
        // stacked cards: ignore the part hidden under the next card
        const nx = c.pic.closest(".entry")?.nextElementSibling;
        const bot = nx ? Math.min(r.bottom, nx.getBoundingClientRect().top) : r.bottom;
        if (bot - r.top < r.height * 0.6) return;
        if (bot < window.innerHeight * 0.2 || r.top > window.innerHeight * 0.8) return;
        const d = Math.abs(r.top + (bot - r.top) / 2 - mid);
        if (d < bd) { bd = d; best = c; }
      });
      return best;
    };
    const settle = () => {
      const c = pick();
      if (c !== active) { if (active) active.reset(); active = c; }
      if (c) c.play();
    };
    window.addEventListener("scroll", () => {
      if (active) active.pause();
      clearTimeout(idleT); idleT = setTimeout(settle, IDLE);
      cards.forEach((c) => { if (!c.built) { const r = c.pic.getBoundingClientRect(); if (r.top < window.innerHeight * 1.5 && r.bottom > -200) c.build(); } });
    }, { passive: true });
  }

  // Mobile: each project card enters in reading order (line, number, title, button, image, text)
  function initEntryCue() {
    const mq = window.matchMedia("(max-width: 720px)");
    if (!mq.matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const items = Array.from(document.querySelectorAll(".split__list .entry"));
    if (!items.length) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -18% 0px" });
    items.forEach((it) => {
      // cards already on screen at load are shown straight away
      if (it.getBoundingClientRect().top < innerHeight * 0.82) return;
      it.classList.add("is-cue"); io.observe(it);
    });
  }

  // Autoplay videos only download and play while on screen (saves data on slow networks)
  function initLazyVideos() {
    const vids = Array.from(document.querySelectorAll("video[data-autoplay]"));
    if (!vids.length) return;
    const lite = document.documentElement.classList.contains("is-lite");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    vids.forEach((v) => { v.muted = true; if (lite || reduce) v.setAttribute("controls", ""); });
    if (lite || reduce || !("IntersectionObserver" in window)) return;   // poster + controls: plays on demand
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) { if (v.preload !== "auto") v.preload = "auto"; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
      else v.pause();
    }), { rootMargin: "200px 0px", threshold: 0.15 });
    vids.forEach((v) => io.observe(v));
  }

  // Offline / slow-network support: cache the site after the first visit

  // Desktop con ratón o trackpad: scroll suave con Lenis (lerp 0.08, mismo "peso" en toda la web).
  // Táctil, ahorro de datos y movimiento reducido se quedan con el scroll nativo; la librería solo
  // se descarga cuando se va a usar.
  function initSmoothScroll() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || prefersReducedMotion) return;
    if (document.documentElement.classList.contains("is-lite")) return;
    const start = () => {
      if (!window.Lenis || window.__lenis) return;
      const hdr = document.getElementById("site-header");
      window.__lenis = new Lenis({ lerp: 0.08, smoothWheel: true, autoRaf: true, allowNestedScroll: true,
        anchors: { offset: -((hdr && hdr.offsetHeight) || 64) } });
    };
    if (window.Lenis) return start();
    const sc = document.createElement("script");
    sc.src = "js/lenis.min.js?v=1.3.30";
    sc.async = true;
    sc.onload = start;
    document.head.appendChild(sc);
  }

  function initServiceWorker() {
    if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || location.hostname === "localhost")) return;
    window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
  }

  function initAwards() {
    const items = Array.from(document.querySelectorAll(".awards .laur"));
    if (!items.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { items.forEach((it) => it.classList.add("is-lit")); return; }
    const sec = document.querySelector(".awards");
    const inner = sec.querySelector(".awards__inner");
    const marks = [0.22, 0.62]; // share of the pause at which each laurel lights
    let tick = false;
    const update = () => {
      tick = false;
      const pinned = getComputedStyle(inner).position === "sticky";
      if (pinned) {
        const r = sec.getBoundingClientRect();
        const top = parseFloat(getComputedStyle(inner).top) || 0;
        const span = Math.max(1, r.height - inner.offsetHeight);
        const p = (top - r.top) / span;
        items.forEach((it, k) => it.classList.toggle("is-lit", p >= marks[k % marks.length]));
      } else {
        items.forEach((it, k) => { const b = it.getBoundingClientRect(); it.classList.toggle("is-lit", b.top + b.height / 2 < innerHeight * (k === 0 ? 0.82 : 0.48)); });
      }
    };
    window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
    window.addEventListener("resize", update); update();
  }



  /* Touch screens have no hover: the gallery shot nearest the centre shows its real colour */
  function initWallTouch() {
    const wall = document.querySelector(".parallax-wall");
    if (!wall || !window.matchMedia("(hover: none)").matches) return;
    const imgs = Array.from(wall.querySelectorAll(".parallax-wall__col img"));
    let on = null, tick = false, visible = false;
    function update() {
      tick = false;
      const cx = innerWidth / 2, cy = innerHeight / 2;
      let best = null, bd = Infinity;
      imgs.forEach((im) => { const r = im.getBoundingClientRect(); const d = Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy); if (d < bd) { bd = d; best = im; } });
      if (best !== on) { on && on.classList.remove("is-lit"); best && best.classList.add("is-lit"); on = best; }
    }
    if ("IntersectionObserver" in window) new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible) update(); }).observe(wall);
    window.addEventListener("scroll", () => { if (visible && !tick) { tick = true; requestAnimationFrame(update); } }, { passive: true });
  }

  /* Inner pages: a "back" link at the top. Goes back in history when the visitor came from this site,
     otherwise to the matching section of the home. */
  function initBackLink() {
    const page = document.body.dataset.page;
    if (!page || page === "home" || page === "ds") return;
    const box = document.querySelector("main .container");
    if (!box) return;
    const es = lang === "es";
    const home = es ? "index-es.html" : "index.html";
    const target = { case: "#investigaciones", product: "#productos" }[page] || "";
    const a = document.createElement("a");
    a.className = "backlink";
    a.href = home + target;
    a.innerHTML = `<span aria-hidden="true">←</span>${es ? "Volver" : "Back"}`;
    a.addEventListener("click", (e) => {
      let sameSite = false;
      try { sameSite = document.referrer && new URL(document.referrer).origin === location.origin; } catch (_) {}
      if (sameSite && history.length > 1) { e.preventDefault(); history.back(); }
    });
    box.prepend(a);
  }



  /* ---------------------------------------------------------------------
   * Product galleries: prev/next buttons scroll the strip by one shot;
   * .js-zoom opens the image in a lightbox (click or Esc closes it).
   * ------------------------------------------------------------------- */
  function initGalleries() {
    document.querySelectorAll(".gallery").forEach((g) => {
      const strip = g.querySelector(".gallery__strip");
      const btns = g.querySelectorAll(".gallery__btn");
      if (!strip) return;
      const update = () => {
        const max = strip.scrollWidth - strip.clientWidth - 2;
        btns.forEach((b) => {
          b.disabled = b.dataset.dir === "-1" ? strip.scrollLeft <= 2 : strip.scrollLeft >= max;
        });
      };
      btns.forEach((b) => b.addEventListener("click", () => {
        const shot = strip.querySelector(".shot");
        const step = shot ? shot.getBoundingClientRect().width + 16 : strip.clientWidth * 0.8;
        strip.scrollBy({ left: step * Number(b.dataset.dir), behavior: "smooth" });
      }));
      strip.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
      update();
    });

    let box = null, opener = null;
    const close = () => {
      if (!box) return;
      box.remove();
      box = null;
      document.removeEventListener("keydown", onKey);
      if (opener) opener.focus({ preventScroll: true });
      if (window.__lenis) window.__lenis.start();
    };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.querySelectorAll(".js-zoom").forEach((btn) => btn.addEventListener("click", () => {
      const img = btn.querySelector("img");
      if (!img || box) return;
      opener = btn;
      box = document.createElement("div");
      box.className = "lightbox";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", img.alt);
      const label = document.documentElement.lang === "es" ? "Cerrar imagen" : "Close image";
      box.innerHTML = `<img src="${img.currentSrc || img.src}" alt=""><button type="button" aria-label="${label}">✕</button>`;
      box.querySelector("img").alt = img.alt;
      box.addEventListener("click", close);
      document.body.appendChild(box);
      if (window.__lenis) window.__lenis.stop();
      document.addEventListener("keydown", onKey);
      box.querySelector("button").focus({ preventScroll: true });
    }));
  }

  /* ---------------------------------------------------------------------
   * Parallax wall: a tilted wall of product screens; its three columns
   * drift upward at different speeds while the section crosses the
   * viewport. Static under prefers-reduced-motion.
   * ------------------------------------------------------------------- */
  function initParallaxWall() {
    const wall = document.querySelector(".parallax-wall");
    if (!wall) return;
    // decode the images ahead of time (once the page is idle), so reaching the wall
    // from either direction never stalls the scroll
    const warm = () => wall.querySelectorAll("img").forEach((im) => { im.loading = "eager"; if (im.decode) im.decode().catch(() => {}); });
    window.addEventListener("load", () => ("requestIdleCallback" in window ? requestIdleCallback(warm, { timeout: 3000 }) : setTimeout(warm, 1500)));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // the browser moves the columns itself (CSS scroll-timeline): nothing to do here
    if (window.CSS && CSS.supports("animation-timeline: view()")) return;
    const cols = Array.from(wall.querySelectorAll(".parallax-wall__col"));
    const RANGE = 420, LAG = 210;
    // Touch screens: scroll runs on its own thread and a JS-driven parallax lags behind it
    // (that's the judder). Keep the staggered columns, but fixed.
    if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) {
      cols.forEach((c) => {
        const s = parseFloat(c.dataset.speed || "1");
        c.style.transform = `translate3d(0, ${(0.15 * RANGE * s * 2).toFixed(1)}px, 0)`;
      });
      return;
    }
    let ticking = false, visible = false;
    const update = () => {
      ticking = false;
      const r = wall.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.max(0, Math.min(1, (vh - r.top) / (vh + r.height)));
      cols.forEach((c) => {
        const s = parseFloat(c.dataset.speed || "1");
        // the columns lag behind the scroll (≈0.75–0.9×), so the wall adds weight instead of rushing past
        c.style.transform = `translate3d(0, ${((p - 0.5) * LAG * s * 2).toFixed(1)}px, 0)`;
      });
    };
    const onScroll = () => {
      if (!visible || ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) update(); }, { rootMargin: "200px 0px" }).observe(wall);
    } else { visible = true; }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

  function initReveal() {
    function run() {
      const titles = document.querySelectorAll(".reveal-title");
      titles.forEach(splitTitleLines);

      if (prefersReducedMotion || !("IntersectionObserver" in window)) {
        // Still group + split for correct static layout; the reduced-motion
        // CSS block neutralizes the transitions themselves.
        prepareAutoGroups();
        showAllRevealTargets();
        return;
      }

      const groups = prepareAutoGroups();

      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          });
        },
        { threshold: 0, rootMargin: "0px 0px -20% 0px" }
      );
      // Individually-marked elements outside any auto-group (hero, page intros).
      document
        .querySelectorAll(".reveal, .reveal-title, .reveal-visual")
        .forEach((el) => {
          if (!el.closest(".reveal-group") || el.classList.contains("reveal-title")) io.observe(el);
        });

      const maxSpread = 560;
      const groupIo = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const match = groups.find((g) => g.el === entry.target);
            if (match) {
              match.children.forEach((item, i) => {
                item.style.transitionDelay = `${Math.min(i * match.step, maxSpread)}ms`;
                item.classList.add("is-visible");
              });
            }
            groupIo.unobserve(entry.target);
          });
        },
        { threshold: 0, rootMargin: "0px 0px -20% 0px" }
      );
      document.querySelectorAll(".reveal-group").forEach((el) => groupIo.observe(el));
    }

    // Line-splitting measures real text width, so it must run after web fonts
    // are loaded — otherwise it locks in line breaks based on the fallback
    // font's metrics (visible as an awkward wrap/gap once Inter swaps in).
    // Race against a short timeout so a slow or unsupported fonts API never
    // blocks the reveal system. A resolved fonts.ready promise doesn't
    // guarantee the browser has already repainted with the new font at that
    // exact tick, so wait two animation frames before measuring.
    function runAfterLayout() {
      requestAnimationFrame(() => requestAnimationFrame(run));
    }
    if (document.fonts && document.fonts.status !== "loaded") {
      Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 500))]).then(
        runAfterLayout
      );
    } else {
      runAfterLayout();
    }
  }

  /* ---------------------------------------------------------------------
   * Scrollspy (home page nav)
   * ------------------------------------------------------------------- */
  function initScrollspy() {
    if (page !== "home" || !("IntersectionObserver" in window)) return;

    const sections = ["inicio", "investigaciones", "productos", "contacto"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!sections.length) return;

    const links = Array.from(document.querySelectorAll(".nav__link"));

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          links.forEach((link) => {
            const isMatch = link.getAttribute("href") === `#${id}`;
            if (isMatch) link.setAttribute("aria-current", "page");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );

    sections.forEach((section) => io.observe(section));
  }

  /* ---------------------------------------------------------------------
   * Floating actions: persistent contact CTA + back-to-top
   * ------------------------------------------------------------------- */
  function initFloatingActions() {
    const wrap = document.createElement("div");
    wrap.className = "floating-actions no-print";

    const backToTop = document.createElement("button");
    backToTop.type = "button";
    backToTop.className = "back-to-top";
    backToTop.setAttribute("aria-label", strings.backToTop);
    backToTop.innerHTML = "&uarr;";
    backToTop.addEventListener("click", () => {
      if (window.__lenis) window.__lenis.scrollTo(0); else window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
    });

    // Bottom capsule: book a 15-min call (+ View CV on the About page)
    const cta = document.createElement("div");
    cta.className = "fab no-print";
    const cvHref = lang === "es" ? "cv-es.html" : "cv.html";
    const onAbout = document.body.dataset.page === "about";
    cta.innerHTML = (onAbout ? `<a class="fab__sec fab__cv" href="${cvHref}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M9.5 12.5h5M9.5 16h5"/></svg>${strings.cv}</a>` : "") +
      `<a class="fab__main" href="https://calendly.com/dcbediciones/new-meeting?background_color=fafaf7&amp;text_color=111111&amp;primary_color=7a5f00" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>${strings.book}</a>`;

    wrap.appendChild(backToTop);
    document.body.appendChild(wrap);
    document.body.appendChild(cta);

    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        backToTop.classList.toggle("is-visible", window.scrollY > 500);
        ticking = false;
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // Hide the CTA while a contact block is already on screen (avoid redundancy)
    const contactBlocks = document.querySelectorAll("#contacto, .case-cta, #site-footer");
    if (contactBlocks.length && "IntersectionObserver" in window) {
      const seen = new Set();
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
          cta.classList.toggle("is-hidden", seen.size > 0);
        },
        { threshold: 0.3 }
      );
      contactBlocks.forEach((el) => io.observe(el));
    }

    // Hide the whole floating cluster once the footer is in view, so it never
    // overlaps and covers the footer's own links (email, nav, copyright).
    const footer = document.getElementById("site-footer");
    if (footer && "IntersectionObserver" in window) {
      const footerIo = new IntersectionObserver(
        (entries) => {
          wrap.classList.toggle("is-hidden", entries[0].isIntersecting);
          cta.classList.toggle("is-hidden-foot", entries[0].isIntersecting);
        },
        { threshold: 0.01 }
      );
      footerIo.observe(footer);
    }

    // On the panoramic home hero the capsule waits until you scroll past it,
    // so it never sits on top of the hero's bottom band (text, card, 01·02·03).
    const pano = document.querySelector(".hero--pano");
    if (pano && "IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => cta.classList.toggle("is-hidden-hero", entries[0].intersectionRatio > 0.55),
        { threshold: [0, 0.55, 1] }
      ).observe(pano);
    }

    // On phones the "How I work" panel fills the screen: keep the capsule and back-to-top out of its way
    const how = document.querySelector(".how__track");
    if (how) {
      const mq = window.matchMedia("(max-width: 720px)");
      let tick = false;
      const check = () => {
        tick = false;
        const r = how.getBoundingClientRect();
        const inPanel = mq.matches && r.top <= 0 && r.bottom >= innerHeight;
        cta.classList.toggle("is-hidden-how", inPanel);
        wrap.classList.toggle("is-hidden-how", inPanel);
      };
      window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(check); } }, { passive: true });
      window.addEventListener("resize", check);
      check();
    }
  }

  /* ---------------------------------------------------------------------
   * Reading time badge (case study pages)
   * ------------------------------------------------------------------- */
  function initReadingTime() {
    if (page !== "case" && page !== "product") return;
    const content = document.querySelector(".case-content");
    const meta = document.querySelector(".case-meta");
    if (!content || !meta) return;

    const words = content.textContent.trim().split(/\s+/).length;
    const minutes = Math.max(1, Math.round(words / 200));
    const item = document.createElement("div");
    item.innerHTML = `<dt>${strings.reading}</dt><dd class="reading-time">${minutes} min</dd>`;
    meta.appendChild(item);
  }

  /* ---------------------------------------------------------------------
   * Case table-of-contents spy: highlights the section currently in view
   * instead of a fixed progress bar, so nothing overlaps the content.
   * ------------------------------------------------------------------- */
  function initCaseTocSpy() {
    if (page !== "case" || !("IntersectionObserver" in window)) return;

    const sections = Array.from(document.querySelectorAll(".case-section[id]"));
    const tocLinks = Array.from(document.querySelectorAll(".case-toc a"));
    if (!sections.length || !tocLinks.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          tocLinks.forEach((link) => {
            link.classList.toggle("is-active", link.getAttribute("href") === `#${id}`);
          });
        });
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );

    sections.forEach((section) => io.observe(section));
  }

  /* ---------------------------------------------------------------------
   * Copy to clipboard
   * ------------------------------------------------------------------- */
  function initCopyButtons() {
    document.querySelectorAll(".copy-btn[data-copy]").forEach((btn) => {
      const original = btn.textContent;
      btn.addEventListener("click", async () => {
        const value = btn.getAttribute("data-copy");
        try {
          await navigator.clipboard.writeText(value);
          btn.innerHTML = `<span class="copy-btn__check" aria-hidden="true">&#10003;</span> ${strings.copied}`;
        } catch (err) {
          btn.textContent = value;
        }
        setTimeout(() => {
          btn.textContent = original;
        }, 1800);
      });
    });
  }

  /* ---------------------------------------------------------------------
   * Header scroll state — the navbar itself is always present (CSS
   * handles its entrance animation on load); this only toggles a
   * lighter, shrunk state once the page has scrolled past the top.
   * ------------------------------------------------------------------- */
  function initHeaderScrollState() {
    const header = document.getElementById("site-header");
    if (!header) return;

    // the panoramic hero slides under the header: expose its height to CSS
    const setHdr = () => document.documentElement.style.setProperty("--hdr-h", header.offsetHeight + "px");
    setHdr();
    window.addEventListener("resize", setHdr, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(setHdr);

    let ticking = false;
    function update() {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
      ticking = false;
    }
    window.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
      },
      { passive: true }
    );
    update();
  }

  initMediaFrames();
  initLazyVideos();
  initServiceWorker();
  initSmoothScroll();
  initHeroCity();
  initHow();
  initBackLink();
  initWallTouch();
  initAwards();
  initPicSlides();
  initEntryCue();
  initGalleries();
  initParallaxWall();
  initReveal();
  initScrollspy();
  initFloatingActions();
  initReadingTime();
  initCaseTocSpy();
  initCopyButtons();
  initHeaderScrollState();
})();
